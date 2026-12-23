import movies from "./data/movies.json";
import frenchMovies from "./data/frenchMovies.json";
import koreanMovies from "./data/koreanMovies.json";

// Shuffle an array using Fisher-Yates
function shuffle(array) {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [
      result[j],
      result[i],
    ];
  }

  return result;
}

// Get movies with valid posters
function getMoviePool(difficulty) {
  return movies.filter(
    (movie) =>
      movie.poster &&
      (
        difficulty === "mixed" ||
        movie.difficulty === difficulty
      )
  );
}

// Select a specific number of movies
function selectFromPool(difficulty, count) {
  const pool = getMoviePool(difficulty);

  if (pool.length < count) {
    throw new Error(
      `Not enough ${difficulty} movies.`
    );
  }

  return shuffle(pool).slice(0, count);
}

// Mixed difficulty distribution
const mixedDistribution = {
  5: [2, 2, 1],
  6: [3, 2, 1],
  7: [3, 3, 1],
  8: [3, 3, 2],
  9: [4, 3, 2],
  10: [4, 4, 2],
};

// Filter movies by selected decades
function filterByDecades(movieList, decades = []) {
  return movieList.filter((movie) => {
    if (!movie.poster) return false;

    if (decades.length === 0) return true;

    const movieDecade =
      Math.floor(Number(movie.year) / 10) * 10;

    return decades.includes(movieDecade);
  });
}

// A movie can appear in multiple lists with different game IDs or titles.
const categoryMovies = {
  international: movies,
  french: frenchMovies,
  korean: koreanMovies,
};
const defaultMixedCategories = ["international", "french"];
const mixedPoolLimit = 50;

function movieIdentity(movie) {
  if (movie.tmdbId) return `tmdb:${movie.tmdbId}`;
  if (movie.imdbId) return `imdb:${movie.imdbId}`;
  return `title:${String(movie.title).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")}:${movie.year}`;
}

function uniqueMovies(movieList) {
  const seen = new Set();
  return movieList.filter(movie => {
    const key = movieIdentity(movie);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeMixedCategories(categories = defaultMixedCategories) {
  if (!Array.isArray(categories)) return [...defaultMixedCategories];
  return Object.keys(categoryMovies).filter(category => categories.includes(category));
}

function getMixedGroups(categories, decades) {
  return normalizeMixedCategories(categories).map(category => ({
    category,
    movies: uniqueMovies(filterByDecades(categoryMovies[category], decades)),
  }));
}

export function getMixedMovieCount(categories, decades = []) {
  const groups = getMixedGroups(categories, decades);
  if (groups.length < 2 || groups.some(group => group.movies.length === 0)) return 0;
  return Math.min(mixedPoolLimit,
    uniqueMovies(groups.flatMap(group => group.movies)).length);
}

// Draw from least-represented categories, without duplicating movie identities.
function createMixedPool(categories, decades) {
  const groups = getMixedGroups(categories, decades);
  if (groups.length < 2 || groups.some(group => group.movies.length === 0)) return [];
  const decks = groups.map(group => ({
    movies: shuffle(group.movies),
    count: 0,
  }));
  const result = [];
  const seen = new Set();
  while (result.length < mixedPoolLimit) {
    for (const deck of decks) {
      while (deck.movies.length && seen.has(movieIdentity(deck.movies[deck.movies.length - 1]))) {
        deck.movies.pop();
      }
    }
    const available = decks.filter(deck => deck.movies.length);
    if (!available.length) break;
    // Smallest available deck breaks ties, so a rare category is not starved by duplicates.
    const selected = shuffle(available).sort((a, b) => a.count - b.count || a.movies.length - b.movies.length)[0];
    const movie = selected.movies.pop();
    seen.add(movieIdentity(movie));
    result.push(movie);
    selected.count++;
  }
  if (decks.some(deck => deck.count === 0)) return [];
  return result;
}

// Derive the category selection from the already-stored moviePoolIds.
// No new Firebase room fields or rule changes are required.
export function getRoomMixedCategories(moviePoolIds) {
  if (moviePoolIds == null) return [...defaultMixedCategories];
  const ids = new Set(Object.values(moviePoolIds));
  return Object.keys(categoryMovies).filter(category =>
    categoryMovies[category].some(movie => ids.has(movie.id)));
}

// Build the available movie pool for a room
export function buildRoomMoviePool(
  rounds,
  difficulty = "mixed",
  movieCategory = "international",
  decades = [],
  mixedCategories = defaultMixedCategories
) {
  const totalRounds = Number(rounds);

  const internationalPool =
    filterByDecades(movies, decades);

  const frenchPool =
    filterByDecades(frenchMovies, decades);

  const koreanPool =
    filterByDecades(koreanMovies, decades);

  let pool;

  if (movieCategory === "mixed") {
    pool = createMixedPool(mixedCategories, decades);

  } else if (movieCategory === "korean") {
    pool = koreanPool;

  } else if (movieCategory === "french") {
    pool = frenchPool;

  } else {
    pool = internationalPool.filter(
      (movie) =>
        difficulty === "mixed" ||
        movie.difficulty === difficulty
    );

    if (difficulty === "mixed") {
      const distribution = mixedDistribution[totalRounds];
      const levels = ["easy", "normal", "hard"];

      if (!distribution) {
        throw new Error("Invalid number of rounds.");
      }

      levels.forEach((level, index) => {
        const available = pool.filter(
          (movie) => movie.difficulty === level
        ).length;

        if (available < distribution[index]) {
          throw new Error(
            `Not enough ${level} movies for the selected years.`
          );
        }
      });
    }
  }

  pool = uniqueMovies(pool);

  if (pool.length < totalRounds) {
    throw new Error(
      "Not enough movies for the selected settings."
    );
  }

  return shuffle(pool).map((movie) => movie.id);
}

// Select movies for the entire game
export function selectMovies(
  rounds,
  difficulty,
  movieCategory = "international",
  mixedCategories = defaultMixedCategories
) {
  const totalRounds = Number(rounds);

  if (
    !Number.isInteger(totalRounds) ||
    totalRounds < 5 ||
    totalRounds > 10
  ) {
    throw new Error("Invalid number of rounds.");
  }
  if (movieCategory === "mixed") {
    const poolIds = buildRoomMoviePool(totalRounds, difficulty, "mixed", [], mixedCategories);
    const selectedIds = [];
    const selected = [];
    for (let i = 0; i < totalRounds; i++) {
      const movie = selectNextMovie(totalRounds, difficulty, selectedIds, "mixed", poolIds);
      selected.push(movie);
      selectedIds.push(movie.id);
    }
    return selected;
  }
  if (movieCategory === "korean") {
    const pool = koreanMovies.filter((movie) => movie.poster);

    if (pool.length < totalRounds) {
      throw new Error("Not enough movies for the selected settings.");
    }

    return shuffle(pool).slice(0, totalRounds);
  }

  if (movieCategory === "french") {
    const pool = frenchMovies.filter(
      (movie) => movie.poster
    );

    if (pool.length < totalRounds) {
      throw new Error("Not enough French movies.");
    }

    return shuffle(pool).slice(0, totalRounds);
  }

  if (
    !["easy", "normal", "hard", "mixed"]
      .includes(difficulty)
  ) {
    throw new Error("Invalid difficulty.");
  }

  if (difficulty !== "mixed") {
    return selectFromPool(
      difficulty,
      totalRounds
    );
  }

  const [easyCount, normalCount, hardCount] =
    mixedDistribution[totalRounds];

  const selectedMovies = [
    ...selectFromPool("easy", easyCount),
    ...selectFromPool("normal", normalCount),
    ...selectFromPool("hard", hardCount),
  ];

  return shuffle(selectedMovies);
}

// Find a movie by its unique ID
export function getMovieById(movieId) {
  return [...movies, ...frenchMovies, ...koreanMovies].find(
    (movie) => movie.id === movieId
  ) || null;
}
export function selectNextMovie(
  rounds,
  difficulty,
  usedMovieIds = [],
  movieCategory = "international",
  moviePoolIds = null
) {
  const usedIds = Object.values(usedMovieIds || {});
  const allowedIds = moviePoolIds == null ? null : new Set(Object.values(moviePoolIds));
  const usedIdentities = new Set(usedIds.map(getMovieById).filter(Boolean).map(movieIdentity));
  const isAvailable = (movie) =>
    movie.poster &&
    !usedIds.includes(movie.id) &&
    !usedIdentities.has(movieIdentity(movie)) &&
    (allowedIds === null || allowedIds.has(movie.id));

  const internationalPool =
    movies.filter(isAvailable);

  const frenchPool =
    frenchMovies.filter(isAvailable);

  const koreanPool =
    koreanMovies.filter(isAvailable);

  let pool;

  if (movieCategory === "mixed") {
    const categories = getRoomMixedCategories(moviePoolIds);
    const availableGroups = categories.map(category => ({
      movies: categoryMovies[category].filter(isAvailable),
      used: usedIds.filter(id => categoryMovies[category].some(movie => movie.id === id)).length,
    })).filter(group => group.movies.length > 0);
    if (!availableGroups.length) throw new Error("No available movies.");
    const selectedGroup = shuffle(availableGroups).sort((a, b) => a.used - b.used)[0];
    pool = selectedGroup.movies;

  } else if (movieCategory === "korean") {
    pool = koreanPool;

  } else if (movieCategory === "french") {
    pool = frenchPool;

  } else if (difficulty !== "mixed") {
    pool = internationalPool.filter(
      (movie) => movie.difficulty === difficulty
    );

  } else {
    const [easy, normal, hard] =
      mixedDistribution[rounds];

    const remaining = {
      easy,
      normal,
      hard,
    };

    usedIds.forEach((id) => {
      const movie = getMovieById(id);

      if (movie) {
        remaining[movie.difficulty]--;
      }
    });

    const difficultyPool = [];

    Object.entries(remaining).forEach(
      ([level, count]) => {
        for (let i = 0; i < count; i++) {
          difficultyPool.push(level);
        }
      }
    );

    const selectedDifficulty =
      shuffle(difficultyPool)[0];

    pool = internationalPool.filter(
      (movie) =>
        movie.difficulty === selectedDifficulty
    );
  }

  if (pool.length === 0) {
    throw new Error("No available movies.");
  }

  return shuffle(pool)[0];
}