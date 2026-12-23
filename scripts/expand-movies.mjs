// Expand existing movie databases without changing or overwriting old entries.
// Run from project root: node scripts/expand-movies.mjs
import fs from "node:fs";
import path from "node:path";

const easy = [
  ["Avatar: The Way of Water", 2022],
  ["Inside Out 2", 2024],
  ["Frozen II", 2019],
  ["Lilo & Stitch", 2002],
  ["Shrek 2", 2004],
  ["The Mask", 1994],
  ["Toy Story 3", 2010],
  ["The Princess Diaries", 2001],
  ["Monsters University", 2013],
  ["Incredibles 2", 2018],
  ["Minions", 2015],
  ["Minions: The Rise of Gru", 2022],
  ["Despicable Me 4", 2024],
  ["Sing", 2016],
  ["The Secret Life of Pets", 2016],
  ["The Lego Movie", 2014],
  ["Puss in Boots: The Last Wish", 2022],
  ["Encanto", 2021],
  ["Soul", 2020],
  ["Luca", 2021],
  ["Turning Red", 2022],
  ["Elemental", 2023],
  ["Sonic the Hedgehog", 2020],
  ["Pokémon Detective Pikachu", 2019],
  ["Jumanji: Welcome to the Jungle", 2017],
  ["Spider-Man: No Way Home", 2021],
  ["Spider-Man: Into the Spider-Verse", 2018],
  ["Spider-Man: Across the Spider-Verse", 2023],
  ["Black Panther", 2018],
  ["Guardians of the Galaxy", 2014],
  ["Doctor Strange", 2016],
  ["Avengers: Infinity War", 2018],
  ["Jurassic World", 2015],
  ["The Batman", 2022],
  ["The Greatest Showman", 2017],
  ["Paddington", 2014],
  ["Paddington 2", 2017],
  ["A Minecraft Movie", 2025],
  ["Wicked", 2024],
  ["KPop Demon Hunters", 2025],
];

const normal = [
  ["The Sixth Sense", 1999],
  ["Independence Day", 1996],
  ["Armageddon", 1998],
  ["Speed", 1994],
  ["The Bodyguard", 1992],
  ["Mrs. Doubtfire", 1993],
  ["Pretty Woman", 1990],
  ["Groundhog Day", 1993],
  ["Sister Act", 1992],
  ["The Parent Trap", 1998],
  ["A Star Is Born", 2018],
  ["Mamma Mia!", 2008],
  ["Crazy Rich Asians", 2018],
  ["The Proposal", 2009],
  ["The Intern", 2015],
  ["Crazy, Stupid, Love.", 2011],
  ["The Fault in Our Stars", 2014],
  ["The Blind Side", 2009],
  ["The Perks of Being a Wallflower", 2012],
  ["The Da Vinci Code", 2006],
  ["Ocean's Eleven", 2001],
  ["The Bourne Identity", 2002],
  ["Taken", 2008],
  ["Casino Royale", 2006],
  ["Skyfall", 2012],
  ["The Girl with the Dragon Tattoo", 2011],
  ["Knives Out", 2019],
  ["Glass Onion: A Knives Out Mystery", 2022, "Glass Onion"],
  ["Tenet", 2020],
  ["Dune: Part Two", 2024],
  ["No Time to Die", 2021],
  ["Godzilla Minus One", 2023],
  ["Godzilla vs. Kong", 2021],
  ["A Quiet Place", 2018],
  ["Bird Box", 2018],
  ["Get Out", 2017],
  ["The Substance", 2024],
  ["Elvis", 2022],
  ["Bohemian Rhapsody", 2018],
  ["Wonka", 2023],
];

const hard = [
  ["The Silence of the Lambs", 1991],
  ["Schindler's List", 1993],
  ["The Usual Suspects", 1995],
  ["American History X", 1998],
  ["The Big Lebowski", 1998],
  ["American Beauty", 1999],
  ["Requiem for a Dream", 2000],
  ["Donnie Darko", 2001],
  ["Mulholland Drive", 2001],
  ["City of God", 2002],
  ["Memories of Murder", 2003],
  ["The Lives of Others", 2006],
  ["Pan's Labyrinth", 2006],
  ["Children of Men", 2006],
  ["There Will Be Blood", 2007],
  ["The Father", 2020],
  ["The Whale", 2022],
  ["The Zone of Interest", 2023],
  ["Past Lives", 2023],
  ["The Holdovers", 2023],
];

const french = [
  ["Le Sens de la fête", 2017],
  ["Le Grand Bain", 2018],
  ["Le Chant du loup", 2019],
  ["Les Misérables", 2019],
  ["Portrait de la jeune fille en feu", 2019],
  ["Au revoir là-haut", 2017],
  ["La Belle Époque", 2019],
  ["Radin !", 2016],
  ["Alibi.com", 2017],
  ["Alibi.com 2", 2023],
  ["Épouse-moi mon pote", 2017],
  ["Nicky Larson et le parfum de Cupidon", 2019],
  ["Super-héros malgré lui", 2022],
  ["Babysitting 2", 2015],
  ["Qu'est-ce qu'on a encore fait au Bon Dieu ?", 2019],
  ["Les Tuche 2 : Le Rêve américain", 2016, "Les Tuche 2"],
  ["Les Tuche 3", 2018],
  ["Les Profs", 2013],
  ["Les Kaïra", 2012],
  ["Polisse", 2011],
  ["De rouille et d'os", 2012],
  ["La Chance de ma vie", 2011],
  ["Potiche", 2010],
  ["Le Nom des gens", 2010],
  ["Ne le dis à personne", 2006],
  ["Je vais bien, ne t'en fais pas", 2006],
  ["Les Poupées russes", 2005],
  ["Casse-tête chinois", 2013],
  ["Hors de prix", 2006],
  ["Ensemble, c'est tout", 2007],
  ["Le Pari", 1997],
  ["Les Fugitifs", 1986],
  ["Les Compères", 1983],
  ["Tais-toi !", 2003],
  ["La Doublure", 2006],
  ["Les Rivières pourpres", 2000],
  ["Astérix et Obélix contre César", 1999],
  ["Astérix aux Jeux olympiques", 2008],
  ["Astérix : Le Domaine des dieux", 2014],
  ["Astérix : Le Secret de la potion magique", 2018],
  ["Astérix et Obélix : L'Empire du Milieu", 2023],
  ["Les Trois Mousquetaires : Milady", 2023],
  ["Le Règne animal", 2023],
  ["Maison de retraite", 2022],
  ["En corps", 2022],
  ["Chien de la casse", 2023],
  ["L'Amour ouf", 2024],
  ["Monsieur Aznavour", 2024],
  ["En fanfare", 2024],
  ["Le Deuxième Acte", 2024],
];

const normalize = (s) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const titleKey = (m) => normalize(m.title) + "|" + m.year;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const toSeeds = (items, category, difficulty, firstId) =>
  items.map(([title, year, ...aliases], i) => ({
    id: firstId + i, title, year, aliases, category, difficulty,
  }));

const seeds = [
  ...toSeeds(easy, "international", "easy", 151),
  ...toSeeds(normal, "international", "normal", 191),
  ...toSeeds(hard, "international", "hard", 231),
  ...toSeeds(french, "french", "mixed", 1051),
];

if (easy.length !== 40 || normal.length !== 40 || hard.length !== 20 || french.length !== 50 ||
  new Set(seeds.map((s) => s.id)).size !== 150 ||
  new Set(seeds.map(titleKey)).size !== 150) {
  throw new Error("Unexpected seed count or duplicate seed.");
}

const args = new Set(process.argv.slice(2));
const globalPath = path.resolve("src/data/movies.json");
const frenchPath = path.resolve("src/data/frenchMovies.json");
const cachePath = path.resolve(".movie-expansion-cache.json");
const originalGlobal = fs.readFileSync(globalPath, "utf8");
const originalFrench = fs.readFileSync(frenchPath, "utf8");
const globalMovies = JSON.parse(originalGlobal);
const frenchMovies = JSON.parse(originalFrench);
if (!Array.isArray(globalMovies) || !Array.isArray(frenchMovies)) {
  throw new Error("Expected two movie arrays in src/data.");
}
const allExisting = [...globalMovies, ...frenchMovies];
const byId = new Map(allExisting.map((m) => [m.id, m]));
if (byId.size !== allExisting.length) throw new Error("Duplicate game ID already exists.");
const usedTmdb = new Set(allExisting.map((m) => m.tmdbId).filter(Boolean));
const usedTitles = new Set(allExisting.map(titleKey));
const pending = [];
let alreadyAdded = 0;

for (const seed of seeds) {
  const existing = byId.get(seed.id);
  if (existing) {
    const correctList = (seed.category === "french" ? frenchMovies : globalMovies).some((m) => m.id === seed.id);
    if (correctList && titleKey(existing) === titleKey(seed) && existing.difficulty === seed.difficulty &&
      existing.tmdbId && existing.poster) {
      alreadyAdded++;
      continue;
    }
    throw new Error("Existing movie ID collision: " + seed.id + " (" + existing.title + ")");
  }
  if (usedTitles.has(titleKey(seed))) {
    throw new Error("Title/year already exists: " + seed.title + " " + seed.year);
  }
  pending.push(seed);
}

console.log("Existing movies: " + globalMovies.length + " global, " + frenchMovies.length + " French");
console.log("Seeds: 40 easy, 40 normal, 20 hard, 50 French");
console.log("Already added: " + alreadyAdded + "; pending: " + pending.length);
if (args.has("--check")) {
  console.log("Seed ID/title/year checks passed. No files changed; no API calls made.");
  process.exit(0);
}
if (pending.length === 0) {
  console.log("All 150 movies were already added; no files changed.");
  process.exit(0);
}
const API_KEY = process.env.TMDB_API_KEY?.trim();
if (!API_KEY) throw new Error("TMDB_API_KEY is missing. Use your TMDB v3 API key in the terminal.");

let cache = {};
if (fs.existsSync(cachePath)) {
  try { cache = JSON.parse(fs.readFileSync(cachePath, "utf8")); }
  catch { throw new Error("Invalid cache file. Rename .movie-expansion-cache.json and run again."); }
}
const checkpoint = () => fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), "utf8");
const signature = (seed) => JSON.stringify(seed);
const accepted = { international: [], french: [] };
const failed = [];

async function tmdb(endpoint, language, params = {}) {
  const url = new URL("https://api.themoviedb.org/3" + endpoint);
  url.searchParams.set("api_key", API_KEY);
  url.searchParams.set("language", language);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  for (let attempt = 0; attempt < 4; attempt++) {
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    } catch {
      if (attempt === 3) throw new Error("TMDB network request failed");
      await delay(1000 * (attempt + 1));
      continue;
    }
    if (response.ok) return response.json();
    if (response.status === 401 || response.status === 403) {
      const err = new Error("TMDB HTTP " + response.status + ": check API key/restrictions");
      err.authFailed = true;
      throw err;
    }
    if (response.status === 429 || response.status >= 500) {
      if (attempt < 3) {
        const retry = Number(response.headers.get("retry-after") || 0);
        await delay(Math.max(1000 * (attempt + 1), Math.min(retry * 1000, 30000)));
        continue;
      }
    }
    throw new Error("TMDB HTTP " + response.status);
  }
}

async function getMovie(seed) {
  const frenchMovie = seed.category === "french";
  const language = frenchMovie ? "fr-FR" : "en-US";
  const fixedImdbIds = {
    164: "tt3470600",  // Sing
    195: "tt0103855",  // The Bodyguard
    205: "tt2361509",  // The Intern
    249: "tt13238346", // Past Lives
    1087: "tt0133385", // Asterix vs Caesar
    1091: "tt11210390" // Asterix: The Middle Kingdom
  };

  const fixedImdbId = fixedImdbIds[seed.id];

  if (fixedImdbId) {
    const result = await tmdb(
      "/find/" + fixedImdbId,
      language,
      { external_source: "imdb_id" }
    );

    const match = result.movie_results?.[0];

    if (!match) {
      throw new Error("IMDb lookup failed");
    }

    const details = await tmdb(
      "/movie/" + match.id,
      language
    );

    if (
      details.imdb_id !== fixedImdbId ||
      !details.poster_path ||
      details.adult ||
      Number(details.release_date?.slice(0, 4)) !== seed.year ||
      (frenchMovie && details.original_language !== "fr")
    ) {
      throw new Error("Movie verification failed");
    }

    const genres = (details.genres || [])
      .map((g) => g.name);

    return {
      id: seed.id,
      title: seed.title,
      year: seed.year,
      difficulty: seed.difficulty,
      genre: frenchMovie ? genres.join(", ") : genres,
      imdbId: details.imdb_id,
      tmdbId: details.id,
      poster: "https://image.tmdb.org/t/p/w500"
        + details.poster_path,
    };
  }
  const names = [seed.title, ...seed.aliases];
  const exactNames = new Set(names.map(normalize));
  const matches = new Map();
  for (const name of names) {
    const search = await tmdb("/search/movie", language, {
      query: name, primary_release_year: seed.year, include_adult: false,
    });
    for (const item of search.results || []) {
      if (!item.poster_path || item.adult ||
        Number(item.release_date?.slice(0, 4)) !== seed.year ||
        (frenchMovie && item.original_language !== "fr")) continue;
      if ([item.title, item.original_title].filter(Boolean).some((s) => exactNames.has(normalize(s)))) {
        matches.set(item.id, item);
      }
    }
    if (matches.size === 1) break;
  }
  if (matches.size !== 1) {
    throw new Error(matches.size ? "Multiple exact matches; manual verification needed" : "No exact title/year/poster match");
  }
  const match = [...matches.values()][0];
  const details = await tmdb("/movie/" + match.id, language);
  const poster = details.poster_path || match.poster_path;
  if (details.adult || !poster || !details.imdb_id || Number(details.release_date?.slice(0, 4)) !== seed.year) {
    throw new Error("Details failed year/poster/IMDb validation");
  }
  if (frenchMovie && details.original_language !== "fr") throw new Error("Not a French-language movie");
  const genres = (details.genres || []).map((g) => g.name);
  return {
    id: seed.id, title: seed.title, year: seed.year,
    difficulty: seed.difficulty, genre: frenchMovie ? genres.join(", ") : genres,
    imdbId: details.imdb_id, tmdbId: details.id,
    poster: "https://image.tmdb.org/t/p/w500" + poster,
  };
}

for (const [index, seed] of pending.entries()) {
  try {
    let movie;
    const cached = cache[seed.id];
    if (cached?.signature === signature(seed) && cached.movie?.id === seed.id &&
      titleKey(cached.movie) === titleKey(seed) && cached.movie.poster && cached.movie.tmdbId) {
      movie = cached.movie;
    } else {
      movie = await getMovie(seed);
      cache[seed.id] = { signature: signature(seed), movie };
      checkpoint();
      await delay(250);
    }
    if (usedTmdb.has(movie.tmdbId)) throw new Error("Duplicate TMDB ID " + movie.tmdbId);
    if (usedTitles.has(titleKey(movie))) throw new Error("Duplicate title and year");
    usedTmdb.add(movie.tmdbId);
    usedTitles.add(titleKey(movie));
    accepted[seed.category].push(movie);
    console.log("[" + (index + 1) + "/" + pending.length + "] OK: " + seed.title + " (" + seed.year + ")");
  } catch (err) {
    console.error("FAILED: " + seed.title + " (" + seed.year + ") - " + err.message);
    failed.push({ id: seed.id, title: seed.title, year: seed.year, error: err.message });
    if (err.authFailed) break;
  }
}

if (failed.length || accepted.international.length + accepted.french.length !== pending.length) {
  console.table(failed);
  console.error("No movie database was changed. Successful lookups are cached for retry.");
  process.exitCode = 1;
} else {
  const nextGlobal = [...globalMovies, ...accepted.international];
  const nextFrench = [...frenchMovies, ...accepted.french];
  // Prepare both outputs before replacing either file.
  const globalTemp = globalPath + ".expansion.tmp";
  const frenchTemp = frenchPath + ".expansion.tmp";
  fs.writeFileSync(globalTemp, JSON.stringify(nextGlobal, null, 2) + "\n", "utf8");
  fs.writeFileSync(frenchTemp, JSON.stringify(nextFrench, null, 2) + "\n", "utf8");
  try {
    // Do not overwrite intervening edits while the lookup ran.
    if (fs.readFileSync(globalPath, "utf8") !== originalGlobal ||
      fs.readFileSync(frenchPath, "utf8") !== originalFrench) {
      throw new Error("Original files changed while the script was running. Run again.");
    }
    fs.renameSync(globalTemp, globalPath);
    try { fs.renameSync(frenchTemp, frenchPath); }
    catch (err) { fs.writeFileSync(globalPath, originalGlobal, "utf8"); throw err; }
  } finally {
    for (const tmp of [globalTemp, frenchTemp]) if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
  if (fs.existsSync(cachePath)) fs.unlinkSync(cachePath);
  console.log("SUCCESS: " + nextGlobal.length + " global / " + nextFrench.length + " French");
  console.log("Original entries preserved; new movies appended.");
}
