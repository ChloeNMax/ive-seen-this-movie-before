import "./Tutorial.css";

export const TUTORIAL_PAGE_COUNT = 5;

function Tutorial({
  page = 0,
  openingDuration = 15000,
  discussionDuration = 120000,
  isHost = false,
  isDisplay = false,
  hasMainDisplay = false,
  onNext,
  onBack,
  onFinish,
}) {
  const pages = [
    {
      icon: "🪙",
      label: "STARTING COINS",
      title: "EVERY COIN COUNTS.",
      description:
        "Every player starts with 20 coins. Your goal is to finish the game with as few coins as possible.",
      highlight: "20 COINS",
      color: "gold",
    },
    {
      icon: "🎬",
      label: "MOVIE REVEAL",
      title: "HAVE YOU SEEN IT?",
      description:
        "A movie will be revealed each round. Answer honestly on your phone. Your answer will remain secret until the end of the round.",
      highlight: "YES / NO",
      color: "teal",
    },
    {
      icon: "🎤",
      label: "OPENING STATEMENT",
      title: "ACT LIKE YOU KNOW.",
      description:
        "Take turns describing the movie. Even if you haven't seen it, try to convince everyone that you have.",
      highlight: `${openingDuration / 1000} SECONDS PER PLAYER`,
      color: "pink",
    },
    {
      icon: "💬",
      label: "FREE DISCUSSION",
      title: "TRUST NO ONE.",
      description:
        "Discuss the movie and give coins to players you suspect are bluffing. You can give up to 10 coins per round during opening statements and free discussion.",
      highlight: `${discussionDuration / 1000} SECONDS`,
      color: "teal",
    },
    {
      icon: "🏆",
      label: "RESULTS",
      title: "THE TRUTH IS OUT.",
      description:
        "Everyone's real answers are revealed at the end of each round. The player with the most coins at the end of the game loses!",
      highlight: "MOST COINS = LOSER",
      color: "gold",
    },
  ];

  const currentPage = Math.max(
    0,
    Math.min(page, pages.length - 1)
  );

  const content = pages[currentPage];
  const isLastPage = currentPage === pages.length - 1;

  const showContent = isDisplay || !hasMainDisplay;

  return (
    <section
      className={`tutorial ${
        isDisplay ? "tutorial-display" : ""
      }`}
    >
      <div className="tutorial-header">
        <span>TUTORIAL</span>

        <span>
          {currentPage + 1} / {pages.length}
        </span>
      </div>

      <div className="tutorial-progress">
        <div
          className="tutorial-progress-fill"
          style={{
            width: `${
              ((currentPage + 1) / pages.length) * 100
            }%`,
          }}
        />
      </div>

      {showContent ? (
        <div
          className={`tutorial-content tutorial-${content.color}`}
        >
          <div className="tutorial-icon">
            {content.icon}
          </div>

          <p className="tutorial-label">
            {content.label}
          </p>

          <h1>{content.title}</h1>

          <p className="tutorial-description">
            {content.description}
          </p>

          <div className="tutorial-highlight">
            {content.highlight}
          </div>
        </div>
      ) : (
        <div className="tutorial-content">
          <div className="tutorial-icon">📺</div>

          <h1>LOOK AT THE MAIN DISPLAY</h1>

          <p className="tutorial-description">
            The tutorial is being shown on the main display.
          </p>
        </div>
      )}

      <div className="tutorial-dots">
        {pages.map((_, index) => (
          <span
            key={index}
            className={
              index === currentPage ? "active" : ""
            }
          />
        ))}
      </div>

      {isHost && !isDisplay && (
        <div className="tutorial-controls">
          <button
            className="tutorial-back"
            onClick={onBack}
            disabled={currentPage === 0}
          >
            BACK
          </button>

          <button
            className="tutorial-next"
            onClick={isLastPage ? onFinish : onNext}
          >
            {isLastPage ? "START GAME" : "NEXT"}
          </button>
        </div>
      )}

      {!isHost && !isDisplay && (
        <p className="tutorial-waiting">
          Waiting for the host...
        </p>
      )}
    </section>
  );
}

export default Tutorial;