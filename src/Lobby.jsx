import { localizeError } from "./uiErrors";
import { useLanguage } from "./LanguageContext";
import { getRoomMixedCategories } from "./movieService";
import { useEffect, useState } from "react";
import {
  subscribeToRoom,
  startGame,
  leaveRoom,
  startTutorial,
  changeTutorialPage,
} from "./roomService";
import GameSymbols from "./GameSymbols";
import Game from "./Game";
import Tutorial from "./Tutorial";
import useHostAudio from "./useHostAudio";

function Lobby({
  session,
  onReturnHome,
  soundEnabled,
}) {
  const { t } = useLanguage();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [showTutorialChoice, setShowTutorialChoice] =
    useState(false);

  const [isChangingPage, setIsChangingPage] =
    useState(false);
  useHostAudio(room, session, soundEnabled);
  useEffect(() => {
    const unsubscribe = subscribeToRoom(
      session.roomCode,
      (data) => {
        if (!data) {
          setError("Room no longer exists.");
          return;
        }

        setRoom(data);
      },
      (error) => setError(error.message)
    );

    return unsubscribe;
  }, [session.roomCode]);

  useEffect(() => {
    if (error === "Room no longer exists.") {
      if (!isLeaving) {
        alert(t("The host has closed the room.", "방장이 방을 닫았습니다."));
      }

      onReturnHome();
    }
  }, [error, isLeaving, onReturnHome, t]);

  const handleStartGame = async () => {
    if (isStarting) return;

    try {
      setIsStarting(true);

      await startGame(session.roomCode);
    } catch (error) {
      alert(localizeError(error.message, t));
    } finally {
      setIsStarting(false);
    }
  };

  const handleStartTutorial = async () => {
    if (isStarting) return;

    try {
      setIsStarting(true);

      await startTutorial(session.roomCode);

      setShowTutorialChoice(false);
    } catch (error) {
      alert(localizeError(error.message, t));
    } finally {
      setIsStarting(false);
    }
  };

  const handleTutorialPage = async (direction) => {
    if (isChangingPage || !room?.tutorial?.active) {
      return;
    }

    try {
      setIsChangingPage(true);

      await changeTutorialPage(
        session.roomCode,
        room.tutorial.page,
        direction
      );
    } catch (error) {
      alert(localizeError(error.message, t));
    } finally {
      setIsChangingPage(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (isLeaving) return;

    const isHost = room.hostId === session.playerId;

    const confirmed = window.confirm(
      isHost
        ? t("Close the room for everyone?", "모든 참가자의 방을 닫으시겠습니까?")
        : t("Are you sure you want to leave?", "정말 방에서 나가시겠습니까?")
    );

    if (!confirmed) return;

    try {
      setIsLeaving(true);

      await leaveRoom(session.roomCode);

      onReturnHome();
    } catch (error) {
      alert(localizeError(error.message, t));
    } finally {
      setIsLeaving(false);
    }
  };

  if (error) {
    return (
      <main className="profile-page">
        <p>{localizeError(error, t)}</p>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="profile-page">
        <h2>{t("CONNECTING...", "연결 중...")}</h2>
      </main>
    );
  }

  if (room.status === "playing" && room.game) {
    return (
      <Game
        room={room}
        session={session}
        onReturnHome={onReturnHome}
      />
    );
  }

  const players = Object.entries(room.players || {})
    .sort((a, b) =>
      a[1].joinedAt - b[1].joinedAt ||
      a[0].localeCompare(b[0])
    );

  const isHost = room.hostId === session.playerId;
  const hasMainDisplay = Object.values(
    room.displays || {}
  ).some((connections) =>
    Object.values(connections || {}).some(
      (connected) => connected === true
    )
  );

  if (room.tutorial?.active) {
    return (
      <main className="profile-page tutorial-page">

        <Tutorial
          page={room.tutorial.page}
          openingDuration={room.openingDuration}
          discussionDuration={room.discussionDuration}
          isHost={isHost}
          hasMainDisplay={hasMainDisplay}
          onNext={() => handleTutorialPage(1)}
          onBack={() => handleTutorialPage(-1)}
          onFinish={handleStartGame}
        />

        <button
          className="leave-room-button"
          disabled={isLeaving || isStarting}
          onClick={handleLeaveRoom}
        >
          {isHost ? t("CLOSE ROOM", "방 닫기") : t("LEAVE ROOM", "방 나가기")}
        </button>

      </main>
    );
  }

  return (
    <main className="profile-page">
      <div className="lobby-container">

        <GameSymbols />

        <h1>{t("WAITING FOR PLAYERS", "참가자 대기 중")}</h1>

        <p className="lobby-label">{t("ROOM CODE", "방 코드")}</p>

        <div className="lobby-code">
          {session.roomCode}
        </div>

        <div className="lobby-info">
          <span>🎬 {room.rounds}{t(" Rounds", " 라운드")}</span>
          <span>👥 {players.length}{t(" Players", "명")}</span>
          <span className={`lobby-difficulty ${room.difficulty || "mixed"}`}>
            {room.movieCategory === "korean"
              ? t("KOREAN CINEMA", "한국 영화")
              : room.movieCategory === "french"
              ? t("FRENCH CINEMA", "프랑스 영화")
              : room.movieCategory === "mixed"
                ? t("MIXED CINEMA", "혼합 영화") + " · " + getRoomMixedCategories(room.moviePoolIds)
                  .map(category => ({
                    international: t("GLOBAL", "글로벌"),
                    french: t("FRENCH", "프랑스"),
                    korean: t("KOREAN", "한국"),
                  })[category])
                  .join(" + ")
                : t((room.difficulty || "mixed").toUpperCase(), ({ easy: "쉬움", normal: "보통", hard: "어려움", mixed: "혼합" })[room.difficulty || "mixed"] || (room.difficulty || "mixed").toUpperCase())
            }
          </span>
          <span>
            📅 {room.selectedDecades
              ? Object.values(room.selectedDecades)
                .map((decade) => t(`${decade}s`, `${decade}년대`))
                .join(", ")
              : t("ALL YEARS", "모든 연도")}
          </span>
        </div>

        <div className="player-list">
          {players.map(([uid, player], index) => (
            <div className="player-card" key={uid}>

              <div className="player-avatar">
                {player.avatar}
              </div>

              <div className="player-details">
                <span className="player-number">
                  {t("PLAYER", "플레이어")} {String(index + 1).padStart(3, "0")}
                </span>

                <strong>{player.nickname}</strong>

                {uid === room.hostId && (
                  <span className="host-tag">
                    {t("HOST", "방장")}
                  </span>
                )}

                {uid === session.playerId && (
                  <span className="you-tag">
                    {t("YOU", "나")}
                  </span>
                )}
              </div>

              <div className="player-coins">
                {player.coins} 🪙
              </div>

            </div>
          ))}
        </div>

        <p className="waiting-message">
          {t("Waiting for more players...", "다른 참가자를 기다리는 중...")}
        </p>

        {isHost ? (
          <button
            className="start-game-button"
            disabled={isStarting || isLeaving || players.length < 2}
            onClick={() => setShowTutorialChoice(true)}
          >
            {isStarting ? t("STARTING...", "게임 시작 중...") : t("START GAME", "게임 시작")}
          </button>
        ) : (
          <p className="waiting-host">
            {t("Waiting for the host to start the game...", "방장이 게임을 시작하기를 기다리는 중...")}
          </p>
        )}
        {isHost && showTutorialChoice && (
          <div className="tutorial-choice">

            <h2>{t("VIEW TUTORIAL?", "튜토리얼을 보시겠습니까?")}</h2>

            <p>
              {t("Learn how to play before starting the game.", "게임 시작 전에 진행 방법을 확인하세요.")}
            </p>

            <button
              className="tutorial-yes"
              disabled={isStarting || isLeaving}
              onClick={handleStartTutorial}
            >
              {t("YES, SHOW TUTORIAL", "네, 튜토리얼 보기")}
            </button>

            <button
              className="tutorial-no"
              disabled={isStarting || isLeaving}
              onClick={handleStartGame}
            >
              {t("NO, START GAME", "아니요, 바로 시작")}
            </button>

            <button
              className="tutorial-cancel"
              onClick={() => setShowTutorialChoice(false)}
              disabled={isStarting}
            >
              {t("CANCEL", "취소")}
            </button>

          </div>
        )}
        <button
          className="leave-room-button"
          disabled={isLeaving || isStarting}
          onClick={handleLeaveRoom}
        >
          {isLeaving
            ? t("LEAVING...", "나가는 중...")
            : isHost
              ? t("CLOSE ROOM", "방 닫기")
              : t("LEAVE ROOM", "방 나가기")}
        </button>

      </div>
    </main>
  );
}

export default Lobby;