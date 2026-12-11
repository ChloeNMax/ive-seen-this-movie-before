import { useState } from "react";
import GameSymbols from "./GameSymbols";
import movies from "./data/movies.json";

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

  const isHost = mode === "create";
  const difficulties = [
    { id: "easy", label: "EASY" },
    { id: "normal", label: "NORMAL" },
    { id: "hard", label: "HARD" },
    { id: "mixed", label: "MIXED" },
  ];

  const movieCount = (level) =>
    movies.filter(
      (movie) =>
        movie.poster &&
        (level === "mixed" || movie.difficulty === level)
    ).length;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!isHost && roomCode.length !== 4) return;

    onSubmit({ rounds, roomCode, difficulty });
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
              <label className="profile-label">
                MOVIE DIFFICULTY
              </label>

              <div className="difficulty-options">
                {difficulties.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`difficulty-option ${item.id} ${
                      difficulty === item.id ? "selected" : ""
                    }`}
                    onClick={() => setDifficulty(item.id)}
                  >
                    <strong>{item.label}</strong>
                    <span>{movieCount(item.id)} Movies</span>
                  </button>
                ))}
              </div>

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