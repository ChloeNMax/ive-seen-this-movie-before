import movies from "./data/movies.json";
import frenchMovies from "./data/frenchMovies.json";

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

// Build the available movie pool for a room
export function buildRoomMoviePool(
  rounds,
  difficulty = "mixed",
  movieCategory = "international",
  decades = []
) {
  const totalRounds = Number(rounds);

  const internationalPool =
    filterByDecades(movies, decades);

  const frenchPool =
    filterByDecades(frenchMovies, decades);

  let pool;

  if (movieCategory === "mixed") {
    const count = Math.min(
      25,
      internationalPool.length,
      frenchPool.length
    );

    pool = shuffle([
      ...shuffle(internationalPool).slice(0, count),
      ...shuffle(frenchPool).slice(0, count),
    ]);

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
  movieCategory = "international"
) {
  const totalRounds = Number(rounds);

  if (
    !Number.isInteger(totalRounds) ||
    totalRounds < 5 ||
    totalRounds > 10
  ) {
    throw new Error("Invalid number of rounds.");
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
  return [...movies, ...frenchMovies].find(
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
  const isAvailable = (movie) =>
    movie.poster &&
    !usedMovieIds.includes(movie.id) &&
    (
      moviePoolIds === null ||
      moviePoolIds.includes(movie.id)
    );

  const internationalPool =
    movies.filter(isAvailable);

  const frenchPool =
    frenchMovies.filter(isAvailable);

  let pool;

  if (movieCategory === "mixed") {
    const frenchIds = new Set(
      frenchMovies.map((movie) => movie.id)
    );

    const frenchUsed = usedMovieIds.filter(
      (id) => frenchIds.has(id)
    ).length;

    const internationalUsed =
      usedMovieIds.length - frenchUsed;

    if (frenchUsed < internationalUsed) {
      pool = frenchPool;
    } else if (internationalUsed < frenchUsed) {
      pool = internationalPool;
    } else {
      pool = Math.random() < 0.5
        ? internationalPool
        : frenchPool;
    }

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

    usedMovieIds.forEach((id) => {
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