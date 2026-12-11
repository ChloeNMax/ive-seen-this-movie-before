import { useState } from "react";
import GameSymbols from "./GameSymbols";

const avatars = [
  "🦊", "🐻", "🐱", "🐸",
  "🐼", "🐶", "🐧", "🐵",
  "👽", "🤖", "👻", "🍿",
];

function Profile({ mode, onBack, onContinue }) {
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

        <h1>SELECT YOUR PLAYER</h1>

        <p className="profile-subtitle">
          Choose your identity.
        </p>

        <div className="avatar-preview">
          {avatar}
        </div>

        <h2 className="nickname-preview">
          {nickname || "YOUR NAME"}
        </h2>

        <form onSubmit={handleSubmit}>

          <label className="profile-label">
            NICKNAME
          </label>

          <input
            className="nickname-input"
            type="text"
            placeholder="Enter your nickname"
            value={nickname}
            maxLength={16}
            onChange={(event) =>
              setNickname(event.target.value)
            }
            required
          />

          <label className="profile-label">
            CHOOSE YOUR AVATAR
          </label>

          <div className="avatar-grid">
            {avatars.map((item) => (
              <button
                key={item}
                type="button"
                aria-label={`Select avatar ${item}`}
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
              ? "CREATE GAME"
              : "CONTINUE"}
          </button>

        </form>

        <button
          className="profile-back"
          onClick={onBack}
        >
          BACK TO MAIN MENU
        </button>

      </div>
    </main>
  );
}

export default Profile;