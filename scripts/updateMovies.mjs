import fs from "node:fs/promises";

const API_KEY = process.env.TMDB_API_KEY;

const FILE_PATH = new URL(
  "../src/data/movies.json",
  import.meta.url
);

const API_BASE = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

if (!API_KEY) {
  console.error("TMDB API Key is missing.");
  process.exit(1);
}

const movies = JSON.parse(
  await fs.readFile(FILE_PATH, "utf8")
);

const failedMovies = [];
const manualIds = {
  "Aladdin": 812,
  "Mulan": 10674,
  "Arrival": 329865,
  "Ex Machina": 264660,
  "The Lighthouse": 503919,
};
const delay = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const normalize = (text) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

async function fetchTMDB(endpoint, params = {}) {
  const url = new URL(`${API_BASE}${endpoint}`);

  url.searchParams.set("api_key", API_KEY);
  url.searchParams.set("language", "en-US");

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`TMDB HTTP ${response.status}`);
  }

  return response.json();
}

async function updateMovies() {
  let success = 0;
  let skipped = 0;

  for (let i = 0; i < movies.length; i++) {
    const movie = movies[i];

    if (
      movie.poster &&
      movie.tmdbId &&
      movie.imdbId &&
      movie.genre?.length
    ) {
      skipped++;
      continue;
    }

    try {
      let details;

    if (manualIds[movie.title]) {
      details = await fetchTMDB(
        `/movie/${manualIds[movie.title]}`
      );

      if (
        normalize(details.title) !== normalize(movie.title)
      ) {
        throw new Error("Movie title mismatch");
      }
    } else {
      const search = await fetchTMDB("/search/movie", {
        query: movie.title,
        year: String(movie.year),
        include_adult: "false",
      });

      const matches = search.results.filter(
        (result) =>
          result.release_date?.slice(0, 4) ===
            String(movie.year) &&
          (
            normalize(result.title) ===
              normalize(movie.title) ||
            normalize(result.original_title) ===
              normalize(movie.title)
          )
      );

      if (matches.length !== 1) {
        failedMovies.push(movie.title);
        console.log(`[CHECK] ${movie.title}`);
        continue;
      }

      details = await fetchTMDB(
        `/movie/${matches[0].id}`
      );
    }

      if (!details.poster_path) {
        failedMovies.push(movie.title);
        console.log(`[NO POSTER] ${movie.title}`);
        continue;
      }

      movie.tmdbId = details.id;
      movie.imdbId = details.imdb_id || null;

      movie.poster =
        IMAGE_BASE + details.poster_path;

      movie.genre = details.genres.map(
        (genre) => genre.name
      );

      success++;

      console.log(
        `[${i + 1}/${movies.length}] OK: ${movie.title}`
      );

    } catch (error) {
      failedMovies.push(movie.title);

      console.log(
        `[ERROR] ${movie.title}: ${error.message}`
      );

      if (/HTTP (401|403|429)$/.test(error.message)) {
        console.log("API access interrupted. Stopping.");
        break;
      }
    } finally {
      await delay(300);
    }
  }

  await fs.writeFile(
    FILE_PATH,
    JSON.stringify(movies, null, 2) + "\n",
    "utf8"
  );

  console.log("\n==========================");
  console.log("UPDATE COMPLETE");
  console.log(`Updated: ${success}`);
  console.log(`Skipped: ${skipped}`);
  console.log(`Failed: ${failedMovies.length}`);
  console.log("==========================\n");

  if (failedMovies.length > 0) {
    console.log("Movies requiring manual review:");
    failedMovies.forEach((title) => {
      console.log(`- ${title}`);
    });
  }
}

updateMovies().catch(() => {
  console.error("Movie update failed.");
  process.exitCode = 1;
});