import { useState } from "react";
import {
    requestCoinTransfer,
    ROUND_COIN_LIMIT,
} from "./roomService";

function CoinPanel({ room, session, secondsLeft }) {
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState("");

    const game = room.game;
    const player = room.players?.[session.playerId];

    const myCoins = player?.coins ?? 0;

    const sentCoins =
        game.roundCoinsSent?.[session.playerId] || 0;

    const remainingLimit = Math.max(
        0,
        ROUND_COIN_LIMIT - sentCoins
    );

    const pendingCount = Object.values(
        room.coinRequests || {}
    ).filter(
        (request) =>
            request.from === session.playerId &&
            request.round === game.currentRound
    ).length;

    const availableCoins = Math.max(
        0,
        Math.min(myCoins, remainingLimit) - pendingCount
    );

    const canSend =
        availableCoins > 0 &&
        secondsLeft > 0 &&
        !isSending;

    const handleSendCoin = async (recipientId) => {
        if (!canSend) return;

        try {
            setIsSending(true);
            setError("");

            await requestCoinTransfer(
                session.roomCode,
                recipientId,
                game.currentRound
            );
        } catch (error) {
            setError(error.message);
        } finally {
            setIsSending(false);
        }
    };

    return (
        <section className="coin-panel">

            <h2 className="coin-panel-title">
                WHO IS LYING?
            </h2>

            <div className="coin-summary">

                <div className="coin-summary-card">
                    <span>YOUR COINS</span>
                    <strong className="coin-balance">
                        {myCoins} 🪙
                    </strong>
                </div>

                <div className="coin-summary-card">
                    <span>ROUND LIMIT LEFT</span>
                    <strong
                        className={
                            remainingLimit === 0
                                ? "coin-limit exhausted"
                                : "coin-limit"
                        }
                    >
                        {remainingLimit} / {ROUND_COIN_LIMIT}
                    </strong>
                </div>

            </div>

            <div className="ready-progress">
                <div
                    className="ready-progress-fill"
                    style={{
                        width: `${remainingLimit / ROUND_COIN_LIMIT * 100
                            }%`,
                    }}
                />
            </div>

            <div className="coin-target-list">

                {Object.entries(room.players || {})
                    .filter(
                        ([uid, item]) =>
                            uid !== session.playerId &&
                            item.left !== true
                    )
                    .map(([uid, item]) => (
                        <div className="coin-target" key={uid}>

                            <div className="player-avatar">
                                {item.avatar}
                            </div>

                            <div className="coin-target-details">
                                <strong>{item.nickname}</strong>

                                <span className="target-coins">
                                    {item.coins} 🪙
                                </span>
                            </div>

                            <button
                                className="sus-button"
                                disabled={!canSend}
                                onClick={() => handleSendCoin(uid)}
                            >
                                SUS! +1
                            </button>

                        </div>
                    ))}

            </div>

            {pendingCount > 0 && (
                <p className="coin-pending">
                    Processing {pendingCount} coin(s)...
                </p>
            )}

            {remainingLimit === 0 && (
                <p className="coin-warning">
                    ROUND COIN LIMIT REACHED
                </p>
            )}

            {myCoins === 0 && (
                <p className="coin-warning">
                    YOU HAVE NO COINS LEFT
                </p>
            )}

            {error && (
                <p className="phase-error">{error}</p>
            )}

            <p className="secret-message">
                Give coins to players you suspect.
            </p>

        </section>
    );
}

export default CoinPanel;