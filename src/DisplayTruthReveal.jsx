import { useEffect, useState } from "react";
import { getRoundAnswers } from "./roomService";

function DisplayTruthReveal({ room, roomCode, movie }) {
  const [answers, setAnswers] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const round = room.game.currentRound;

  useEffect(() => {
    let cancelled = false;

    const loadAnswers = async () => {
      try {
        const result = await getRoundAnswers(
          roomCode,
          round,
          Object.keys(room.players || {})
        );

        if (!cancelled) {
          setAnswers(result);
          setError("");
        }
      } catch (error) {
        if (!cancelled) {
          setError(error.message);
        }
      }
    };

    loadAnswers();

    return () => {
      cancelled = true;
    };
  }, [roomCode, round, room.players, retry]);

  const transfers = Object.values(
    room.coinTransfers?.[round] || {}
  );

  const results = Object.entries(
    room.players || {}
  ).map(([uid, player]) => {
    const sent = transfers
      .filter((item) => item.from === uid)
      .reduce((sum, item) => sum + item.amount, 0);

    const received = transfers
      .filter((item) => item.to === uid)
      .reduce((sum, item) => sum + item.amount, 0);

    return {
      uid,
      ...player,
      watched: answers?.[uid] ?? null,
      netCoins: received - sent,
    };
  });

  const groups = [
    {
      title: "WATCHED",
      type: "watched",
      players: results.filter(
        (player) => player.watched === true
      ),
    },
    {
      title: "NOT WATCHED",
      type: "not-watched",
      players: results.filter(
        (player) => player.watched === false
      ),
    },
    {
      title: "NO ANSWER",
      type: "unknown",
      players: results.filter(
        (player) => player.watched === null
      ),
    },
  ];

  return (
    <section className="display-truth">

      <h1>NO MORE LIES.</h1>

      <p className="display-truth-subtitle">
        THE TRUTH IS OUT.
      </p>

      <div className="display-truth-movie">
        <img
          src={movie.poster}
          alt={`${movie.title} poster`}
        />

        <div>
          <h2>{movie.title}</h2>
          <p>{movie.year}</p>
        </div>
      </div>

      {error ? (
        <>
          <p className="phase-error">{error}</p>

          <button
            className="leave-room-button"
            onClick={() => {
              setError("");
              setRetry((value) => value + 1);
            }}
          >
            RETRY
          </button>
        </>
      ) : !answers ? (
        <p>REVEALING THE TRUTH...</p>
      ) : (
        <div className="display-truth-groups">

          {groups
            .filter(
              (group) =>
                group.type !== "unknown" ||
                group.players.length > 0
            )
            .map((group) => (
              <div
                className={`display-truth-group ${group.type}`}
                key={group.type}
              >

                <h2>
                  {group.title}
                  {" · "}
                  {group.players.length}
                </h2>

                <div className="display-truth-player-grid">

                  {group.players.map((player) => (
                    <div
                      className="display-truth-player"
                      key={player.uid}
                    >

                      <div className="display-truth-avatar">
                        {player.avatar}
                      </div>

                      <strong>{player.nickname}</strong>

                      {player.left === true && (
                        <span>LEFT</span>
                      )}

                      <div className="display-player-coins">
                        {player.coins} 🪙
                      </div>

                      <span
                        className={`round-coin-change ${
                          player.netCoins > 0
                            ? "positive"
                            : player.netCoins < 0
                              ? "negative"
                              : "neutral"
                        }`}
                      >
                        {player.netCoins > 0 ? "+" : ""}
                        {player.netCoins} this round
                      </span>

                    </div>
                  ))}

                </div>

                {group.players.length === 0 && (
                  <p>NO PLAYERS</p>
                )}

              </div>
            ))}

        </div>
      )}

      <p className="display-truth-waiting">
        WAITING FOR THE HOST...
      </p>

    </section>
  );
}

export default DisplayTruthReveal;