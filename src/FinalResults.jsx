import { localizeError } from "./uiErrors";
import { useLanguage } from "./LanguageContext";
import {
    showFinalRanking,
    getPlayerScoreTotals,
} from "./roomService";

function FinalResults({
    room,
    session,
    onReturnHome,
    isDisplay = false,
}) {
    const { t } = useLanguage();
    const transfers = Object.values(
        room.coinTransfers || {}
    ).flatMap((round) => Object.values(round || {}));

    const results = Object.entries(
        room.players || {}
    ).map(([uid, player]) => {
        const sent = transfers
            .filter((item) => item.from === uid)
            .reduce((sum, item) => sum + item.amount, 0);

        const received = transfers
            .filter((item) => item.to === uid)
            .reduce((sum, item) => sum + item.amount, 0);

        const totals = getPlayerScoreTotals(room, uid);

        return {
            uid,
            ...player,
            sent,
            received,
            ...totals,
        };
    });

    results.sort(
        (a, b) =>
            b.score - a.score ||
            a.nickname.localeCompare(b.nickname)
    );

    if (!results.length) return null;

    const maxScore = Math.max(
        ...results.map((p) => p.score)
    );

    const minScore = Math.min(
        ...results.map((p) => p.score)
    );

    const maxReceived = Math.max(
        ...results.map((p) => p.received)
    );

    const maxSent = Math.max(
        ...results.map((p) => p.sent)
    );

    const allTied = maxScore === minScore;

    const losers = allTied
        ? []
        : results.filter((p) => p.score === minScore);

    const awards = [
        {
            title: t("THE SURVIVOR", "최후의 생존자"),
            icon: "🏆",
            description: t("Highest final score", "가장 높은 최종 점수"),
            players: allTied
                ? []
                : results.filter((p) => p.score === maxScore),
        },
        {
            title: t("MOST SUSPICIOUS", "최고의 의심 대상"),
            icon: "👀",
            description: t("Most coins received", "가장 많은 코인을 받은 플레이어"),
            players: maxReceived > 0
                ? results.filter((p) => p.received === maxReceived)
                : [],
        },
        {
            title: t("MOST AGGRESSIVE", "최고의 추리 공격수"),
            icon: "🎯",
            description: t("Most coins given", "가장 많은 코인을 준 플레이어"),
            players: maxSent > 0
                ? results.filter((p) => p.sent === maxSent)
                : [],
        },
    ];

    const displayPage =
        room.game?.resultDisplayPage || "loser";

    const showLoser =
        !isDisplay || displayPage === "loser";

    const showRanking =
        !isDisplay || displayPage === "ranking";

    const isHost =
        session?.playerId === room.hostId;

    const handleShowRanking = async () => {
        try {
            await showFinalRanking(session.roomCode);
        } catch (error) {
            alert(localizeError(error.message, t));
        }
    };

    return (
        <section
            className={`final-results ${isDisplay
                ? `display-result-${displayPage}`
                : ""
                }`}
        >

            <h1 className="final-title">
                {isDisplay && displayPage === "ranking"
                    ? t("FINAL RESULTS", "최종 결과")
                    : t("GAME OVER.", "게임 종료.")}
            </h1>

            <p className="truth-subtitle">
                {room.game.currentRound === room.rounds
                    ? t(`${room.rounds} ROUNDS SCHEDULED`, `총 ${room.rounds}라운드`)
                    : t("GAME ENDED EARLY", "게임 조기 종료")}
            </p>

            {showLoser && (
                <div className="loser-panel">

                    <p className="loser-label">
                        {allTied ? t("DRAW", "무승부") : t("THE LOSER", "패배자")}
                    </p>

                    {allTied ? (
                        <>
                            <div className="loser-avatar">🤝</div>
                            <h2>{t("EVERYONE TIED!", "모두 동점입니다!")}</h2>
                        </>
                    ) : (
                        losers.map((player) => (
                            <div key={player.uid}>
                                <div className="loser-avatar">
                                    {player.avatar}
                                </div>

                                <h2>{player.nickname}</h2>

                                <strong className="loser-coins">
                                    {player.score > 0 ? "+" : ""}
                                    {player.score}{t(" PTS", "점")}
                                </strong>
                            </div>
                        ))
                    )}

                    <p className="loser-message">
                        {allTied
                            ? t("Nobody loses this time.", "이번 게임에서는 패배자가 없습니다.")
                            : t("You've been caught!", "당신의 거짓말이 들통났습니다!")}
                    </p>

                </div>
            )}

            {showRanking && (
                <>
                    <h2 className="truth-results-label ranking-label">
                        {t("FINAL RANKING", "최종 순위")}
                    </h2>

                    <div className="final-ranking">

                        {results.map((player) => (
                            <div
                                className={`ranking-player ${!allTied && player.score === minScore
                                    ? "last-place"
                                    : ""
                                    }`}
                                key={player.uid}
                            >

                                <span className="ranking-position">
                                    #{results.findIndex(
                                        (p) => p.score === player.score
                                    ) + 1}
                                </span>

                                <div className="player-avatar">
                                    {player.avatar}
                                </div>

                                <div className="ranking-details">

                                    <strong>
                                        {player.nickname}
                                        {player.left === true && (
                                            <span className="you-tag"> {t("LEFT", "나감")}</span>
                                        )}
                                        {!isDisplay && player.uid === session?.playerId && (
                                            <span className="you-tag">
                                                {" "}{t("YOU", "나")}
                                            </span>
                                        )}
                                    </strong>

                                    <span className="ranking-stats">
                                        {t("Correct: ", "적발: ")}+{player.correctCoins}
                                        {" · "}
                                        {t("Wrong: ", "오답: ")}-{player.wrongCoins * 2}
                                        {" · "}
                                        {player.coins} 🪙
                                    </span>

                                </div>

                                <strong className="truth-coins">
                                    {player.score > 0 ? "+" : ""}
                                    {player.score}{t(" PTS", "점")}
                                </strong>
                            </div>
                        ))}

                    </div>

                    <h2 className="truth-results-label awards-label">
                        {t("SPECIAL AWARDS", "특별상")}
                    </h2>

                    <div className="award-list">

                        {awards
                            .filter((award) => award.players.length > 0)
                            .map((award) => (
                                <div
                                    className="award-card"
                                    key={award.title}
                                >

                                    <div className="award-icon">
                                        {award.icon}
                                    </div>

                                    <div className="award-details">

                                        <h3>{award.title}</h3>

                                        <p>{award.description}</p>

                                        {award.players.map((player) => (
                                            <strong key={player.uid}>
                                                {player.avatar} {player.nickname}
                                            </strong>
                                        ))}

                                    </div>

                                </div>
                            ))}

                    </div>

                    <p className="secret-message">
                        {t("THANKS FOR PLAYING!", "참가해 주셔서 감사합니다!")}
                    </p>
                </>
            )}

            {!isDisplay &&
                isHost &&
                displayPage === "loser" && (
                    <button
                        className="next-round-button"
                        onClick={handleShowRanking}
                    >
                        {t("SHOW FINAL RANKING", "최종 순위 보기")}
                    </button>
                )}

            {!isDisplay && (
                <button
                    className="next-round-button"
                    onClick={onReturnHome}
                >
                    {t("BACK TO MAIN MENU", "메인 메뉴로 돌아가기")}
                </button>
            )}

        </section>
    );
}

export default FinalResults;