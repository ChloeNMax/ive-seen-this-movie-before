import { localizeError } from "./uiErrors";
import { useLanguage } from "./LanguageContext";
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
    const { t } = useLanguage();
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
            alert(localizeError(error.message, t));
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
            alert(localizeError(error.message, t));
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
            t("End discussion and reveal the truth?", "토론을 끝내고 진실을 공개하시겠습니까?")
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
            alert(localizeError(error.message, t));
        } finally {
            setIsSkipping(false);
        }
    };

    if (!movie) {
        return (
            <main className="profile-page">
                <h2>{t("Movie not found.", "영화를 찾을 수 없습니다.")}</h2>
            </main>
        );
    }

    return (
        <main className="profile-page">
            <div className="game-container">

                <GameSymbols />

                <div className="game-header">
                    <span className="round-counter">
                        {t("ROUND", "라운드")} {String(game.currentRound).padStart(2, "0")}
                        {" / "}
                        {room.rounds}
                    </span>

                    <span className="game-coins">
                        {player?.coins ?? 0} 🪙

                        <span className="game-score-total">
                            {totalScore > 0 ? "+" : ""}
                            {totalScore}{t(" PTS", "점")}
                        </span>
                    </span>
                </div>

                {phaseError && (
                    <p className="phase-error">
                        {localizeError(phaseError, t)}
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
                            ? t("SKIPPING...", "건너뛰는 중...")
                            : t("⏭ SKIP DISCUSSION", "⏭ 토론 종료")}
                    </button>
                )}
                {/* MOVIE REVEAL */}

                {game.phase === "movieReveal" && (
                    <>
                        <p className="challenge-label">
                            {t("YOUR NEXT CHALLENGE", "이번 라운드의 영화")}
                        </p>

                        <img
                            className="movie-poster"
                            src={movie.poster}
                            alt={t(`${movie.englishTitle || movie.title} poster`, `${movie.title} 포스터`)}
                        />

                        <h1 className="current-movie-title">
                            {t(movie.englishTitle || movie.title, movie.title)}
                        </h1>

                        <p className="movie-year">
                            {movie.year}
                        </p>

                        <div className="watch-question">

                            {!hasAnswered ? (
                                <>
                                    <h2>
                                        {t("HAVE YOU SEEN THIS MOVIE BEFORE?", "이 영화를 본 적 있나요?")}
                                    </h2>

                                    <div className="watch-buttons">
                                        <button
                                            className="watched-button"
                                            disabled={isSubmitting}
                                            onClick={() =>
                                                handleWatchAnswer(true)
                                            }
                                        >
                                            {t("I HAVE.", "봤어요.")}
                                        </button>

                                        <button
                                            className="not-watched-button"
                                            disabled={isSubmitting}
                                            onClick={() =>
                                                handleWatchAnswer(false)
                                            }
                                        >
                                            {t("I HAVEN'T.", "안 봤어요.")}
                                        </button>
                                    </div>

                                    <p className="secret-message">
                                        {t("Your answer will remain secret. For now.", "아직은 당신의 답변이 비밀입니다.")}
                                    </p>
                                </>
                            ) : (
                                <div className="answer-locked">
                                    <span className="lock-icon">🔒</span>

                                    <h2>{t("ANSWER LOCKED", "답변 완료")}</h2>

                                    <p>
                                        {allReady
                                            ? t("All players are ready!", "모든 플레이어가 준비되었습니다!")
                                            : t("Waiting for other players...", "다른 플레이어를 기다리는 중...")}
                                    </p>
                                </div>
                            )}

                            <div className="ready-section">
                                <p className="ready-counter">
                                    {readyCount} / {totalPlayers}
                                    {t(" PLAYERS READY", "명 준비 완료")}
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
                                                        ? t("READY", "준비 완료")
                                                        : t("WAITING", "대기 중")}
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
                                alt={t(`${movie.englishTitle || movie.title} poster`, `${movie.title} 포스터`)}
                            />

                            <div>
                                <h2>{t(movie.englishTitle || movie.title, movie.title)}</h2>
                                <p>{movie.year}</p>
                                <span>{t("OPENING STATEMENT", "한줄평")}</span>
                            </div>
                        </div>

                        <div className="speaker-panel">
                            <p className="speaker-label">
                                {t("NOW SPEAKING", "발언 중")}
                            </p>

                            <div className="speaker-avatar">
                                {currentSpeaker?.avatar}
                            </div>

                            <h2>{currentSpeaker?.nickname}</h2>

                            <p className="speaker-instruction">
                                {isMyTurn
                                    ? t("CONVINCE US.", "모두를 설득하세요.")
                                    : t("LISTEN CAREFULLY.", "잘 들어보세요.")}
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
                                    {t("I'M DONE", "발언 완료")}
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
                                            {t(status, ({ FINISHED: "완료", SPEAKING: "발언 중", WAITING: "대기 중" })[status])}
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
                            {t("TRUST NO ONE.", "아무도 믿지 마세요.")}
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
                            {t("FREE DISCUSSION", "자유 토론")}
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
                                alt={t(`${movie.englishTitle || movie.title} poster`, `${movie.title} 포스터`)}
                            />

                            <div>
                                <h2>{t(movie.englishTitle || movie.title, movie.title)}</h2>
                                <p>{movie.year}</p>
                                <span>{t("WHO IS LYING?", "누가 거짓말하고 있을까요?")}</span>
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
                                    ? t("End the game for everyone?", "모든 참가자의 게임을 종료하시겠습니까?")
                                    : t("Are you sure you want to leave the game?", "정말 게임에서 나가시겠습니까?")
                            );

                            if (!confirmed) return;

                            try {
                                await leaveGame(session.roomCode);
                                onReturnHome();
                            } catch (error) {
                                alert(localizeError(error.message, t));
                            }
                        }}
                    >
                        {isHost ? t("END GAME", "게임 종료") : t("LEAVE GAME", "게임 나가기")}
                    </button>
                )}
            </div>
        </main>
    );
}

export default Game;