import { localizeError } from "./uiErrors";
import { useLanguage } from "./LanguageContext";
import { useState } from "react";
import {
    requestCoinTransfer,
    ROUND_COIN_LIMIT,
} from "./roomService";

function CoinPanel({ room, session, secondsLeft }) {
    const { t } = useLanguage();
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
                {t("WHO IS LYING?", "누가 거짓말하고 있을까요?")}
            </h2>

            <div className="coin-summary">

                <div className="coin-summary-card">
                    <span>{t("YOUR COINS", "내 코인")}</span>
                    <strong className="coin-balance">
                        {myCoins} 🪙
                    </strong>
                </div>

                <div className="coin-summary-card">
                    <span>{t("ROUND LIMIT LEFT", "남은 부여 한도")}</span>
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
                                {t("SUS! +1", "의심! +1")}
                            </button>

                        </div>
                    ))}

            </div>

            {pendingCount > 0 && (
                <p className="coin-pending">
                    {t(`Processing ${pendingCount} coin(s)...`, `코인 ${pendingCount}개 처리 중...`)}
                </p>
            )}

            {remainingLimit === 0 && (
                <p className="coin-warning">
                    {t("ROUND COIN LIMIT REACHED", "라운드 코인 한도에 도달했습니다")}
                </p>
            )}

            {myCoins === 0 && (
                <p className="coin-warning">
                    {t("YOU HAVE NO COINS LEFT", "남은 코인이 없습니다")}
                </p>
            )}

            {error && (
                <p className="phase-error">{localizeError(error, t)}</p>
            )}

            <p className="secret-message">
                {t("Give coins to players you suspect.", "의심되는 플레이어에게 코인을 주세요.")}
            </p>

        </section>
    );
}

export default CoinPanel;