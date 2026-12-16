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
  movieCategory = "international"
) {
  if (movieCategory === "french") {
    const pool = frenchMovies.filter(
      (movie) =>
        movie.poster &&
        !usedMovieIds.includes(movie.id)
    );

    if (pool.length === 0) {
      throw new Error("No available French movies.");
    }

    return shuffle(pool)[0];
  }

  const availableMovies = movies.filter(
    (movie) =>
      movie.poster &&
      !usedMovieIds.includes(movie.id)
  );

  let pool;

  if (difficulty !== "mixed") {
    pool = availableMovies.filter(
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

    pool = availableMovies.filter(
      (movie) =>
        movie.difficulty === selectedDifficulty
    );
  }

  if (pool.length === 0) {
    throw new Error("No available movies.");
  }

  return shuffle(pool)[0];
}