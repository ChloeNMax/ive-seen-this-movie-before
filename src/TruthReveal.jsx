import { useEffect, useState } from "react";
import {
    getRoundAnswers,
    proceedToNextRound,
} from "./roomService";

function TruthReveal({ room, session, movie }) {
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

    // Get coin transfer history for this round
    const transfers = Object.values(
        room.coinTransfers?.[game.currentRound] || {}
    );

    // Calculate each player's round results
    const results = Object.entries(
        room.players || {}
    ).map(([uid, player]) => {
        const sent = transfers
            .filter((transfer) => transfer.from === uid)
            .reduce(
                (total, transfer) => total + transfer.amount,
                0
            );

        const received = transfers
            .filter((transfer) => transfer.to === uid)
            .reduce(
                (total, transfer) => total + transfer.amount,
                0
            );

        return {
            uid,
            ...player,
            watched: answers?.[uid] ?? null,
            sent,
            received,
            netCoins: received - sent,
        };
    });

    // Sort by current coin balance
    results.sort(
        (a, b) =>
            b.coins - a.coins ||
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
                    NO MORE LIES.
                </h1>

                <p className="phase-error">{error}</p>

                <button
                    className="next-round-button"
                    onClick={() => {
                        setError("");
                        setRetryCount((count) => count + 1);
                    }}
                >
                    RETRY
                </button>
            </section>
        );
    }

    // Loading state
    if (!answers) {
        return (
            <section className="truth-reveal">
                <h1 className="truth-title">
                    NO MORE LIES.
                </h1>

                <p className="secret-message">
                    Revealing the truth...
                </p>
            </section>
        );
    }

    return (
        <section className="truth-reveal">

            <h1 className="truth-title">
                NO MORE LIES.
            </h1>

            <p className="truth-subtitle">
                THE TRUTH IS OUT.
            </p>

            <div className="compact-movie">
                <img
                    src={movie.poster}
                    alt={`${movie.title} poster`}
                />

                <div>
                    <h2>{movie.title}</h2>
                    <p>{movie.year}</p>
                    <span>ROUND COMPLETE</span>
                </div>
            </div>

            <div className="truth-summary">

                <div className="truth-stat watched">
                    <strong>{watchedCount}</strong>
                    <span>WATCHED</span>
                </div>

                <div className="truth-stat not-watched">
                    <strong>{notWatchedCount}</strong>
                    <span>NOT WATCHED</span>
                </div>

            </div>

            {unknownCount > 0 && (
                <p className="secret-message">
                    {unknownCount} answer(s) unavailable.
                </p>
            )}

            <h2 className="truth-results-label">
                ROUND RESULTS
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
                                        {" "}YOU
                                    </span>
                                )}
                            </strong>

                            <span className="truth-watch-status">
                                {item.watched === true
                                    ? "✓ WATCHED"
                                    : item.watched === false
                                        ? "✕ NOT WATCHED"
                                        : "UNKNOWN"}
                            </span>

                        </div>

                        <div className="truth-coin-details">

                            <strong className="truth-coins">
                                {item.coins} 🪙
                            </strong>

                            <span
                                className={`round-coin-change ${item.netCoins > 0
                                    ? "positive"
                                    : item.netCoins < 0
                                        ? "negative"
                                        : "neutral"
                                    }`}
                            >
                                {item.netCoins > 0 ? "+" : ""}
                                {item.netCoins} this round
                            </span>

                        </div>

                    </div>
                ))}

            </div>

            {proceedError && (
                <p className="phase-error">
                    {proceedError}
                </p>
            )}

            {isHost ? (
                <button
                    className="next-round-button"
                    disabled={isProceeding}
                    onClick={handleNextRound}
                >
                    {isProceeding
                        ? "LOADING..."
                        : isFinalRound
                            ? "FINAL RESULTS"
                            : "NEXT ROUND"}
                </button>
            ) : (
                <p className="secret-message">
                    Waiting for the host...
                </p>
            )}

        </section>
    );
}

export default TruthReveal;