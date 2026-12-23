import { useEffect, useState, useRef } from "react";
import GameSymbols from "./GameSymbols";
import { getMovieById } from "./movieService";
import CoinPanel from "./CoinPanel";
import TruthReveal from "./TruthReveal";
import FinalResults from "./FinalResults";

import {
    submitWatchAnswer,
    subscribeToServerTime,
    startOpeningStatement,
    finishSpeaking,
    advanceGamePhase,
    processCoinRequests,
    leaveGame,
    finishAbandonedGame,
    toggleSecretMusic,
    getPlayerScoreTotals,
} from "./roomService";

function Game({ room, session, onReturnHome }) {
    const game = room.game;
    const movie = getMovieById(game.currentMovieId);
    const player = room.players?.[session.playerId];
    const totalScore =
        getPlayerScoreTotals(room, session.playerId).score;

    const isHost = room.hostId === session.playerId;

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isFinishing, setIsFinishing] = useState(false);
    const [serverTimeOffset, setServerTimeOffset] = useState(null);
    const [currentTime, setCurrentTime] = useState(() => Date.now());
    const [phaseError, setPhaseError] = useState("");
    const [isSkipping, setIsSkipping] = useState(false);
    const secretTapTimes = useRef([]);
    const secretMusicBusy = useRef(false);

    useEffect(() => {
        secretTapTimes.current = [];
    }, [game.phase, game.currentRound]);

    const hasAnswered =
        game.readyPlayers?.[session.playerId] === true;

    const activePlayers = Object.entries(room.players || {})
        .filter(([, item]) => item.left !== true);

    const totalPlayers = activePlayers.length;

    const readyCount = activePlayers.filter(
        ([uid]) => game.readyPlayers?.[uid] === true
    ).length;

    const allReady =
        totalPlayers > 0 && readyCount === totalPlayers;

    const currentSpeakerId =
        game.speakingOrder?.[game.speakerIndex];

    const currentSpeaker =
        room.players?.[currentSpeakerId];

    const isMyTurn =
        currentSpeakerId === session.playerId;

    const secondsLeft = Math.max(
        0,
        Math.ceil(
            ((game.phaseEndsAt || 0) - currentTime) / 1000
        )
    );

    const minutes = String(
        Math.floor(secondsLeft / 60)
    ).padStart(2, "0");

    const seconds = String(
        secondsLeft % 60
    ).padStart(2, "0");

    const duration = Math.max(
        1,
        ((game.phaseEndsAt || 0) -
            (game.phaseStartedAt || 0)) / 1000
    );

    const timerProgress = Math.min(
        100,
        (secondsLeft / duration) * 100
    );

    // Firebase server time synchronization
    useEffect(() => {
        return subscribeToServerTime(setServerTimeOffset);
    }, []);

    // Update countdown
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(
                Date.now() + (serverTimeOffset ?? 0)
            );
        }, 100);

        return () => clearInterval(interval);
    }, [serverTimeOffset]);

    // Host controls automatic phase transitions
    useEffect(() => {
        if (!isHost || serverTimeOffset === null) return;

        let busy = false;
        let cancelled = false;

        const checkPhase = async () => {
            if (busy || cancelled) return;

            if (
                totalPlayers === 1 &&
                game.phase !== "finalResults"
            ) {
                busy = true;

                try {
                    await finishAbandonedGame(session.roomCode);
                } catch (error) {
                    if (!cancelled) setPhaseError(error.message);
                } finally {
                    busy = false;
                }

                return;
            }

            const now = Date.now() + serverTimeOffset;

            const shouldStart =
                game.phase === "movieReveal" && allReady;

            const shouldAdvance =
                (
                    game.phase === "openingStatement" &&
                    (
                        game.speakerDone === true ||
                        currentSpeaker?.left === true ||
                        now >= game.phaseEndsAt
                    )
                ) ||
                (
                    game.phase === "freeDiscussion" &&
                    now >= game.phaseEndsAt
                );

            if (!shouldStart && !shouldAdvance) return;

            busy = true;

            try {
                if (shouldStart) {
                    await startOpeningStatement(
                        session.roomCode,
                        serverTimeOffset
                    );
                } else {
                    await advanceGamePhase(
                        session.roomCode,
                        game,
                        serverTimeOffset
                    );
                }

                if (!cancelled) setPhaseError("");
            } catch (error) {
                console.error(error);

                if (!cancelled) {
                    setPhaseError(error.message);
                }
            } finally {
                busy = false;
            }
        };

        const interval = setInterval(checkPhase, 1000);

        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [
        isHost,
        allReady,
        game,
        session.roomCode,
        serverTimeOffset,
        currentSpeaker?.left,
        totalPlayers,
    ]);

    // Process coin transfer requests
    const hasPendingCoinRequests =
        Object.keys(room.coinRequests || {}).length > 0;

    useEffect(() => {
        if (
            !isHost ||
            serverTimeOffset === null ||
            !hasPendingCoinRequests
        ) {
            return;
        }

        let busy = false;
        let cancelled = false;

        const processRequests = async () => {
            if (busy || cancelled) return;

            busy = true;

            try {
                await processCoinRequests(
                    session.roomCode,
                    serverTimeOffset
                );
            } catch (error) {
                console.error(error);

                if (!cancelled) {
                    setPhaseError(error.message);
                }
            } finally {
                busy = false;
            }
        };

        const interval = setInterval(
            processRequests,
            300
        );

        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [
        isHost,
        hasPendingCoinRequests,
        session.roomCode,
        serverTimeOffset,
    ]);

    // Submit private movie answer
    const handleWatchAnswer = async (watched) => {
        if (isSubmitting || hasAnswered) return;

        try {
            setIsSubmitting(true);

            await submitWatchAnswer(
                session.roomCode,
                game.currentRound,
                watched
            );
        } catch (error) {
            alert(error.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    // Finish speaking early
    const handleFinishSpeaking = async () => {
        if (isFinishing || !isMyTurn) return;

        try {
            setIsFinishing(true);
            await finishSpeaking(session.roomCode);
        } catch (error) {
            alert(error.message);
        } finally {
            setIsFinishing(false);
        }
    };

    // Secret music triple tap
    const handleSecretMusicTap = async () => {
        if (
            !isHost ||
            game.phase !== "freeDiscussion" ||
            secondsLeft <= 0 ||
            serverTimeOffset === null ||
            secretMusicBusy.current
        ) return;

        const now = Date.now();

        secretTapTimes.current =
            secretTapTimes.current.filter(
                (time) => now - time <= 2000
            );

        secretTapTimes.current.push(now);

        if (secretTapTimes.current.length < 3) {
            return;
        }

        secretTapTimes.current = [];
        secretMusicBusy.current = true;

        try {
            await toggleSecretMusic(
                session.roomCode,
                game.currentRound,
                serverTimeOffset
            );
        } catch (error) {
            console.error("Secret music error:", error);
        } finally {
            secretMusicBusy.current = false;
        }
    };

    // Skip free discussion
    const handleSkipDiscussion = async () => {
        if (
            !isHost ||
            isSkipping ||
            serverTimeOffset === null ||
            game.phase !== "freeDiscussion"
        ) return;

        if (!window.confirm(
            "End discussion and reveal the truth?"
        )) return;

        try {
            setIsSkipping(true);

            await processCoinRequests(
                session.roomCode,
                serverTimeOffset
            );

            await advanceGamePhase(
                session.roomCode,
                game,
                serverTimeOffset,
                true
            );
        } catch (error) {
            alert(error.message);
        } finally {
            setIsSkipping(false);
        }
    };

    if (!movie) {
        return (
            <main className="profile-page">
                <h2>Movie not found.</h2>
            </main>
        );
    }

    return (
        <main className="profile-page">
            <div className="game-container">

                <GameSymbols />

                <div className="game-header">
                    <span className="round-counter">
                        ROUND {String(game.currentRound).padStart(2, "0")}
                        {" / "}
                        {room.rounds}
                    </span>

                    <span className="game-coins">
                        {player?.coins ?? 0} 🪙

                        <span className="game-score-total">
                            {totalScore > 0 ? "+" : ""}
                            {totalScore} PTS
                        </span>
                    </span>
                </div>

                {phaseError && (
                    <p className="phase-error">
                        {phaseError}
                    </p>
                )}
                {isHost && game.phase === "freeDiscussion" && (
                    <button
                        className="skip-discussion-button"
                        onClick={handleSkipDiscussion}
                        disabled={
                            isSkipping || serverTimeOffset === null
                        }
                    >
                        {isSkipping
                            ? "SKIPPING..."
                            : "⏭ SKIP DISCUSSION"}
                    </button>
                )}
                {/* MOVIE REVEAL */}

                {game.phase === "movieReveal" && (
                    <>
                        <p className="challenge-label">
                            YOUR NEXT CHALLENGE
                        </p>

                        <img
                            className="movie-poster"
                            src={movie.poster}
                            alt={`${movie.title} poster`}
                        />

                        <h1 className="current-movie-title">
                            {movie.title}
                        </h1>

                        <p className="movie-year">
                            {movie.year}
                        </p>

                        <div className="watch-question">

                            {!hasAnswered ? (
                                <>
                                    <h2>
                                        HAVE YOU SEEN THIS MOVIE BEFORE?
                                    </h2>

                                    <div className="watch-buttons">
                                        <button
                                            className="watched-button"
                                            disabled={isSubmitting}
                                            onClick={() =>
                                                handleWatchAnswer(true)
                                            }
                                        >
                                            I HAVE.
                                        </button>

                                        <button
                                            className="not-watched-button"
                                            disabled={isSubmitting}
                                            onClick={() =>
                                                handleWatchAnswer(false)
                                            }
                                        >
                                            I HAVEN'T.
                                        </button>
                                    </div>

                                    <p className="secret-message">
                                        Your answer will remain secret.
                                        For now.
                                    </p>
                                </>
                            ) : (
                                <div className="answer-locked">
                                    <span className="lock-icon">🔒</span>

                                    <h2>ANSWER LOCKED</h2>

                                    <p>
                                        {allReady
                                            ? "All players are ready!"
                                            : "Waiting for other players..."}
                                    </p>
                                </div>
                            )}

                            <div className="ready-section">
                                <p className="ready-counter">
                                    {readyCount} / {totalPlayers}
                                    {" PLAYERS READY"}
                                </p>

                                <div className="ready-progress">
                                    <div
                                        className="ready-progress-fill"
                                        style={{
                                            width: `${totalPlayers
                                                ? readyCount / totalPlayers * 100
                                                : 0
                                                }%`,
                                        }}
                                    />
                                </div>

                                <div className="ready-player-list">
                                    {activePlayers.map(
                                        ([uid, item]) => (
                                            <div className="ready-player" key={uid}>
                                                <span className="ready-avatar">
                                                    {item.avatar}
                                                </span>

                                                <strong>{item.nickname}</strong>

                                                <span
                                                    className={
                                                        game.readyPlayers?.[uid]
                                                            ? "ready-status completed"
                                                            : "ready-status"
                                                    }
                                                >
                                                    {game.readyPlayers?.[uid]
                                                        ? "READY"
                                                        : "WAITING"}
                                                </span>
                                            </div>
                                        )
                                    )}
                                </div>
                            </div>

                        </div>
                    </>
                )}

                {/* OPENING STATEMENT */}

                {game.phase === "openingStatement" && (
                    <>
                        <div className="compact-movie">
                            <img
                                src={movie.poster}
                                alt={`${movie.title} poster`}
                            />

                            <div>
                                <h2>{movie.title}</h2>
                                <p>{movie.year}</p>
                                <span>OPENING STATEMENT</span>
                            </div>
                        </div>

                        <div className="speaker-panel">
                            <p className="speaker-label">
                                NOW SPEAKING
                            </p>

                            <div className="speaker-avatar">
                                {currentSpeaker?.avatar}
                            </div>

                            <h2>{currentSpeaker?.nickname}</h2>

                            <p className="speaker-instruction">
                                {isMyTurn
                                    ? "CONVINCE US."
                                    : "LISTEN CAREFULLY."}
                            </p>

                            <div
                                className={`phase-timer ${secondsLeft <= 5 ? "urgent" : ""
                                    }`}
                            >
                                {minutes}:{seconds}
                            </div>

                            <div className="ready-progress">
                                <div
                                    className="ready-progress-fill"
                                    style={{
                                        width: `${timerProgress}%`,
                                    }}
                                />
                            </div>

                            {isMyTurn && (
                                <button
                                    className="finish-speaking"
                                    disabled={
                                        isFinishing ||
                                        game.speakerDone === true ||
                                        secondsLeft === 0
                                    }
                                    onClick={handleFinishSpeaking}
                                >
                                    I'M DONE
                                </button>
                            )}
                        </div>

                        <div className="speaking-list">
                            {game.speakingOrder?.map((uid, index) => {
                                const item = room.players?.[uid];

                                const status =
                                    index < game.speakerIndex
                                        ? "FINISHED"
                                        : index === game.speakerIndex
                                            ? "SPEAKING"
                                            : "WAITING";

                                return (
                                    <div
                                        className={`speaking-player ${status.toLowerCase()
                                            }`}
                                        key={uid}
                                    >
                                        <span className="speaking-number">
                                            {String(index + 1).padStart(2, "0")}
                                        </span>

                                        <span className="ready-avatar">
                                            {item?.avatar}
                                        </span>

                                        <strong>{item?.nickname}</strong>

                                        <span className="speaking-status">
                                            {status}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        <CoinPanel
                            room={room}
                            session={session}
                            secondsLeft={secondsLeft}
                        />
                    </>
                )}

                {/* FREE DISCUSSION */}

                {game.phase === "freeDiscussion" && (
                    <>
                        <h1 className="discussion-title">
                            TRUST NO ONE.
                        </h1>

                        <p
                            className="discussion-label"
                            onClick={
                                isHost ? handleSecretMusicTap : undefined
                            }
                            style={
                                isHost
                                    ? {
                                        userSelect: "none",
                                        touchAction: "manipulation",
                                    }
                                    : undefined
                            }
                        >
                            FREE DISCUSSION
                        </p>

                        <div
                            className={`phase-timer discussion-timer ${secondsLeft <= 10 ? "urgent" : ""
                                }`}
                        >
                            {minutes}:{seconds}
                        </div>

                        <div className="ready-progress">
                            <div
                                className="discussion-progress-fill"
                                style={{
                                    width: `${timerProgress}%`,
                                }}
                            />
                        </div>

                        <div className="compact-movie">
                            <img
                                src={movie.poster}
                                alt={`${movie.title} poster`}
                            />

                            <div>
                                <h2>{movie.title}</h2>
                                <p>{movie.year}</p>
                                <span>WHO IS LYING?</span>
                            </div>
                        </div>

                        <CoinPanel
                            room={room}
                            session={session}
                            secondsLeft={secondsLeft}
                        />
                    </>
                )}

                {/* TRUTH REVEAL */}

                {game.phase === "truthReveal" && (
                    <TruthReveal
                        key={game.currentRound}
                        room={room}
                        session={session}
                        movie={movie}
                    />
                )}

                {/* FINAL RESULTS */}

                {game.phase === "finalResults" && (
                    <FinalResults
                        room={room}
                        session={session}
                        onReturnHome={onReturnHome}
                    />
                )}

                {game.phase !== "finalResults" && (
                    <button
                        className="leave-room-button"
                        onClick={async () => {
                            const confirmed = window.confirm(
                                isHost
                                    ? "End the game for everyone?"
                                    : "Are you sure you want to leave the game?"
                            );

                            if (!confirmed) return;

                            try {
                                await leaveGame(session.roomCode);
                                onReturnHome();
                            } catch (error) {
                                alert(error.message);
                            }
                        }}
                    >
                        {isHost ? "END GAME" : "LEAVE GAME"}
                    </button>
                )}
            </div>
        </main>
    );
}

export default Game;