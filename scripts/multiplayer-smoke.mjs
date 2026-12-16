import { chromium } from 'playwright';
const url=process.argv[2] || 'http://localhost:5173/ive-seen-this-movie-before/';
const browser=await chromium.launch({headless:false});
const contexts=[]; const errors=[];
async function device(name, tv=false){
 const c=await browser.newContext({viewport:tv?{width:1280,height:720}:{width:393,height:852}}); contexts.push(c);
 const p=await c.newPage(); p.on('pageerror',e=>errors.push(`${name}: ${e.message}`)); p.on('dialog',async d=>{if(d.type()==='confirm') await d.accept(); else {errors.push(`${name}: ${d.message()}`); await d.dismiss();}});
 await p.goto(url); return p;
}
const button=(p,name)=>p.getByRole('button',{name,exact:true});
async function profile(p,name,host){await button(p,host?'CREATE GAME':'JOIN GAME').click();await p.locator('.nickname-input').fill(name);await button(p,host?'CREATE GAME':'CONTINUE').click();}
try {
 const host=await device('QA Host'); await profile(host,'QA Host',true);
 await host.getByRole('button',{name:'5',exact:true}).click();
 const selects=host.locator('.timing-select'); if(await selects.count()===2){await selects.nth(0).selectOption('5');await selects.nth(1).selectOption('30');}
 await button(host,'CREATE ROOM').click();
 const codeEl=host.getByText(/^\d{4}$/).first(); await codeEl.waitFor({timeout:30000}); const code=(await codeEl.innerText()).replace(/\s/g,'');
 if(!/^\d{4}$/.test(code)) throw Error('Room code not found');
 const players=[host];
 for(let i=2;i<=5;i++){const p=await device(`QA P${i}`);players.push(p);await profile(p,`QA P${i}`,false);await p.locator('.room-code-input').fill(code);await button(p,'JOIN ROOM').click();await p.getByText('WAITING FOR PLAYERS',{exact:true}).waitFor({timeout:30000});}
 const tv=await device('QA TV',true);await button(tv,'MAIN DISPLAY').click();await tv.locator('.display-code-input').fill(code);await button(tv,'CONNECT DISPLAY').click();
 for(const p of [...players,tv]) await p.getByText('QA P5',{exact:true}).first().waitFor({timeout:30000});
 console.log('PASS: 5 independent players + display see P5, room',code);
 await button(host,'START GAME').click();
 const tutorial=button(host,'YES, SHOW TUTORIAL');if(await tutorial.isVisible()){await tutorial.click();await tv.getByText('EVERY COIN COUNTS.',{exact:true}).waitFor();for(let i=0;i<4;i++) await button(host,'NEXT').click();await tv.getByText('THE TRUTH IS OUT.',{exact:true}).waitFor();await button(host,'START GAME').click();console.log('PASS: tutorial on display');}
 const seen=new Set();
 for(let round=1;round<=5;round++){
  await host.locator('.watched-button').waitFor({timeout:30000});
  const movie=(await host.locator('.current-movie-title').innerText()).trim();
  if(seen.has(movie)) throw Error('Repeated title: '+movie); seen.add(movie);
  await Promise.all(players.map((p,i)=>p.locator(i%2?'.not-watched-button':'.watched-button').click({timeout:30000})));
  await host.getByText('NOW SPEAKING',{exact:true}).waitFor({timeout:30000});
  await host.getByText('FREE DISCUSSION',{exact:true}).first().waitFor({timeout:90000});
  await Promise.all(players.slice(1).map(p=>p.locator('.coin-target').filter({hasText:'QA Host'}).locator('.sus-button').click({timeout:10000})));
  const expected=20+4*round;
  await host.waitForFunction(n=>parseInt(document.querySelector('.game-coins')?.textContent)===n,expected,{timeout:15000});
  for(const p of players.slice(1)) await p.waitForFunction(n=>parseInt(document.querySelector('.game-coins')?.textContent)===n,20-round,{timeout:10000});
  await host.locator('.skip-discussion-button').click();
  for(const p of players){await p.locator('.truth-player-list .truth-player').nth(4).waitFor({timeout:30000});const coins=await p.locator('.truth-player-list .truth-coins').allTextContents();if(coins.reduce((sum,x)=>sum+parseInt(x),0)!==100) throw Error('Coin total mismatch');}
  await tv.getByText('NO MORE LIES.',{exact:true}).first().waitFor({timeout:30000});
  console.log(`PASS round ${round}: ${movie}, four concurrent transfers, balances, reveal`);
  await host.locator('.truth-reveal .next-round-button').click();
 }
 for(const p of [...players,tv]){await p.locator('.final-ranking .ranking-player').nth(4).waitFor({timeout:30000});const loser=await p.locator('.loser-panel').innerText();if(!loser.includes('QA Host')) throw Error('Incorrect loser');}
 console.log('PASS: five rounds, no repeated titles, final ranking and loser on six clients');
 console.log('Captured page/dialog errors:',errors);
 console.log('Six browsers remain open for visual layout and audio checks. Clean up only the test room in Firebase if necessary. Press Enter to exit.');
 await new Promise(resolve=>process.stdin.once('data',resolve));
 console.log('Final captured errors:',errors);
} catch(e){console.error('FAIL or selector mismatch:',e.message,errors); console.log('Inspect open browsers. Press Enter to exit.'); await new Promise(resolve=>process.stdin.once('data',resolve));}
finally {await browser.close();}
