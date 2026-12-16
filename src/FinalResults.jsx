import { showFinalRanking } from "./roomService";

function FinalResults({
    room,
    session,
    onReturnHome,
    isDisplay = false,
}) {
    const transfers = Object.values(
        room.coinTransfers || {}
    ).flatMap((round) => Object.values(round));

    const results = Object.entries(
        room.players || {}
    ).map(([uid, player]) => {
        const sent = transfers
            .filter((item) => item.from === uid)
            .reduce((sum, item) => sum + item.amount, 0);

        const received = transfers
            .filter((item) => item.to === uid)
            .reduce((sum, item) => sum + item.amount, 0);

        return {
            uid,
            ...player,
            sent,
            received,
        };
    });

    results.sort(
        (a, b) =>
            a.coins - b.coins ||
            a.nickname.localeCompare(b.nickname)
    );

    if (!results.length) return null;

    const maxCoins = Math.max(
        ...results.map((p) => p.coins)
    );

    const minCoins = Math.min(
        ...results.map((p) => p.coins)
    );

    const maxReceived = Math.max(
        ...results.map((p) => p.received)
    );

    const maxSent = Math.max(
        ...results.map((p) => p.sent)
    );

    const allTied = maxCoins === minCoins;

    const losers = allTied
        ? []
        : results.filter((p) => p.coins === maxCoins);

    const awards = [
        {
            title: "THE SURVIVOR",
            icon: "🏆",
            description: "Fewest coins remaining",
            players: allTied
                ? []
                : results.filter((p) => p.coins === minCoins),
        },
        {
            title: "MOST SUSPICIOUS",
            icon: "👀",
            description: "Most coins received",
            players: maxReceived > 0
                ? results.filter((p) => p.received === maxReceived)
                : [],
        },
        {
            title: "MOST AGGRESSIVE",
            icon: "🎯",
            description: "Most coins given",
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
            alert(error.message);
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
                    ? "FINAL RESULTS"
                    : "GAME OVER."}
            </h1>

            <p className="truth-subtitle">
                {room.game.currentRound === room.rounds
                    ? `${room.rounds} ROUNDS SCHEDULED`
                    : "GAME ENDED EARLY"}
            </p>

            {showLoser && (
                <div className="loser-panel">

                    <p className="loser-label">
                        {allTied ? "DRAW" : "THE LOSER"}
                    </p>

                    {allTied ? (
                        <>
                            <div className="loser-avatar">🤝</div>
                            <h2>EVERYONE TIED!</h2>
                        </>
                    ) : (
                        losers.map((player) => (
                            <div key={player.uid}>
                                <div className="loser-avatar">
                                    {player.avatar}
                                </div>

                                <h2>{player.nickname}</h2>

                                <strong className="loser-coins">
                                    {player.coins} 🪙
                                </strong>
                            </div>
                        ))
                    )}

                    <p className="loser-message">
                        {allTied
                            ? "Nobody loses this time."
                            : "You've been caught!"}
                    </p>

                </div>
            )}

            {showRanking && (
                <>
                    <h2 className="truth-results-label ranking-label">
                        FINAL RANKING
                    </h2>

                    <div className="final-ranking">

                        {results.map((player) => (
                            <div
                                className={`ranking-player ${!allTied && player.coins === maxCoins
                                    ? "last-place"
                                    : ""
                                    }`}
                                key={player.uid}
                            >

                                <span className="ranking-position">
                                    #{results.findIndex(
                                        (p) => p.coins === player.coins
                                    ) + 1}
                                </span>

                                <div className="player-avatar">
                                    {player.avatar}
                                </div>

                                <div className="ranking-details">

                                    <strong>
                                        {player.nickname}
                                        {player.left === true && (
                                            <span className="you-tag"> LEFT</span>
                                        )}
                                        {!isDisplay && player.uid === session?.playerId && (
                                            <span className="you-tag">
                                                {" "}YOU
                                            </span>
                                        )}
                                    </strong>

                                    <span className="ranking-stats">
                                        Given: {player.sent}
                                        {" · "}
                                        Received: {player.received}
                                    </span>

                                </div>

                                <strong className="truth-coins">
                                    {player.coins} 🪙
                                </strong>

                            </div>
                        ))}

                    </div>

                    <h2 className="truth-results-label awards-label">
                        SPECIAL AWARDS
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
                        THANKS FOR PLAYING!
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
                        SHOW FINAL RANKING
                    </button>
                )}

            {!isDisplay && (
                <button
                    className="next-round-button"
                    onClick={onReturnHome}
                >
                    BACK TO MAIN MENU
                </button>
            )}

        </section>
    );
}

export default FinalResults;