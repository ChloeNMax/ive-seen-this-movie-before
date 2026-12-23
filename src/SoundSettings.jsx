import { useLanguage } from "./LanguageContext";
import { useState, useEffect } from "react";
import { setMusicVolume } from "./musicService";
import { setSoundVolume } from "./soundService";

function SoundSettings({ soundEnabled, onToggle }) {
  const { t } = useLanguage();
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
        aria-label={t("Sound settings", "사운드 설정")}
      >
        {soundEnabled ? "🔊" : "🔇"}
      </button>

      {isOpen && (
        <div className="sound-settings-panel">

          <h3>{t("SOUND SETTINGS", "사운드 설정")}</h3>

          <button
            className="sound-power-button"
            onClick={onToggle}
          >
            {soundEnabled ? t("SOUND ON", "소리 켜짐") : t("SOUND OFF", "소리 꺼짐")}
          </button>

          <label>
            {t("BGM", "배경 음악")}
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
            {t("SOUND EFFECTS", "효과음")}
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
            {t("CLOSE", "닫기")}
          </button>

        </div>
      )}

    </div>
  );
}

export default SoundSettings;