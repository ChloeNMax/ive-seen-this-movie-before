import { useState } from "react";
import GameSymbols from "./GameSymbols";
import { useLanguage } from "./LanguageContext";


const avatars = [
  "🦊", "🐻", "🐱", "🐸",
  "🐼", "🐶", "🐧", "🐵",
  "👽", "🤖", "👻", "🍿",
];

function Profile({ mode, onBack, onContinue }) {
  const { t } = useLanguage();
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState(avatars[0]);

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!nickname.trim()) return;

    onContinue({
      nickname: nickname.trim(),
      avatar,
    });
  };

  return (
    <main className="profile-page">
      <div className="profile-container">

        <GameSymbols />

        <h1>{t("SELECT YOUR PLAYER", "플레이어 선택")}</h1>

        <p className="profile-subtitle">
          {t("Choose your identity.", "나만의 프로필을 설정하세요.")}
        </p>

        <div className="avatar-preview">
          {avatar}
        </div>

        <h2 className="nickname-preview">
          {nickname || t("YOUR NAME", "플레이어 이름")}
        </h2>

        <form onSubmit={handleSubmit}>

          <label className="profile-label">
            {t("NICKNAME", "닉네임")}
          </label>

          <input
            className="nickname-input"
            type="text"
            placeholder={t("Enter your nickname", "닉네임을 입력하세요")}
            value={nickname}
            maxLength={16}
            onChange={(event) =>
              setNickname(event.target.value)
            }
            required
          />

          <label className="profile-label">
            {t("CHOOSE YOUR AVATAR", "아바타 선택")}
          </label>

          <div className="avatar-grid">
            {avatars.map((item) => (
              <button
                key={item}
                type="button"
                aria-label={t(`Select avatar ${item}`, `아바타 ${item} 선택`)}
                aria-pressed={avatar === item}
                className={
                  avatar === item
                    ? "avatar-option selected"
                    : "avatar-option"
                }
                onClick={() => setAvatar(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <button
            className="profile-continue"
            type="submit"
            disabled={!nickname.trim()}
          >
            {mode === "create"
              ? t("CREATE GAME", "방 만들기")
              : t("CONTINUE", "계속하기")}
          </button>

        </form>

        <button
          className="profile-back"
          onClick={onBack}
        >
          {t("BACK TO MAIN MENU", "메인 메뉴로 돌아가기")}
        </button>

      </div>
    </main>
  );
}

export default Profile;