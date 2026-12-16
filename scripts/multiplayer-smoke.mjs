import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const category = process.argv.includes('--international') ? 'international' : 'french';
const movieData = JSON.parse(readFileSync(new URL(category === 'french' ? '../src/data/frenchMovies.json' : '../src/data/movies.json', import.meta.url), 'utf8'));
const titles = new Set(movieData.map(m => m.title));
const url = process.argv.slice(2).find(x => x.startsWith('http')) || 'http://localhost:5173/ive-seen-this-movie-before/';
const browser = await chromium.launch({ headless: false });
const contexts = []; const errors = [];
async function device(name, tv = false) {
    const c = await browser.newContext({ viewport: tv ? { width: 1280, height: 720 } : { width: 393, height: 852 } }); contexts.push(c);
    await c.addInitScript(() => { window.__qaMusic = ''; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (...args) { const result = play.apply(this, args); Promise.resolve(result).then(() => { window.__qaMusic = this.currentSrc || this.src; }).catch(() => { }); return result; }; });
    const p = await c.newPage(); p.on('pageerror', e => errors.push(`${name}: ${e.message}`)); p.on('dialog', async d => { if (d.type() === 'confirm') await d.accept(); else { errors.push(`${name}: ${d.message()}`); await d.dismiss(); } });
    await p.goto(url); return p;
}
const button = (p, name) => p.getByRole('button', { name, exact: true });
async function music(p, track) { await p.waitForFunction(t => window.__qaMusic?.endsWith('/' + t + '.mp3'), track, { timeout: 10000 }); }
async function enableSound(p) { await p.getByRole('button', { name: 'Sound settings' }).click(); await button(p, 'SOUND OFF').click(); await button(p, 'SOUND ON').waitFor(); await button(p, 'CLOSE').click(); }
async function profile(p, name, host) { await button(p, host ? 'CREATE GAME' : 'JOIN GAME').click(); await p.locator('.nickname-input').fill(name); await button(p, host ? 'CREATE GAME' : 'CONTINUE').click(); }
try {
    const host = await device('QA Host'); await profile(host, 'QA Host', true);
    await host.getByRole('button', { name: '5', exact: true }).click();
    if (category === 'french') await host.getByRole('button', { name: /FRENCH CINEMA/ }).click();
    console.log('Testing category:', category);
    const selects = host.locator('.timing-select'); if (await selects.count() === 2) { await selects.nth(0).selectOption('5'); await selects.nth(1).selectOption('60'); }
    await button(host, 'CREATE ROOM').click();
    await host.waitForFunction(() => !!localStorage.getItem('movieGameSession'), null, { timeout: 30000 }); const code = String(await host.evaluate(() => JSON.parse(localStorage.getItem('movieGameSession')).roomCode));
    if (!/^\d{4}$/.test(code)) throw Error('Room code not found');
    const players = [host];
    for (let i = 2; i <= 5; i++) { const p = await device(`QA P${i}`); players.push(p); await profile(p, `QA P${i}`, false); await p.locator('.room-code-input').fill(code); await button(p, 'JOIN ROOM').click(); await p.getByText('WAITING FOR PLAYERS', { exact: true }).waitFor({ timeout: 30000 }); }
    const tv = await device('QA TV', true); await enableSound(tv); await button(tv, 'MAIN DISPLAY').click(); await tv.locator('.display-code-input').fill(code); await button(tv, 'CONNECT DISPLAY').click();
    for (const p of [...players, tv]) await p.getByText('QA P5', { exact: true }).first().waitFor({ timeout: 30000 });
    await music(tv, 'lobby');
    console.log('PASS: display lobby music');
    console.log('PASS: 5 independent players + display see P5, room', code);
    await button(host, 'START GAME').click();
    const tutorial = button(host, 'YES, SHOW TUTORIAL'); await tutorial.waitFor({ timeout: 10000 }); { await tutorial.click(); await tv.getByText('EVERY COIN COUNTS.', { exact: true }).waitFor(); for (let i = 0; i < 4; i++) { await button(host, 'NEXT').click(); await host.waitForTimeout(700); } await tv.getByText('THE TRUTH IS OUT.', { exact: true }).waitFor(); await button(host, 'START GAME').click(); console.log('PASS: tutorial on display'); }
    const seen = new Set();
    for (let round = 1; round <= 5; round++) {
        await host.locator('.watched-button').waitFor({ timeout: 30000 });
        const normalizeTitle = (value) =>
            String(value)
                .normalize("NFC")
                .trim()
                .toLowerCase();

        const movie = normalizeTitle(
            await host.locator('.current-movie-title').innerText()
        );

        if (![...titles].some(title => normalizeTitle(title) === movie)) {
            throw Error('Movie outside chosen category: ' + movie);
        }
        if (round === 1) { await players[4].reload(); await players[4].locator('.watched-button').waitFor({ timeout: 30000 }); console.log('PASS: player refresh and reconnect'); }
        if (seen.has(movie)) throw Error('Repeated title: ' + movie); seen.add(movie);
        await Promise.all(players.map((p, i) => p.locator(i % 2 ? '.not-watched-button' : '.watched-button').click({ timeout: 30000 })));
        await host.getByText('NOW SPEAKING', { exact: true }).waitFor({ timeout: 30000 });
        await host.locator('.speaking-list .speaking-player').nth(4).waitFor();
        const speakers = await host.locator('.speaking-list .speaking-player strong').allTextContents();
        if (new Set(speakers).size !== 5) throw Error('Speaking order must contain five distinct players');
        for (const name of speakers) await host.locator('.speaker-panel h2').filter({ hasText: name }).waitFor({ timeout: 15000 });
        await host.locator('.discussion-label').waitFor({ timeout: 90000 });
        await music(tv, 'discussion');
        if (round === 1) {
            for (let i = 0; i < 3; i++) await host.locator('.discussion-label').click();
            await music(tv, 'sandstorm');
            for (let i = 0; i < 3; i++) await host.locator('.discussion-label').click();
            await music(tv, 'discussion');
            console.log('PASS: secret music on display and normal music restored');
        }
        await Promise.all(players.slice(1).map(p => p.locator('.coin-target').filter({ hasText: 'QA Host' }).locator('.sus-button').click({ timeout: 10000 })));
        const expected = 20 + 4 * round;
        await host.waitForFunction(n => parseInt(document.querySelector('.game-coins')?.textContent) === n, expected, { timeout: 15000 });
        for (const p of players.slice(1)) await p.waitForFunction(n => parseInt(document.querySelector('.game-coins')?.textContent) === n, 20 - round, { timeout: 10000 });
        await host.locator('.skip-discussion-button').click();
        for (const p of players) { await p.locator('.truth-player-list .truth-player').nth(4).waitFor({ timeout: 30000 }); const coins = await p.locator('.truth-player-list .truth-coins').allTextContents(); if (coins.reduce((sum, x) => sum + parseInt(x), 0) !== 100) throw Error('Coin total mismatch'); }
        await tv.getByText('NO MORE LIES.', { exact: true }).first().waitFor({ timeout: 30000 });
        console.log(`PASS round ${round}: ${movie}, four concurrent transfers, balances, reveal`);
        await host.locator('.truth-reveal .next-round-button').click();
    }
    for (const p of [...players, tv]) { await p.locator('.final-ranking .ranking-player').nth(4).waitFor({ timeout: 30000 }); const loser = await p.locator('.loser-panel').innerText(); if (!loser.includes('QA Host')) throw Error('Incorrect loser'); }
    await music(tv, 'results');
    if (errors.length) throw Error('Captured browser errors: ' + errors.join('; '));
    console.log('PASS: five rounds, no repeated titles, final ranking and loser on six clients');
    console.log('Captured page/dialog errors:', errors);
    console.log('Six browsers remain open for visual layout and audio checks. Clean up only the test room in Firebase if necessary. Press Enter to exit.');
    await new Promise(resolve => process.stdin.once('data', resolve));
    console.log('Final captured errors:', errors);
} catch (e) { console.error('FAIL or selector mismatch:', e.message, errors); console.log('Inspect open browsers. Press Enter to exit.'); await new Promise(resolve => process.stdin.once('data', resolve)); }
finally { await browser.close(); }
