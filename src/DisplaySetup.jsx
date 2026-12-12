import { useState } from "react";
import GameSymbols from "./GameSymbols";
import MainDisplay from "./MainDisplay";
import { connectMainDisplay } from "./roomService";

function DisplaySetup({
    onReturnHome,
    soundEnabled,
    onToggleSound,
}) {
    const [roomCode, setRoomCode] = useState("");
    const [connectedRoom, setConnectedRoom] = useState(
        () => localStorage.getItem("movieDisplayRoom")
    );
    const [isConnecting, setIsConnecting] = useState(false);
    const [error, setError] = useState("");

    const handleConnect = async (event) => {
        event.preventDefault();

        if (roomCode.length !== 4 || isConnecting) {
            return;
        }

        try {
            setIsConnecting(true);
            setError("");

            const result = await connectMainDisplay(roomCode);

            localStorage.setItem("movieDisplayRoom", result);
            setConnectedRoom(result);
        } catch (error) {
            setError(error.message);
        } finally {
            setIsConnecting(false);
        }
    };

    if (connectedRoom) {
        return (
            <MainDisplay
                roomCode={connectedRoom}
                onReturnHome={onReturnHome}
                soundEnabled={soundEnabled}
                onToggleSound={onToggleSound}
            />
        );
    }

    return (
        <main className="profile-page">
            <div className="game-container">

                <GameSymbols />

                <h1 className="current-movie-title">
                    MAIN DISPLAY
                </h1>

                <p className="secret-message">
                    For TV and shared screens
                </p>

                <form onSubmit={handleConnect}>

                    <p className="challenge-label">
                        ENTER ROOM CODE
                    </p>

                    <input
                        className="display-code-input"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="0000"
                        value={roomCode}
                        onChange={(event) =>
                            setRoomCode(
                                event.target.value.replace(/\D/g, "")
                            )
                        }
                    />

                    {error && (
                        <p className="phase-error">{error}</p>
                    )}

                    <button
                        className="next-round-button"
                        type="submit"
                        disabled={
                            roomCode.length !== 4 || isConnecting
                        }
                    >
                        {isConnecting
                            ? "CONNECTING..."
                            : "CONNECT DISPLAY"}
                    </button>

                </form>

                <button
                    className="leave-room-button"
                    onClick={onReturnHome}
                >
                    BACK TO MAIN MENU
                </button>

            </div>
        </main>
    );
}

export default DisplaySetup;