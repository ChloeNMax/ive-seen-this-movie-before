import fs from "node:fs";
import path from "node:path";

const API_KEY = process.env.TMDB_API_KEY;

if (!API_KEY) {
  throw new Error("TMDB API key is missing.");
}

const inputPath = path.resolve(
  "src/data/french-movies-seed.json"
);

const outputPath = path.resolve(
  "src/data/frenchMovies.json"
);

const seed = JSON.parse(
  fs.readFileSync(inputPath, "utf8")
);

const movies = (Array.isArray(seed)
  ? seed
  : seed.movies
).map(([title, year]) => ({
  title,
  year,
}));

const results = [];
const failed = [];

const usedTmdbIds = new Set();

async function tmdb(endpoint, params = {}) {
  const url = new URL(
    `https://api.themoviedb.org/3${endpoint}`
  );

  url.searchParams.set("api_key", API_KEY);
  url.searchParams.set("language", "fr-FR");

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`TMDB HTTP ${response.status}`);
  }

  return response.json();
}

function normalize(title) {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

for (const [index, movie] of movies.entries()) {
  try {
    console.log(
      `[${index + 1}/${movies.length}] ${movie.title}`
    );

    const search = await tmdb("/search/movie", {
      query: movie.title,
      primary_release_year: movie.year,
      include_adult: false,
    });

    const candidates = search.results.filter(
      (item) =>
        item.original_language === "fr" &&
        item.release_date?.startsWith(
          String(movie.year)
        ) &&
        item.poster_path
    );

    const match = candidates.find(
      (item) =>
        normalize(item.title) === normalize(movie.title) ||
        normalize(item.original_title) === normalize(movie.title)
    );

    if (!match) {
      throw new Error("No exact French movie match");
    }

    if (usedTmdbIds.has(match.id)) {
      throw new Error("Duplicate TMDB ID");
    }

    const details = await tmdb(
      `/movie/${match.id}`
    );

    results.push({
      id: 1001 + index,
      title: details.title,
      year: Number(details.release_date.slice(0, 4)),
      imdbId: details.imdb_id,
      genre: details.genres
        .map((genre) => genre.name)
        .join(", "),
      difficulty: "mixed",
      poster: `https://image.tmdb.org/t/p/w500${details.poster_path || match.poster_path}`,
      tmdbId: details.id,
    });

    usedTmdbIds.add(match.id);

    console.log(`  OK: TMDB ${match.id}`);

  } catch (error) {
    failed.push({
      title: movie.title,
      year: movie.year,
      error: error.message,
    });

    console.error(`  FAILED: ${error.message}`);
  }

  await new Promise(
    (resolve) => setTimeout(resolve, 250)
  );
}

if (results.length === 50 && failed.length === 0) {
  fs.writeFileSync(
    outputPath,
    JSON.stringify(results, null, 2),
    "utf8"
  );
} else {
  fs.writeFileSync(
    path.resolve("src/data/frenchMovies.partial.json"),
    JSON.stringify(results, null, 2),
    "utf8"
  );
}

console.log("\n===== RESULTS =====");
console.log(`Success: ${results.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length > 0) {
  console.table(failed);
}