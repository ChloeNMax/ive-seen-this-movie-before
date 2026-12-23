import { useState } from "react";
import GameSymbols from "./GameSymbols";
import movies from "./data/movies.json";
import frenchMovies from "./data/frenchMovies.json";

function GameSetup({
  mode,
  profile,
  onBack,
  onSubmit,
  isLoading,
}) {
  const [rounds, setRounds] = useState(10);
  const [roomCode, setRoomCode] = useState("");
  const [difficulty, setDifficulty] = useState("mixed");
  const [movieCategory, setMovieCategory] =
    useState("international");
  const [selectedDecades, setSelectedDecades] =
    useState([]);
  const [openingTime, setOpeningTime] = useState(15);
  const [discussionTime, setDiscussionTime] = useState(120);

  const isHost = mode === "create";
  const difficulties = [
    { id: "easy", label: "EASY" },
    { id: "normal", label: "NORMAL" },
    { id: "hard", label: "HARD" },
    { id: "mixed", label: "MIXED" },
  ];

  const decades = [
    1940, 1950, 1960, 1970, 1980,
    1990, 2000, 2010, 2020,
  ];

  const matchesDecade = (movie) =>
    selectedDecades.length === 0 ||
    selectedDecades.includes(
      Math.floor(Number(movie.year) / 10) * 10
    );

  const movieCount = (level) =>
    movies.filter(
      (movie) =>
        movie.poster &&
        matchesDecade(movie) &&
        (level === "mixed" || movie.difficulty === level)
    ).length;

  const frenchMovieCount = frenchMovies.filter(
    (movie) => movie.poster && matchesDecade(movie)
  ).length;

  const mixedMovieCount =
    Math.min(25, movieCount("mixed"), frenchMovieCount) * 2;

  const toggleDecade = (decade) => {
    setSelectedDecades((previous) =>
      previous.includes(decade)
        ? previous.filter((item) => item !== decade)
        : [...previous, decade].sort((a, b) => a - b)
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!isHost && roomCode.length !== 4) return;

    onSubmit({
      rounds,
      roomCode,
      movieCategory,
      selectedDecades,
      difficulty: movieCategory === "international"
        ? difficulty
        : "mixed",
      openingTime,
      discussionTime,
    });
  };

  return (
    <main className="profile-page">
      <div className="profile-container">
        <GameSymbols />

        <h1>
          {isHost ? "GAME SETTINGS" : "JOIN GAME"}
        </h1>

        <div className="setup-player">
          <span>{profile.avatar}</span>
          <strong>{profile.nickname}</strong>
        </div>

        <form onSubmit={handleSubmit}>
          {isHost ? (
            <>
              <label className="profile-label">
                MOVIE CATEGORY
              </label>

              <div className="difficulty-options">
                <button
                  type="button"
                  className={`difficulty-option normal ${movieCategory === "international" ? "selected" : ""
                    }`}
                  onClick={() => setMovieCategory("international")}
                >
                  <strong>INTERNATIONAL</strong>
                  <span>{movieCount("mixed")} Movies</span>
                </button>

                <button
                  type="button"
                  className={`difficulty-option mixed ${movieCategory === "french" ? "selected" : ""
                    }`}
                  onClick={() => setMovieCategory("french")}
                >
                  <strong>FRENCH CINEMA</strong>
                  <span>{frenchMovieCount} Movies</span>
                </button>
                <button
                  type="button"
                  className={`difficulty-option easy cinema-mixed-option ${movieCategory === "mixed" ? "selected" : ""
                    }`}
                  onClick={() => setMovieCategory("mixed")}
                >
                  <strong>MIXED CINEMA</strong>
                  <span>{mixedMovieCount} Movies · 50/50</span>
                </button>
              </div>
              <label className="profile-label">
                RELEASE DECADES
              </label>

              <div className="decade-options">
                <button
                  type="button"
                  className={`decade-option all-decades ${selectedDecades.length === 0 ? "selected" : ""
                    }`}
                  onClick={() => setSelectedDecades([])}
                >
                  ALL YEARS
                </button>

                {decades.map((decade) => (
                  <button
                    key={decade}
                    type="button"
                    className={`decade-option ${selectedDecades.includes(decade) ? "selected" : ""
                      }`}
                    onClick={() => toggleDecade(decade)}
                  >
                    {decade}s
                  </button>
                ))}
              </div>
              <label className="profile-label">
                NUMBER OF ROUNDS
              </label>

              <div className="round-options">
                {[5, 6, 7, 8, 9, 10].map((number) => (
                  <button
                    key={number}
                    type="button"
                    className={
                      rounds === number
                        ? "round-option selected"
                        : "round-option"
                    }
                    onClick={() => setRounds(number)}
                  >
                    {number}
                  </button>
                ))}
              </div>
              {movieCategory === "international" && (
                <>
                  <label className="profile-label">
                    MOVIE DIFFICULTY
                  </label>

                  <div className="difficulty-options">
                    {difficulties.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`difficulty-option ${item.id} ${difficulty === item.id ? "selected" : ""
                          }`}
                        onClick={() => setDifficulty(item.id)}
                      >
                        <strong>{item.label}</strong>
                        <span>{movieCount(item.id)} Movies</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              <label className="profile-label">
                OPENING STATEMENT TIME
              </label>

              <select
                className="timing-select"
                value={openingTime}
                onChange={(e) =>
                  setOpeningTime(Number(e.target.value))
                }
              >
                {[5, 10, 15, 20, 25, 30, 40, 50, 60].map(
                  (time) => (
                    <option key={time} value={time}>
                      {time} seconds
                    </option>
                  )
                )}
              </select>

              <label className="profile-label">
                FREE DISCUSSION TIME
              </label>

              <select
                className="timing-select"
                value={discussionTime}
                onChange={(e) =>
                  setDiscussionTime(Number(e.target.value))
                }
              >
                {Array.from(
                  { length: 28 },
                  (_, i) => 30 + i * 10
                ).map((time) => (
                  <option key={time} value={time}>
                    {Math.floor(time / 60)}m {time % 60}s
                  </option>
                ))}
              </select>
              <div className="setup-info">
                <span>Starting Coins</span>
                <strong>20 🪙</strong>
              </div>

              <div className="setup-info">
                <span>Total Rounds</span>
                <strong>{rounds}</strong>
              </div>
            </>
          ) : (
            <>
              <label className="profile-label">
                ENTER ROOM CODE
              </label>

              <input
                className="room-code-input"
                type="text"
                inputMode="numeric"
                placeholder="0000"
                maxLength={4}
                value={roomCode}
                onChange={(event) =>
                  setRoomCode(
                    event.target.value.replace(/\D/g, "")
                  )
                }
                required
              />
            </>
          )}

          <button
            className="profile-continue"
            type="submit"
            disabled={
              isLoading ||
              (!isHost && roomCode.length !== 4)
            }
          >
            {isLoading
              ? "CONNECTING..."
              : isHost
                ? "CREATE ROOM"
                : "JOIN ROOM"}
          </button>
        </form>

        <button
          className="profile-back"
          onClick={onBack}
          disabled={isLoading}
        >
          BACK
        </button>
      </div>
    </main>
  );
}

export default GameSetup;