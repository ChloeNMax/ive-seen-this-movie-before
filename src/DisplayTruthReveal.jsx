import { localizeError } from "./uiErrors";
import { useLanguage } from "./LanguageContext";
import { useEffect, useState } from "react";
import {
  getRoundAnswers,
  calculateRoundScores,
} from "./roomService";

function DisplayTruthReveal({ room, roomCode, movie }) {
  const { t } = useLanguage();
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

  const roundScores = answers
    ? calculateRoundScores(room, round, answers)
    : {};

  const results = Object.entries(
    room.players || {}
  ).map(([uid, player]) => ({
    uid,
    ...player,
    watched: answers?.[uid] ?? null,
    roundScore: roundScores[uid]?.score ?? 0,
    correctCoins: roundScores[uid]?.correctCoins ?? 0,
    wrongCoins: roundScores[uid]?.wrongCoins ?? 0,
  }));

  const groups = [
    {
      title: t("WATCHED", "봤어요"),
      type: "watched",
      players: results.filter(
        (player) => player.watched === true
      ),
    },
    {
      title: t("NOT WATCHED", "안 봤어요"),
      type: "not-watched",
      players: results.filter(
        (player) => player.watched === false
      ),
    },
    {
      title: t("NO ANSWER", "미응답"),
      type: "unknown",
      players: results.filter(
        (player) => player.watched === null
      ),
    },
  ];

  return (
    <section className="display-truth">

      <h1>{t("NO MORE LIES.", "거짓말은 이제 끝.")}</h1>

      <p className="display-truth-subtitle">
        {t("THE TRUTH IS OUT.", "진실이 밝혀졌습니다.")}
      </p>

      <div className="display-truth-movie">
        <img
          src={movie.poster}
          alt={t(`${movie.englishTitle || movie.title} poster`, `${movie.title} 포스터`)}
        />

        <div>
          <h2>{t(movie.englishTitle || movie.title, movie.title)}</h2>
          <p>{movie.year}</p>
        </div>
      </div>

      {error ? (
        <>
          <p className="phase-error">{localizeError(error, t)}</p>

          <button
            className="leave-room-button"
            onClick={() => {
              setError("");
              setRetry((value) => value + 1);
            }}
          >
            {t("RETRY", "다시 시도")}
          </button>
        </>
      ) : !answers ? (
        <p>{t("REVEALING THE TRUTH...", "진실을 공개하는 중...")}</p>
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
                        <span>{t("LEFT", "나감")}</span>
                      )}

                      <div className="display-player-coins">
                        {player.coins} 🪙
                      </div>

                      <span
                        className={`round-coin-change ${player.roundScore > 0
                          ? "positive"
                          : player.roundScore < 0
                            ? "negative"
                            : "neutral"
                          }`}
                      >
                        {player.roundScore > 0 ? "+" : ""}
                        {player.roundScore}{t(" PTS", "점")}
                      </span>

                    </div>
                  ))}

                </div>

                {group.players.length === 0 && (
                  <p>{t("NO PLAYERS", "해당 플레이어 없음")}</p>
                )}

              </div>
            ))}

        </div>
      )}

      <p className="display-truth-waiting">
        {t("WAITING FOR THE HOST...", "방장을 기다리는 중...")}
      </p>

    </section>
  );
}

export default DisplayTruthReveal;