import { localizeError } from "./uiErrors";
import { useLanguage } from "./LanguageContext";
import FinalResults from "./FinalResults";
import { useEffect, useState, useRef } from "react";
import GameSymbols from "./GameSymbols";
import { getMovieById } from "./movieService";
import DisplayTruthReveal from "./DisplayTruthReveal";
import SoundSettings from "./SoundSettings";

import {
    subscribeToRoom,
    subscribeToServerTime,
    connectMainDisplay,
    registerMainDisplay,
} from "./roomService";

import "./MainDisplay.css";
import {
    playMusic,
    stopMusic,
} from "./musicService";
import {
    playSound,
} from "./soundService";
import Tutorial from "./Tutorial";

function MainDisplay({
    roomCode,
    onReturnHome,
    soundEnabled,
    onToggleSound,
}) {
    const { t } = useLanguage();
    const [room, setRoom] = useState(null);
    const [error, setError] = useState("");
    const [offset, setOffset] = useState(0);
    const previousSoundState = useRef(null);
    const lastCountdown = useRef(null);
    const [currentTime, setCurrentTime] = useState(
        () => Date.now()
    );

    // Subscribe to public room data
    useEffect(() => {
        let cancelled = false;
        let unsubscribe;

        const reconnect = async () => {
            try {
                await connectMainDisplay(roomCode);

                if (cancelled) return;

                unsubscribe = subscribeToRoom(
                    roomCode,
                    (data) => {
                        if (!data) {
                            localStorage.removeItem("movieDisplayRoom");
                            setRoom(null);
                            setError("The room has been closed.");
                            return;
                        }

                        setRoom(data);
                        setError("");
                    },
                    (error) => setError(error.message)
                );
            } catch (error) {
                if (!cancelled) {
                    if (error.message === "Room not found.") {
                        localStorage.removeItem("movieDisplayRoom");
                    }

                    setError(error.message);
                }
            }
        };

        reconnect();

        return () => {
            cancelled = true;
            unsubscribe?.();
        };
    }, [roomCode]);
    // Register main display presence
    const roomAvailable = Boolean(room) && !error;

    useEffect(() => {
        if (!roomAvailable) return;

        return registerMainDisplay(roomCode);
    }, [roomCode, roomAvailable]);
    // Synchronize server time
    useEffect(() => {
        return subscribeToServerTime(setOffset);
    }, []);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(Date.now() + offset);
        }, 100);

        return () => clearInterval(interval);
    }, [offset]);

    const game = room?.game;

    // Select BGM for current game phase
    const bgmTrack = error || !room
        ? null
        : room.status === "lobby"
            ? "lobby"
            : game?.phase === "freeDiscussion"
                ? (
                    game.secretMusic
                        ? "sandstorm"
                        : "discussion"
                )
                : game?.phase === "finalResults"
                    ? "results"
                    : null;

    // Control background music
    useEffect(() => {
        if (soundEnabled && bgmTrack) {
            playMusic(bgmTrack);
        } else {
            stopMusic();
        }

        return () => stopMusic();
    }, [soundEnabled, bgmTrack]);
    // GAME EVENT SOUND EFFECTS

    useEffect(() => {
        if (!room) {
            previousSoundState.current = null;
            return;
        }

        const currentState = {
            status: room.status,
            phase: game?.phase,
            round: game?.currentRound,
            speakerIndex: game?.speakerIndex,

            playerIds: Object.keys(room.players || {}),

            transferIds: Object.keys(
                room.coinTransfers?.[game?.currentRound] || {}
            ),
        };

        const previous = previousSoundState.current;

        previousSoundState.current = currentState;

        if (!soundEnabled || !previous) return;

        const phaseChanged =
            previous.phase !== currentState.phase ||
            previous.round !== currentState.round;

        // Player joined
        if (
            room.status === "lobby" &&
            currentState.playerIds.some(
                (id) => !previous.playerIds.includes(id)
            )
        ) {
            playSound("join");
        }

        // Movie reveal
        if (
            phaseChanged &&
            currentState.phase === "movieReveal"
        ) {
            playSound("movieReveal");
        }

        // New speaker
        if (
            currentState.phase === "openingStatement" &&
            (
                phaseChanged ||
                previous.speakerIndex !== currentState.speakerIndex
            )
        ) {
            playSound("speaker");
        }

        // Coin transfer
        if (
            previous.round === currentState.round &&
            currentState.transferIds.some(
                (id) => !previous.transferIds.includes(id)
            )
        ) {
            playSound("coin");
        }

        // Truth reveal
        if (
            phaseChanged &&
            currentState.phase === "truthReveal"
        ) {
            playSound("truthReveal");
        }

        // Final results
        if (
            phaseChanged &&
            currentState.phase === "finalResults"
        ) {
            playSound("gameOver");
        }

    }, [room, game, soundEnabled]);


    // COUNTDOWN SOUND EFFECTS

    useEffect(() => {
        const isTimedPhase =
            game?.phase === "openingStatement" ||
            game?.phase === "freeDiscussion";

        if (
            !soundEnabled ||
            !isTimedPhase ||
            !game?.phaseEndsAt
        ) {
            lastCountdown.current = null;
            return;
        }

        const checkCountdown = () => {
            const seconds = Math.max(
                0,
                Math.ceil(
                    (game.phaseEndsAt - (Date.now() + offset)) / 1000
                )
            );

            const key = [
                game.currentRound,
                game.phase,
                game.speakerIndex,
                game.phaseEndsAt,
                seconds,
            ].join("-");

            if (lastCountdown.current === key) return;

            lastCountdown.current = key;

            if (seconds > 0 && seconds <= 5) {
                playSound("countdown");
            }

            if (seconds === 0) {
                playSound("timeUp");
            }
        };

        checkCountdown();

        const interval = setInterval(
            checkCountdown,
            100
        );

        return () => clearInterval(interval);

    }, [
        soundEnabled,
        game?.phase,
        game?.phaseEndsAt,
        game?.currentRound,
        game?.speakerIndex,
        offset,
    ]);

    const movie = game
        ? getMovieById(game.currentMovieId)
        : null;

    const players = Object.entries(
        room?.players || {}
    ).filter(([, player]) => player.left !== true);

    const readyCount = players.filter(
        ([uid]) => game?.readyPlayers?.[uid] === true
    ).length;

    const currentSpeakerId =
        game?.speakingOrder?.[game.speakerIndex];

    const currentSpeaker =
        room?.players?.[currentSpeakerId];

    const secondsLeft = Math.max(
        0,
        Math.ceil(
            ((game?.phaseEndsAt || 0) - currentTime) / 1000
        )
    );

    const timer = `${String(
        Math.floor(secondsLeft / 60)
    ).padStart(2, "0")}:${String(
        secondsLeft % 60
    ).padStart(2, "0")}`;

    const toggleFullscreen = async () => {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            } else if (
                document.documentElement.requestFullscreen
            ) {
                await document.documentElement.requestFullscreen();
            } else {
                alert(t("Fullscreen is unavailable on this device.", "이 기기에서 전체 화면을 사용할 수 없습니다."));
            }
        } catch (error) {
            console.error(error);
        }
    };

    if (error || !room) {
        return (
            <main className="main-display">
                <GameSymbols />

                <h1>{error ? localizeError(error, t) : t("CONNECTING...", "연결 중...")}</h1>

                <button
                    className="leave-room-button"
                    onClick={onReturnHome}
                >
                    {t("BACK TO MAIN MENU", "메인 메뉴로 돌아가기")}
                </button>
            </main>
        );
    }

    return (
        <main className="main-display">

            <header className="display-header">

                <GameSymbols />

                <span className="display-round">
                    {game
                        ? t(`ROUND ${game.currentRound} / ${room.rounds}`, `라운드 ${game.currentRound} / ${room.rounds}`)
                        : t(`${room.rounds} ROUNDS`, `총 ${room.rounds}라운드`)}
                </span>

                <span className="display-room">
                    {t("ROOM", "방 코드")} {roomCode}
                </span>

            </header>

            {room.status === "lobby" &&
                room.tutorial?.active && (
                    <Tutorial
                        page={room.tutorial.page}
                        openingDuration={room.openingDuration}
                        discussionDuration={room.discussionDuration}
                        isDisplay={true}
                    />
                )}
            {/* LOBBY */}

            {room.status === "lobby" &&
                !room.tutorial?.active && (
                    <section className="display-lobby">

                        <h1>
                            {t("I'VE SEEN THIS MOVIE BEFORE!!", "난 이 영화를 봤어요!!")}
                        </h1>

                        <p>{t("JOIN THE GAME", "게임에 참가하세요")}</p>

                        <div className="display-room-code">
                            {roomCode}
                        </div>

                        <h2>
                            {t(`${players.length} PLAYERS JOINED`, `${players.length}명 참가 완료`)}
                        </h2>

                        <p>{t("WAITING FOR HOST...", "방장을 기다리는 중...")}</p>

                    </section>
                )}

            {/* GAME */}

            {room.status === "playing" &&
                movie &&
                game.phase !== "truthReveal" &&
                game.phase !== "finalResults" && (
                    <section className="display-game">

                        <div className="display-movie">

                            <img
                                src={movie.poster}
                                alt={t(`${movie.englishTitle || movie.title} poster`, `${movie.title} 포스터`)}
                            />

                        </div>

                        <div className="display-stage">

                            <h1>{t(movie.englishTitle || movie.title, movie.title)}</h1>

                            <p className="display-year">
                                {movie.year}
                            </p>

                            {/* MOVIE REVEAL */}

                            {game.phase === "movieReveal" && (
                                <>
                                    <h2>{t("HAVE YOU SEEN THIS MOVIE?", "이 영화를 본 적 있나요?")}</h2>

                                    <div className="display-ready-count">
                                        {readyCount} / {players.length}
                                    </div>

                                    <p>{t("PLAYERS READY", "플레이어 준비 완료")}</p>
                                </>
                            )}

                            {/* OPENING STATEMENT */}

                            {game.phase === "openingStatement" && (
                                <>
                                    <h2>{t("OPENING STATEMENT", "한줄평")}</h2>

                                    <p>{t("NOW SPEAKING", "발언 중")}</p>

                                    <div className="display-speaker-avatar">
                                        {currentSpeaker?.avatar}
                                    </div>

                                    <h2 className="display-speaker-name">
                                        {currentSpeaker?.nickname}
                                    </h2>

                                    <div className="display-timer">
                                        {timer}
                                    </div>
                                </>
                            )}

                            {/* FREE DISCUSSION */}

                            {game.phase === "freeDiscussion" && (
                                <>
                                    <h2>{t("TRUST NO ONE.", "아무도 믿지 마세요.")}</h2>

                                    <p>{t("FREE DISCUSSION", "자유 토론")}</p>

                                    <div className="display-timer">
                                        {timer}
                                    </div>

                                    <p>{t("WHO IS LYING?", "누가 거짓말하고 있을까요?")}</p>
                                </>
                            )}



                        </div>

                    </section>
                )}
            {game?.phase === "truthReveal" && movie && (
                <DisplayTruthReveal
                    key={game.currentRound}
                    room={room}
                    roomCode={roomCode}
                    movie={movie}
                />
            )}
            {game?.phase === "finalResults" && (
                <div className="display-final-results">
                    <FinalResults
                        room={room}
                        isDisplay={true}
                    />
                </div>
            )}
            {/* PUBLIC PLAYER LIST */}
            {!room.tutorial?.active &&
                game?.phase !== "truthReveal" &&
                game?.phase !== "finalResults" && (
                    <section className="display-players">

                        {players.map(([uid, player]) => (
                            <div
                                key={uid}
                                className={`display-player ${game?.phase === "openingStatement" &&
                                    uid === currentSpeakerId
                                    ? "active-speaker"
                                    : ""
                                    }`}
                            >

                                <div className="display-player-avatar">
                                    {player.avatar}
                                </div>

                                <strong>{player.nickname}</strong>

                                <span className="display-player-coins">
                                    {player.coins} 🪙
                                </span>

                                {game?.phase === "movieReveal" && (
                                    <span
                                        className={
                                            game.readyPlayers?.[uid]
                                                ? "display-ready"
                                                : "display-waiting"
                                        }
                                    >
                                        {game.readyPlayers?.[uid]
                                            ? t("READY", "준비 완료")
                                            : t("WAITING", "대기 중")}
                                    </span>
                                )}

                                {uid === room.hostId && (
                                    <span className="display-host-tag">
                                        {t("HOST", "방장")}
                                    </span>
                                )}

                            </div>
                        ))}

                    </section>
                )}

            <footer className="display-footer">

                <button onClick={onReturnHome}>
                    {t("DISCONNECT DISPLAY", "화면 연결 해제")}
                </button>
                <SoundSettings
                    soundEnabled={soundEnabled}
                    onToggle={onToggleSound}
                />
                <button onClick={toggleFullscreen}>
                    {t("FULLSCREEN", "전체 화면")}
                </button>

            </footer>

        </main>
    );
}

export default MainDisplay;