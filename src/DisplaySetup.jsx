import { localizeError } from "./uiErrors";
import { useLanguage } from "./LanguageContext";
import { useState } from "react";
import GameSymbols from "./GameSymbols";
import MainDisplay from "./MainDisplay";
import { connectMainDisplay } from "./roomService";

function DisplaySetup({
    onReturnHome,
    soundEnabled,
    onToggleSound,
}) {
    const { t } = useLanguage();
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
                    {t("MAIN DISPLAY", "공용 화면")}
                </h1>

                <p className="secret-message">
                    {t("For TV and shared screens", "TV 및 공용 스크린용")}
                </p>

                <form onSubmit={handleConnect}>

                    <p className="challenge-label">
                        {t("ENTER ROOM CODE", "방 코드 입력")}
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
                        <p className="phase-error">{localizeError(error, t)}</p>
                    )}

                    <button
                        className="next-round-button"
                        type="submit"
                        disabled={
                            roomCode.length !== 4 || isConnecting
                        }
                    >
                        {isConnecting
                            ? t("CONNECTING...", "연결 중...")
                            : t("CONNECT DISPLAY", "화면 연결")}
                    </button>

                </form>

                <button
                    className="leave-room-button"
                    onClick={onReturnHome}
                >
                    {t("BACK TO MAIN MENU", "메인 메뉴로 돌아가기")}
                </button>

            </div>
        </main>
    );
}

export default DisplaySetup;