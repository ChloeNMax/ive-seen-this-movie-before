import FinalResults from "./FinalResults";
import { useEffect, useState } from "react";
import GameSymbols from "./GameSymbols";
import { getMovieById } from "./movieService";
import DisplayTruthReveal from "./DisplayTruthReveal";

import {
    subscribeToRoom,
    subscribeToServerTime,
    connectMainDisplay,
} from "./roomService";

import "./MainDisplay.css";

function MainDisplay({ roomCode, onReturnHome }) {
    const [room, setRoom] = useState(null);
    const [error, setError] = useState("");
    const [offset, setOffset] = useState(0);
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

            {/* LOBBY */}

            {room.status === "lobby" && (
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
            {game?.phase !== "truthReveal" &&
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

                <button onClick={toggleFullscreen}>
                    FULLSCREEN
                </button>

            </footer>

        </main>
    );
}

export default MainDisplay;