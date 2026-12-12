import { useState, useEffect } from "react";
import { setMusicVolume } from "./musicService";
import { setSoundVolume } from "./soundService";

function SoundSettings({ soundEnabled, onToggle }) {
  const [isOpen, setIsOpen] = useState(false);

  const [musicVolume, setBgmVolume] = useState(() =>
    Number(localStorage.getItem("movieMusicVolume") ?? 0.3)
  );

  const [effectVolume, setEffectVolume] = useState(() =>
    Number(localStorage.getItem("movieEffectVolume") ?? 0.5)
  );

  useEffect(() => {
    setMusicVolume(musicVolume);

    localStorage.setItem(
      "movieMusicVolume",
      String(musicVolume)
    );
  }, [musicVolume]);

  useEffect(() => {
    setSoundVolume(effectVolume);

    localStorage.setItem(
      "movieEffectVolume",
      String(effectVolume)
    );
  }, [effectVolume]);

  return (
    <div className="sound-settings">

      <button
        className="sound-settings-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Sound settings"
      >
        {soundEnabled ? "🔊" : "🔇"}
      </button>

      {isOpen && (
        <div className="sound-settings-panel">

          <h3>SOUND SETTINGS</h3>

          <button
            className="sound-power-button"
            onClick={onToggle}
          >
            {soundEnabled ? "SOUND ON" : "SOUND OFF"}
          </button>

          <label>
            BGM
            <span>
              {Math.round(musicVolume * 100)}%
            </span>
          </label>

          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={musicVolume}
            onChange={(e) =>
              setBgmVolume(Number(e.target.value))
            }
          />

          <label>
            SOUND EFFECTS
            <span>
              {Math.round(effectVolume * 100)}%
            </span>
          </label>

          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={effectVolume}
            onChange={(e) =>
              setEffectVolume(Number(e.target.value))
            }
          />

          <button
            className="sound-settings-close"
            onClick={() => setIsOpen(false)}
          >
            CLOSE
          </button>

        </div>
      )}

    </div>
  );
}

export default SoundSettings;