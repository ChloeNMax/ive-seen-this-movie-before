import { useLanguage } from "./LanguageContext";
import "./Tutorial.css";

export const TUTORIAL_PAGE_COUNT = 5;

function Tutorial({
  page = 0,
  isHost = false,
  isDisplay = false,
  hasMainDisplay = false,
  onNext,
  onBack,
  onFinish,
}) {
  const { t } = useLanguage();
  const pages = [
    {
      icon: "🪙",
      label: t("STARTING COINS", "시작 코인"),
      title: t("EVERY COIN COUNTS.", "코인을 현명하게 사용하세요."),
      description:
        t("Every player starts with 20 coins and 0 points. Use your coins wisely to catch the players who are bluffing.", "모든 플레이어는 코인 20개와 0점으로 시작합니다. 코인을 현명하게 사용해 거짓말하는 플레이어를 찾아내세요."),
      highlight: t("20 COINS / 0 POINTS", "코인 20개 / 0점"),
      color: "gold",
    },
    {
      icon: "🎬",
      label: t("MOVIE REVEAL", "영화 공개"),
      title: t("HAVE YOU SEEN IT?", "이 영화를 보셨나요?"),
      description:
        t("A movie will be revealed each round. Answer honestly on your phone. Your answer will remain secret until the end of the round.", "매 라운드 영화가 공개됩니다. 휴대폰에서 솔직하게 답하세요. 답변은 라운드가 끝날 때까지 비밀입니다."),
      highlight: t("YES / NO", "봤어요 / 안 봤어요"),
      color: "teal",
    },
    {
      icon: "🎤",
      label: t("OPENING STATEMENT", "한줄평"),
      title: t("ACT LIKE YOU KNOW.", "본 것처럼 연기하세요."),
      description:
        t("Take turns describing the movie in ONE sentence. Even if you haven't seen it, try to convince everyone that you have.", "돌아가며 영화에 대해 한 문장으로 설명하세요. 영화를 보지 않았더라도 본 것처럼 모두를 설득하세요."),
      color: "pink",
    },
    {
      icon: "💬",
      label: t("FREE DISCUSSION", "자유 토론"),
      title: t("TRUST NO ONE.", "아무도 믿지 마세요."),
      description:
        t("Discuss the movie and give coins to players you suspect are bluffing. You can give up to 10 coins per round during opening statements and free discussion.", "영화에 대해 토론하고 거짓말이 의심되는 플레이어에게 코인을 주세요. 한줄평과 자유 토론 중 라운드당 최대 10개까지 줄 수 있습니다."),
      color: "teal",
    },
    {
      icon: "🏆",
      label: t("RESULTS", "결과"),
      title: t("THE TRUTH IS OUT.", "진실이 밝혀졌습니다."),
      description:
        t("Earn 1 point per coin given to someone who hasn't seen the movie. Lose 2 points per coin given to someone who has. If nobody has seen the movie, no points are awarded or deducted.", "영화를 보지 않은 사람에게 준 코인 1개당 1점 획득, 본 사람에게 준 코인 1개당 2점 차감됩니다. 아무도 영화를 보지 않았다면 점수가 가감되지 않습니다."),
      highlight: t("LOWEST SCORE = LOSER", "최저 점수 = 패배"),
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
      className={`tutorial ${isDisplay ? "tutorial-display" : ""
        }`}
    >
      <div className="tutorial-header">
        <span>{t("TUTORIAL", "튜토리얼")}</span>

        <span>
          {currentPage + 1} / {pages.length}
        </span>
      </div>

      <div className="tutorial-progress">
        <div
          className="tutorial-progress-fill"
          style={{
            width: `${((currentPage + 1) / pages.length) * 100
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

          {content.highlight && (
            <div className="tutorial-highlight">
              {content.highlight}
            </div>
          )}
        </div>
      ) : (
        <div className="tutorial-content">
          <div className="tutorial-icon">📺</div>

          <h1>{t("LOOK AT THE MAIN DISPLAY", "공용 화면을 봐주세요")}</h1>

          <p className="tutorial-description">
            {t("The tutorial is being shown on the main display.", "공용 화면에서 튜토리얼을 진행하고 있습니다.")}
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
            {t("BACK", "뒤로")}
          </button>

          <button
            className="tutorial-next"
            onClick={isLastPage ? onFinish : onNext}
          >
            {isLastPage ? t("START GAME", "게임 시작") : t("NEXT", "다음")}
          </button>
        </div>
      )}

      {!isHost && !isDisplay && (
        <p className="tutorial-waiting">
          {t("Waiting for the host...", "방장을 기다리는 중...")}
        </p>
      )}
    </section>
  );
}

export default Tutorial;