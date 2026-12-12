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
    setMusicMuted,
} from "./musicService";
import {
    initAudio,
    playSound,
    setSoundMuted,
} from "./soundService";
import Tutorial from "./Tutorial";

function MainDisplay({ roomCode, onReturnHome }) {
    const [room, setRoom] = useState(null);
    const [error, setError] = useState("");
    const [offset, setOffset] = useState(0);
    const [soundEnabled, setSoundEnabled] = useState(false);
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
                ? "discussion"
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

    // Toggle display sound
    const toggleDisplaySound = async () => {
        const nextEnabled = !soundEnabled;

        if (nextEnabled) {
            setSoundMuted(false);
            setMusicMuted(false);

            await initAudio();

            playSound("click");

            if (bgmTrack) {
                playMusic(bgmTrack);
            }
        } else {
            setSoundMuted(true);
            setMusicMuted(true);

            stopMusic();
        }

        setSoundEnabled(nextEnabled);
    };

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
                alert("Fullscreen is unavailable on this device.");
            }
        } catch (error) {
            console.error(error);
        }
    };

    if (error || !room) {
        return (
            <main className="main-display">
                <GameSymbols />

                <h1>{error || "CONNECTING..."}</h1>

                <button
                    className="leave-room-button"
                    onClick={onReturnHome}
                >
                    BACK TO MAIN MENU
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
                        ? `ROUND ${game.currentRound} / ${room.rounds}`
                        : `${room.rounds} ROUNDS`}
                </span>

                <span className="display-room">
                    ROOM {roomCode}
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
                            I'VE SEEN THIS MOVIE BEFORE!!
                        </h1>

                        <p>JOIN THE GAME</p>

                        <div className="display-room-code">
                            {roomCode}
                        </div>

                        <h2>
                            {players.length} PLAYERS JOINED
                        </h2>

                        <p>WAITING FOR HOST...</p>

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
                                alt={`${movie.title} poster`}
                            />

                        </div>

                        <div className="display-stage">

                            <h1>{movie.title}</h1>

                            <p className="display-year">
                                {movie.year}
                            </p>

                            {/* MOVIE REVEAL */}

                            {game.phase === "movieReveal" && (
                                <>
                                    <h2>HAVE YOU SEEN THIS MOVIE?</h2>

                                    <div className="display-ready-count">
                                        {readyCount} / {players.length}
                                    </div>

                                    <p>PLAYERS READY</p>
                                </>
                            )}

                            {/* OPENING STATEMENT */}

                            {game.phase === "openingStatement" && (
                                <>
                                    <h2>OPENING STATEMENT</h2>

                                    <p>NOW SPEAKING</p>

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
                                    <h2>TRUST NO ONE.</h2>

                                    <p>FREE DISCUSSION</p>

                                    <div className="display-timer">
                                        {timer}
                                    </div>

                                    <p>WHO IS LYING?</p>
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
                                            ? "READY"
                                            : "WAITING"}
                                    </span>
                                )}

                                {uid === room.hostId && (
                                    <span className="display-host-tag">
                                        HOST
                                    </span>
                                )}

                            </div>
                        ))}

                    </section>
                )}

            <footer className="display-footer">

                <button onClick={onReturnHome}>
                    DISCONNECT DISPLAY
                </button>
                <SoundSettings
                    soundEnabled={soundEnabled}
                    onToggle={toggleDisplaySound}
                />
                <button onClick={toggleFullscreen}>
                    FULLSCREEN
                </button>

            </footer>

        </main>
    );
}

export default MainDisplay;