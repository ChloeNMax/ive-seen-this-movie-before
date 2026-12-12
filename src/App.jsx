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
import SoundTest from "./SoundTest";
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

function App() {
  const [showRules, setShowRules] = useState(false);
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
    if (!soundEnabled) {
      stopMusic();
      return;
    }

    if (screen === "menu") {
      playMusic("menu");
    } else {
      stopMusic();
    }
  }, [screen, soundEnabled]);

  // Global button click sound
  useEffect(() => {
    if (!soundEnabled || screen === "display") return;

    const handleButtonClick = (event) => {
      const button = event.target.closest("button");

      if (!button || button.disabled) return;

      if (button.closest(".sound-test")) return;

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
          settings.discussionTime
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
      alert(error.message);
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
            CONNECTING...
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
        I'VE SEEN THIS
        <span className="movie-title">MOVIE</span>
        BEFORE!!
      </h1>

      <p className="tagline">WATCH. LIE. SURVIVE.</p>

      <div className="menu-buttons">
        <button
          className="create-button"
          onClick={() => openProfile("create")}
        >
          CREATE GAME
        </button>

        <button
          className="join-button"
          onClick={() => openProfile("join")}
        >
          JOIN GAME
        </button>
        <button
          className="main-display-button"
          onClick={() => setScreen("display")}
        >
          MAIN DISPLAY
        </button>
        <button
          className="rules-button"
          onClick={() => setShowRules(!showRules)}
        >
          {showRules ? "CLOSE RULES" : "HOW TO PLAY"}
        </button>
        <SoundTest />
        <footer className="tmdb-credits">
          <span className="credits-label">CREDITS</span>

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
            This product uses the TMDB API but is not
            endorsed or certified by TMDB.
          </p>
        </footer>
      </div>

      {showRules && (
        <section className="rules-panel">
          <h2>HOW TO PLAY</h2>
          <ol>
            <li>Every player starts with 20 coins.</li>
            <li>A movie is revealed each round.</li>
            <li>Pretend you have seen the movie.</li>
            <li>Give coins to suspicious players.</li>
            <li>The truth is revealed after each round.</li>
            <li>The player with the most coins loses!</li>
          </ol>
        </section>
      )}

      <footer>
        A multiplayer movie bluffing party game
      </footer>
    </main>
  );
}

export default App;