import { useState } from "react";
import GameSymbols from "./GameSymbols";
import movies from "./data/movies.json";
import frenchMovies from "./data/frenchMovies.json";
import koreanMovies from "./data/koreanMovies.json";
import { getMixedMovieCount } from "./movieService";
import { useLanguage } from "./LanguageContext";



function GameSetup({
  mode,
  profile,
  onBack,
  onSubmit,
  isLoading,
}) {
  const { t } = useLanguage();
  const [rounds, setRounds] = useState(10);
  const [roomCode, setRoomCode] = useState("");
  const [difficulty, setDifficulty] = useState("mixed");
  const [movieCategory, setMovieCategory] =
    useState("international");
  const [mixedCategories, setMixedCategories] =
    useState(["international", "french"]);
  const [selectedDecades, setSelectedDecades] =
    useState([]);
  const [openingTime, setOpeningTime] = useState(15);
  const [discussionTime, setDiscussionTime] = useState(120);

  const isHost = mode === "create";
  const difficulties = [
    { id: "easy", label: "EASY" },
    { id: "normal", label: "NORMAL" },
    { id: "hard", label: "HARD" },
    { id: "mixed", label: "MIXED" },
  ];

  const decades = [
    1940, 1950, 1960, 1970, 1980,
    1990, 2000, 2010, 2020,
  ];

  const matchesDecade = (movie) =>
    selectedDecades.length === 0 ||
    selectedDecades.includes(
      Math.floor(Number(movie.year) / 10) * 10
    );

  const movieCount = (level) =>
    movies.filter(
      (movie) =>
        movie.poster &&
        matchesDecade(movie) &&
        (level === "mixed" || movie.difficulty === level)
    ).length;

  const frenchMovieCount = frenchMovies.filter(
    (movie) => movie.poster && matchesDecade(movie)
  ).length;

  const koreanMovieCount = koreanMovies.filter(
    (movie) => movie.poster && matchesDecade(movie)
  ).length;

  const mixedMovieCount = getMixedMovieCount(mixedCategories, selectedDecades);
  const mixIsInvalid = movieCategory === "mixed" &&
    (mixedCategories.length < 2 || mixedMovieCount < rounds);
  const mixedOptions = [
    { id: "international", label: t("GLOBAL", "글로벌"), count: movieCount("mixed") },
    { id: "french", label: t("FRENCH", "프랑스"), count: frenchMovieCount },
    { id: "korean", label: t("KOREAN", "한국"), count: koreanMovieCount },
  ];

  const toggleMixedCategory = (category) => {
    setMixedCategories(previous =>
      previous.includes(category)
        ? previous.filter(item => item !== category)
        : [...previous, category]
    );
  };

  const toggleDecade = (decade) => {
    setSelectedDecades((previous) =>
      previous.includes(decade)
        ? previous.filter((item) => item !== decade)
        : [...previous, decade].sort((a, b) => a - b)
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if ((!isHost && roomCode.length !== 4) || (isHost && mixIsInvalid)) return;

    onSubmit({
      rounds,
      roomCode,
      movieCategory,
      mixedCategories,
      selectedDecades,
      difficulty: movieCategory === "international"
        ? difficulty
        : "mixed",
      openingTime,
      discussionTime,
    });
  };

  return (
    <main className="profile-page">
      <div className="profile-container">
        <GameSymbols />

        <h1>
          {isHost ? t("GAME SETTINGS", "게임 설정") : t("JOIN GAME", "게임 참가")}
        </h1>

        <div className="setup-player">
          <span>{profile.avatar}</span>
          <strong>{profile.nickname}</strong>
        </div>

        <form onSubmit={handleSubmit}>
          {isHost ? (
            <>
              <label className="profile-label">
                {t("MOVIE CATEGORY", "영화 카테고리")}
              </label>

              <div className="difficulty-options">
                <button
                  type="button"
                  className={`difficulty-option normal ${movieCategory === "international" ? "selected" : ""
                    }`}
                  onClick={() => setMovieCategory("international")}
                >
                  <strong>{t("INTERNATIONAL", "글로벌")}</strong>
                  <span>{movieCount("mixed")}{t(" Movies", "편")}</span>
                </button>

                <button
                  type="button"
                  className={`difficulty-option mixed ${movieCategory === "french" ? "selected" : ""
                    }`}
                  onClick={() => setMovieCategory("french")}
                >
                  <strong>{t("FRENCH", "프랑스")}</strong>
                  <span>{frenchMovieCount}{t(" Movies", "편")}</span>
                </button>
                <button
                  type="button"
                  className={`difficulty-option hard ${movieCategory === "korean" ? "selected" : ""
                    }`}
                  onClick={() => setMovieCategory("korean")}
                >
                  <strong>{t("KOREAN CINEMA", "한국 영화")}</strong>
                  <span>{koreanMovieCount}{t(" Movies", "편")}</span>
                </button>

                <button
                  type="button"
                  className={`difficulty-option easy ${movieCategory === "mixed" ? "selected" : ""
                    }`}
                  onClick={() => setMovieCategory("mixed")}
                >
                  <strong>{t("MIXED CINEMA", "혼합")}</strong>
                  <span>{mixedMovieCount}{t(" Movies", "편")}</span>
                </button>
              </div>
              {movieCategory === "mixed" && (
                <>
                  <label className="profile-label">
                    {t("SELECT 2 OR 3 CATEGORIES", "혼합할 카테고리 2~3개 선택")}
                  </label>
                  <div className="decade-options">
                    {mixedOptions.map(option => (
                      <button
                        key={option.id}
                        type="button"
                        className={`decade-option ${mixedCategories.includes(option.id) ? "selected" : ""}`}
                        aria-pressed={mixedCategories.includes(option.id)}
                        onClick={() => toggleMixedCategory(option.id)}
                      >
                        {option.label}
                        <span style={{ display: "block", fontSize: "0.8em", fontWeight: "normal" }}>
                          {option.count}{t(" Movies", "편")}
                        </span>
                      </button>
                    ))}
                  </div>
                  {mixIsInvalid && (
                    <p className="phase-error" role="status">
                      {mixedCategories.length < 2
                        ? t("Select at least 2 categories.", "카테고리를 2개 이상 선택하세요.")
                        : t("Not enough movies for the selected categories and years.", "선택한 카테고리와 연대에 해당하는 영화가 부족합니다.")}
                    </p>
                  )}
                </>
              )}
              <label className="profile-label">
                {t("RELEASE DECADES", "영화 개봉 연대")}
              </label>

              <div className="decade-options">
                <button
                  type="button"
                  className={`decade-option all-decades ${selectedDecades.length === 0 ? "selected" : ""
                    }`}
                  onClick={() => setSelectedDecades([])}
                >
                  {t("ALL YEARS", "모든 연도")}
                </button>

                {decades.map((decade) => (
                  <button
                    key={decade}
                    type="button"
                    className={`decade-option ${selectedDecades.includes(decade) ? "selected" : ""
                      }`}
                    onClick={() => toggleDecade(decade)}
                  >
                    {decade}{t("s", "년대")}
                  </button>
                ))}
              </div>
              <label className="profile-label">
                {t("NUMBER OF ROUNDS", "라운드 수")}
              </label>

              <div className="round-options">
                {[5, 6, 7, 8, 9, 10].map((number) => (
                  <button
                    key={number}
                    type="button"
                    className={
                      rounds === number
                        ? "round-option selected"
                        : "round-option"
                    }
                    onClick={() => setRounds(number)}
                  >
                    {number}
                  </button>
                ))}
              </div>
              {movieCategory === "international" && (
                <>
                  <label className="profile-label">
                    {t("MOVIE DIFFICULTY", "영화 난이도")}
                  </label>

                  <div className="difficulty-options">
                    {difficulties.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`difficulty-option ${item.id} ${difficulty === item.id ? "selected" : ""
                          }`}
                        onClick={() => setDifficulty(item.id)}
                      >
                        <strong>{t(item.label, {
                          easy: "쉬움",
                          normal: "보통",
                          hard: "어려움",
                          mixed: "혼합",
                        }[item.id])}</strong>
                        <span>{movieCount(item.id)}{t(" Movies", "편")}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              <label className="profile-label">
                {t("OPENING STATEMENT TIME", "한줄평 시간")}
              </label>

              <select
                className="timing-select"
                value={openingTime}
                onChange={(e) =>
                  setOpeningTime(Number(e.target.value))
                }
              >
                {[5, 10, 15, 20, 25, 30, 40, 50, 60].map(
                  (time) => (
                    <option key={time} value={time}>
                      {time}{t(" seconds", "초")}
                    </option>
                  )
                )}
              </select>

              <label className="profile-label">
                {t("FREE DISCUSSION TIME", "자유 토론 시간")}
              </label>

              <select
                className="timing-select"
                value={discussionTime}
                onChange={(e) =>
                  setDiscussionTime(Number(e.target.value))
                }
              >
                {Array.from(
                  { length: 28 },
                  (_, i) => 30 + i * 10
                ).map((time) => (
                  <option key={time} value={time}>
                    {Math.floor(time / 60)}{t("m", "분")}{" "} {time % 60}{t("s", "초")}
                  </option>
                ))}
              </select>
              <div className="setup-info">
                <span>{t("Starting Coins", "시작 코인")}</span>
                <strong>20 🪙</strong>
              </div>

              <div className="setup-info">
                <span>{t("Total Rounds", "총 라운드")}</span>
                <strong>{rounds}</strong>
              </div>
            </>
          ) : (
            <>
              <label className="profile-label">
                {t("ENTER ROOM CODE", "방 코드 입력")}
              </label>

              <input
                className="room-code-input"
                type="text"
                inputMode="numeric"
                placeholder="0000"
                maxLength={4}
                value={roomCode}
                onChange={(event) =>
                  setRoomCode(
                    event.target.value.replace(/\D/g, "")
                  )
                }
                required
              />
            </>
          )}

          <button
            className="profile-continue"
            type="submit"
            disabled={
              isLoading ||
              (!isHost && roomCode.length !== 4) ||
              (isHost && mixIsInvalid)
            }
          >
            {isLoading
              ? t("CONNECTING...", "연결 중...")
              : isHost
                ? t("CREATE ROOM", "방 만들기")
                : t("JOIN ROOM", "방 참가하기")}
          </button>
        </form>

        <button
          className="profile-back"
          onClick={onBack}
          disabled={isLoading}
        >
          {t("BACK", "뒤로 가기")}
        </button>
      </div>
    </main>
  );
}

export default GameSetup;