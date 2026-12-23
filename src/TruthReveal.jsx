import { localizeError } from "./uiErrors";
import { useLanguage } from "./LanguageContext";
import { useEffect, useState } from "react";
import {
    getRoundAnswers,
    proceedToNextRound,
    calculateRoundScores,
} from "./roomService";

function TruthReveal({ room, session, movie }) {
    const { t } = useLanguage();
    const game = room.game;

    const [answers, setAnswers] = useState(null);
    const [error, setError] = useState("");
    const [retryCount, setRetryCount] = useState(0);
    const [isProceeding, setIsProceeding] = useState(false);
    const [proceedError, setProceedError] = useState("");

    const isHost =
        room.hostId === session.playerId;

    const isFinalRound =
        game.currentRound === room.rounds;

    // Load private answers after discussion
    useEffect(() => {
        let cancelled = false;

        const loadAnswers = async () => {
            try {
                const result = await getRoundAnswers(
                    session.roomCode,
                    game.currentRound,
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
    }, [
        session.roomCode,
        game.currentRound,
        room.players,
        retryCount,
    ]);

    // Calculate round scores
    const roundScores = answers
        ? calculateRoundScores(
            room,
            game.currentRound,
            answers
        )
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

    // Sort by round score
    results.sort(
        (a, b) =>
            b.roundScore - a.roundScore ||
            a.nickname.localeCompare(b.nickname)
    );

    const watchedCount = results.filter(
        (player) => player.watched === true
    ).length;

    const notWatchedCount = results.filter(
        (player) => player.watched === false
    ).length;

    const unknownCount = results.filter(
        (player) => player.watched === null
    ).length;

    // Proceed to the next round
    const handleNextRound = async () => {
        if (!isHost || isProceeding) return;

        try {
            setIsProceeding(true);
            setProceedError("");

            await proceedToNextRound(
                session.roomCode,
                game.currentRound
            );
        } catch (error) {
            setProceedError(error.message);
        } finally {
            setIsProceeding(false);
        }
    };

    // Error state
    if (error) {
        return (
            <section className="truth-reveal">
                <h1 className="truth-title">
                    {t("NO MORE LIES.", "거짓말은 이제 끝.")}
                </h1>

                <p className="phase-error">{localizeError(error, t)}</p>

                <button
                    className="next-round-button"
                    onClick={() => {
                        setError("");
                        setRetryCount((count) => count + 1);
                    }}
                >
                    {t("RETRY", "다시 시도")}
                </button>
            </section>
        );
    }

    // Loading state
    if (!answers) {
        return (
            <section className="truth-reveal">
                <h1 className="truth-title">
                    {t("NO MORE LIES.", "거짓말은 이제 끝.")}
                </h1>

                <p className="secret-message">
                    {t("Revealing the truth...", "진실을 공개하는 중...")}
                </p>
            </section>
        );
    }

    return (
        <section className="truth-reveal">

            <h1 className="truth-title">
                {t("NO MORE LIES.", "거짓말은 이제 끝.")}
            </h1>

            <p className="truth-subtitle">
                {t("THE TRUTH IS OUT.", "진실이 밝혀졌습니다.")}
            </p>

            <div className="compact-movie">
                <img
                    src={movie.poster}
                    alt={t(`${movie.englishTitle || movie.title} poster`, `${movie.title} 포스터`)}
                />

                <div>
                    <h2>{t(movie.englishTitle || movie.title, movie.title)}</h2>
                    <p>{movie.year}</p>
                    <span>{t("ROUND COMPLETE", "라운드 종료")}</span>
                </div>
            </div>

            <div className="truth-summary">

                <div className="truth-stat watched">
                    <strong>{watchedCount}</strong>
                    <span>{t("WATCHED", "봤어요")}</span>
                </div>

                <div className="truth-stat not-watched">
                    <strong>{notWatchedCount}</strong>
                    <span>{t("NOT WATCHED", "안 봤어요")}</span>
                </div>

            </div>

            {unknownCount > 0 && (
                <p className="secret-message">
                    {t(`${unknownCount} answer(s) unavailable.`, `${unknownCount}명의 답변을 확인할 수 없습니다.`)}
                </p>
            )}

            <h2 className="truth-results-label">
                {t("ROUND RESULTS", "라운드 결과")}
            </h2>

            <div className="truth-player-list">

                {results.map((item) => (
                    <div
                        key={item.uid}
                        className={`truth-player ${item.watched === true
                            ? "watched"
                            : item.watched === false
                                ? "not-watched"
                                : "unknown"
                            }`}
                    >

                        <div className="player-avatar">
                            {item.avatar}
                        </div>

                        <div className="truth-player-details">

                            <strong>
                                {item.nickname}

                                {item.uid === session.playerId && (
                                    <span className="you-tag">
                                        {" "}{t("YOU", "나")}
                                    </span>
                                )}
                            </strong>

                            <span className="truth-watch-status">
                                {item.watched === true
                                    ? t("✓ WATCHED", "✓ 봤어요")
                                    : item.watched === false
                                        ? t("✕ NOT WATCHED", "✕ 안 봤어요")
                                        : t("UNKNOWN", "미응답")}
                            </span>

                        </div>

                        <div className="truth-coin-details">

                            <strong className="truth-coins">
                                {item.coins} 🪙
                            </strong>

                            <span
                                className={`round-coin-change ${item.roundScore > 0
                                        ? "positive"
                                        : item.roundScore < 0
                                            ? "negative"
                                            : "neutral"
                                    }`}
                            >
                                {item.roundScore > 0 ? "+" : ""}
                                {item.roundScore}{t(" PTS", "점")}
                            </span>

                            <span className="score-breakdown">
                                +{item.correctCoins} / -{item.wrongCoins * 2}
                            </span>

                        </div>

                    </div>
                ))}

            </div>

            {proceedError && (
                <p className="phase-error">
                    {localizeError(proceedError, t)}
                </p>
            )}

            {isHost ? (
                <button
                    className="next-round-button"
                    disabled={isProceeding}
                    onClick={handleNextRound}
                >
                    {isProceeding
                        ? t("LOADING...", "로딩 중...")
                        : isFinalRound
                            ? t("FINAL RESULTS", "최종 결과")
                            : t("NEXT ROUND", "다음 라운드")}
                </button>
            ) : (
                <p className="secret-message">
                    {t("Waiting for the host...", "방장을 기다리는 중...")}
                </p>
            )}

        </section>
    );
}

export default TruthReveal;