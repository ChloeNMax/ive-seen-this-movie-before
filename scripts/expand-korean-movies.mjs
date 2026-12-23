// Run from the project folder with TMDB_API_KEY set (v3 key).
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";

const root = fileURLToPath(new URL("../", import.meta.url));
const data = join(root, "src", "data");
const readJSON = async (name) => JSON.parse(await readFile(name, "utf8"));
const seed = await readJSON(join(data, "korean-movies-seed.json"));
const globalMovies = await readJSON(join(data, "movies.json"));
const frenchMovies = await readJSON(join(data, "frenchMovies.json"));
const out = join(data, "koreanMovies.json");
const apiKey = process.env.TMDB_API_KEY?.trim();
if (!apiKey) {
  console.error("Missing TMDB_API_KEY. Set your TMDB v3 API key in PowerShell first.");
  process.exit(1);
}
const existingIds = new Set([...globalMovies, ...frenchMovies].map(m => m.id));
if (seed.length !== 100 || new Set(seed.map(m => m.id)).size !== 100 || seed.some(m => existingIds.has(m.id))) {
  throw new Error("Seed validation failed: expected 100 unique IDs not used by global/French data.");
}

const cacheDir = join(tmpdir(), "movie-game-korean-" + createHash("sha256").update(root).digest("hex").slice(0, 16));
await mkdir(cacheDir, { recursive: true });
const norm = value => String(value ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const sameYear = (movie, entry) => Number(movie.release_date?.slice(0, 4)) === entry.year;
const sameTitle = (movie, entry) =>
  [movie.original_title, movie.title].some(title =>
    [entry.title, entry.englishTitle].some(expected => norm(title) === norm(expected)));
const koreanLanguage = (movie, entry) => movie.original_language === "ko" || entry.allowNonKoreanLanguage === true;

async function api(path, params = {}) {
  const url = new URL("https://api.themoviedb.org/3/" + path);
  url.searchParams.set("api_key", apiKey);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, String(value));
  for (let attempt = 0; attempt < 4; attempt++) {
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    } catch {
      if (attempt === 3) throw new Error("TMDB network request failed.");
      await sleep(1000 * (attempt + 1));
      continue;
    }
    if (response.ok) return response.json();
    if ((response.status === 429 || response.status >= 500) && attempt < 3) {
      const retryAfter = Number(response.headers.get("retry-after"));
      await sleep(Math.min(30000, Math.max(1000 * (attempt + 1), Number.isFinite(retryAfter) ? retryAfter * 1000 : 0)));
      continue;
    }
    const error = new Error("TMDB HTTP " + response.status + (response.status === 401 || response.status === 403 ? ": check API key/restrictions" : ""));
    error.fatal = response.status === 401 || response.status === 403;
    throw error;
  }
  throw new Error("TMDB request retries exhausted.");
}

function record(entry, movie) {
  return {
    id: entry.id,
    title: entry.title,
    englishTitle: entry.englishTitle,
    year: entry.year,
    imdbId: movie.imdb_id ?? null,
    genre: (movie.genres || []).map(g => g.name),
    difficulty: "mixed",
    poster: "https://image.tmdb.org/t/p/w500" + movie.poster_path,
    tmdbId: movie.id,
  };
}

async function lookup(entry) {
  if (entry.globalId) {
    const existing = globalMovies.find(m => m.id === entry.globalId && m.year === entry.year && norm(m.title) === norm(entry.englishTitle));
    if (existing?.poster && existing.tmdbId) {
      return { ...existing, id: entry.id, title: entry.title, englishTitle: entry.englishTitle, difficulty: "mixed" };
    }
  }

  // Reuse only cache records from an unchanged seed entry, with valid poster metadata.
  const cachePath = join(cacheDir, createHash("sha256").update(JSON.stringify(entry)).digest("hex") + ".json");
  try {
    const cached = await readJSON(cachePath);
    if (cached.id === entry.id && cached.title === entry.title && cached.year === entry.year && cached.tmdbId && cached.poster) return cached;
  } catch { /* no reusable cache */ }

  let selected;
  if (entry.tmdbId) {
    // Optional manual disambiguation after inspecting candidates; still verify exact title/year.
    const detail = await api("movie/" + entry.tmdbId, { language: "en-US" });
    if (!sameTitle(detail, entry) || !sameYear(detail, entry) || !koreanLanguage(detail, entry)) throw new Error("Manual TMDB ID does not match seed title/year/language.");
    selected = detail;
  } else {
    const all = new Map();
    // Search both the original Korean and English titles. Avoid choosing a merely similar title.
    for (const [query, language] of [[entry.title, "ko-KR"], [entry.englishTitle, "en-US"]]) {
      const result = await api("search/movie", { query, language, primary_release_year: entry.year, include_adult: false });
      for (const item of result.results || []) {
        const previous = all.get(item.id);
        if (!previous || sameTitle(item, entry)) all.set(item.id, item);
      }
      const candidates = [...all.values()].filter(m => sameYear(m, entry) && koreanLanguage(m, entry) && sameTitle(m, entry));
      if (candidates.length === 1 && norm(candidates[0].original_title) === norm(entry.title)) break;
    }
    const candidates = [...all.values()].filter(m => sameYear(m, entry) && koreanLanguage(m, entry) && sameTitle(m, entry));
    if (candidates.length !== 1) {
      const listed = [...all.values()].slice(0, 8).map(m => `${m.id}: ${m.original_title} / ${m.title} (${m.release_date || "unknown"})`);
      throw new Error((candidates.length ? "Multiple exact matches" : "No exact title/year match") + (listed.length ? "; candidates: " + listed.join(" | ") : ""));
    }
    selected = await api("movie/" + candidates[0].id, { language: "en-US" });
  }
  if (!sameYear(selected, entry) || !koreanLanguage(selected, entry) || !sameTitle(selected, entry)) throw new Error("Movie details do not match the seed.");
  if (entry.allowNonKoreanLanguage && selected.original_language !== "ko" &&
      !selected.origin_country?.includes("KR") &&
      !selected.production_countries?.some(c => c.iso_3166_1 === "KR")) throw new Error("Korean production metadata not found.");
  if (!selected.poster_path) throw new Error("No valid poster found");
  const result = record(entry, selected);
  await writeFile(cachePath, JSON.stringify(result), "utf8");
  return result;
}

const records = [], errors = [];
for (const [index, entry] of seed.entries()) {
  try {
    const movie = await lookup(entry);
    records.push(movie);
    console.log(`[${index + 1}/100] OK: ${entry.title} (${entry.year})`);
    await sleep(80);
  } catch (error) {
    errors.push({ id: entry.id, title: entry.title, year: entry.year, error: error.message });
    console.error(`[${index + 1}/100] FAILED: ${entry.title} - ${error.message}`);
    if (error.fatal) break;
  }
}
if (errors.length || records.length !== 100 || new Set(records.map(m => m.tmdbId)).size !== 100) {
  if (errors.length) console.table(errors);
  else console.error("Duplicate TMDB movie detected.");
  console.error("No movie database was changed. Successful lookups are cached for retry.");
  process.exitCode = 1;
} else {
  const temporary = out + ".tmp";
  await writeFile(temporary, JSON.stringify(records, null, 2) + "\n", "utf8");
  await rename(temporary, out);
  console.log("SUCCESS: 100 Korean movies. Global and French data unchanged.");
}
