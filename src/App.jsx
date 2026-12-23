import { localizeError } from "./uiErrors";
import { useEffect, useState } from "react";
import "./App.css";
import Profile from "./profile";
import GameSetup from "./GameSetup";
import {
  createRoom,
  joinRoom,
  restoreRoomSession,
} from "./roomService";
import Lobby from "./Lobby";
import GameSymbols from "./GameSymbols";
import DisplaySetup from "./DisplaySetup";
import {
  playMusic,
  stopMusic,
  setMusicMuted,
} from "./musicService";

import {
  initAudio,
  playSound,
  setSoundMuted,
} from "./soundService";
import SoundSettings from "./SoundSettings";
import { useLanguage } from "./LanguageContext";

function App() {
  const { language, setLanguage, t } = useLanguage();
  const [screen, setScreen] = useState("menu");
  const [mode, setMode] = useState("create");
  const [profile, setProfile] = useState(null);
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      try {
        const savedDisplay = localStorage.getItem(
          "movieDisplayRoom"
        );

        if (savedDisplay) {
          setScreen("display");
          return;
        }
        const saved = localStorage.getItem("movieGameSession");

        if (!saved) return;

        const restored = await restoreRoomSession(
          JSON.parse(saved)
        );

        if (cancelled) return;

        if (restored) {
          setSession(restored);
          setScreen("lobby");
        } else {
          localStorage.removeItem("movieGameSession");
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (!cancelled) {
          setIsRestoring(false);
        }
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);
  // BGM control
  useEffect(() => {
    if (screen === "lobby" || screen === "display") {
      return;
    }

    if (soundEnabled && screen === "menu") {
      playMusic("menu");
    } else {
      stopMusic();
    }

    return () => stopMusic();
  }, [screen, soundEnabled]);

  // Global button click sound
  useEffect(() => {
    if (!soundEnabled || screen === "display") return;

    const handleButtonClick = (event) => {
      const button = event.target.closest("button");

      if (!button || button.disabled) return;

      if (button.closest(".sound-settings")) return;

      playSound("click");
    };

    document.addEventListener(
      "click",
      handleButtonClick,
      true
    );

    return () => {
      document.removeEventListener(
        "click",
        handleButtonClick,
        true
      );
    };
  }, [soundEnabled, screen]);

  const openProfile = (selectedMode) => {
    setMode(selectedMode);
    setScreen("profile");
  };

  const handleProfile = (playerProfile) => {
    setProfile(playerProfile);
    setScreen("setup");
  };

  const handleGameSetup = async (settings) => {
    if (isLoading) return;

    try {
      setIsLoading(true);

      let result;

      if (mode === "create") {
        result = await createRoom(
          profile,
          settings.rounds,
          settings.difficulty,
          settings.openingTime,
          settings.discussionTime,
          settings.movieCategory,
          settings.selectedDecades,
          settings.mixedCategories
        );
      } else {
        result = await joinRoom(
          profile,
          settings.roomCode
        );
      }
      localStorage.setItem(
        "movieGameSession",
        JSON.stringify(result)
      );
      setSession(result);
      setScreen("lobby");

    } catch (error) {
      alert(localizeError(error.message, t));
    } finally {
      setIsLoading(false);
    }
  };
  const handleReturnHome = () => {
    localStorage.removeItem("movieGameSession");
    localStorage.removeItem("movieDisplayRoom");

    setSession(null);
    setProfile(null);
    setMode(null);
    setScreen("menu");
  };
  const toggleSound = async () => {
    if (soundEnabled) {
      setSoundEnabled(false);

      setSoundMuted(true);
      setMusicMuted(true);

      stopMusic();
    } else {
      setSoundMuted(false);
      setMusicMuted(false);

      await initAudio();

      setSoundEnabled(true);

      playSound("click");

      if (screen === "menu") {
        playMusic("menu");
      }
    }
  };
  if (isRestoring) {
    return (
      <main className="profile-page">
        <div className="game-container">
          <GameSymbols />
          <p className="secret-message">
            {t("CONNECTING...", "연결 중...")}
          </p>
        </div>
      </main>
    );
  }
  if (screen === "setup") {
    return (
      <GameSetup
        mode={mode}
        profile={profile}
        onBack={() => setScreen("profile")}
        onSubmit={handleGameSetup}
        isLoading={isLoading}
      />
    );
  }
  if (screen === "display") {
    return (
      <DisplaySetup
        onReturnHome={handleReturnHome}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
      />
    );
  }

  if (screen === "lobby" && session) {
    return (
      <>
        <SoundSettings
          soundEnabled={soundEnabled}
          onToggle={toggleSound}
        />

        <Lobby
          session={session}
          onReturnHome={handleReturnHome}
          soundEnabled={soundEnabled}
        />
      </>
    );
  }

  if (screen === "profile") {
    return (
      <Profile
        mode={mode}
        onBack={() => setScreen("menu")}
        onContinue={handleProfile}
      />
    );
  }

  return (
    <main className="home compact-menu">

      <SoundSettings
        soundEnabled={soundEnabled}
        onToggle={toggleSound}
      />

      <GameSymbols />

      <h1 className="game-title">
        {t("I'VE SEEN THIS", "난 이")}
        <span className="movie-title">
          {t("MOVIE", "영화를")}
        </span>
        {t("BEFORE!!", "봤어요!!")}
      </h1>

      <p className="tagline">{t("WATCH. LIE. SURVIVE.", "보고, 속이고, 살아남아라.")}</p>

      <div className="menu-buttons">
        <button
          className="create-button"
          onClick={() => openProfile("create")}
        >
          {t("CREATE GAME", "방 만들기")}
        </button>

        <button
          className="join-button"
          onClick={() => openProfile("join")}
        >
          {t("JOIN GAME", "게임 참가")}
        </button>
        <button
          className="main-display-button"
          onClick={() => setScreen("display")}
        >
          {t("MAIN DISPLAY", "공용 화면")}
        </button>
        <footer className="tmdb-credits">
          <span className="credits-label">{t("CREDITS", "출처")}</span>

          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              src={`${import.meta.env.BASE_URL}tmdb-logo.svg`}
              alt="The Movie Database"
            />
          </a>

          <p>
            {t("This product uses the TMDB API but is not endorsed or certified by TMDB.", "이 제품은 TMDB API를 사용하지만 TMDB의 보증이나 인증을 받지 않았습니다.")}
          </p>
        </footer>
      </div>

      <footer>
        {t("A multiplayer movie bluffing party game", "거짓말쟁이를 찾아라!")}
      </footer>
      <div className="menu-qr-code">
        <img
          src={`${import.meta.env.BASE_URL}qr-code.webp`}
          alt={t("Scan to join the game", "QR 코드를 스캔하여 게임에 참가하세요")}
        />
        <span>{t("SCAN TO PLAY", "스캔하여 참가하기")}</span>
      </div>
      <div className="language-selector">
        <button
          className={language === "en" ? "active" : ""}
          onClick={() => setLanguage("en")}
          aria-pressed={language === "en"}
        >
          EN
        </button>

        <button
          className={language === "ko" ? "active" : ""}
          onClick={() => setLanguage("ko")}
          aria-pressed={language === "ko"}
        >
          KO
        </button>
      </div>
    </main>

  );
}

export default App;