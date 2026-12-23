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
        alert("The host has closed the room.");
      }

      onReturnHome();
    }
  }, [error, isLeaving, onReturnHome]);

  const handleStartGame = async () => {
    if (isStarting) return;

    try {
      setIsStarting(true);

      await startGame(session.roomCode);
    } catch (error) {
      alert(error.message);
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
      alert(error.message);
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
      alert(error.message);
    } finally {
      setIsChangingPage(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (isLeaving) return;

    const isHost = room.hostId === session.playerId;

    const confirmed = window.confirm(
      isHost
        ? "Close the room for everyone?"
        : "Are you sure you want to leave?"
    );

    if (!confirmed) return;

    try {
      setIsLeaving(true);

      await leaveRoom(session.roomCode);

      onReturnHome();
    } catch (error) {
      alert(error.message);
    } finally {
      setIsLeaving(false);
    }
  };

  if (error) {
    return (
      <main className="profile-page">
        <p>{error}</p>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="profile-page">
        <h2>CONNECTING...</h2>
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
          {isHost ? "CLOSE ROOM" : "LEAVE ROOM"}
        </button>

      </main>
    );
  }

  return (
    <main className="profile-page">
      <div className="lobby-container">

        <GameSymbols />

        <h1>WAITING FOR PLAYERS</h1>

        <p className="lobby-label">ROOM CODE</p>

        <div className="lobby-code">
          {session.roomCode}
        </div>

        <div className="lobby-info">
          <span>🎬 {room.rounds} Rounds</span>
          <span>👥 {players.length} Players</span>
          <span className={`lobby-difficulty ${room.difficulty || "mixed"}`}>
            {room.movieCategory === "french"
              ? "FRENCH CINEMA"
              : room.movieCategory === "mixed"
                ? "MIXED CINEMA"
                : (room.difficulty || "mixed").toUpperCase()
            }
          </span>
          <span>
            📅 {room.selectedDecades
              ? Object.values(room.selectedDecades)
                .map((decade) => `${decade}s`)
                .join(", ")
              : "ALL YEARS"}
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
                  PLAYER {String(index + 1).padStart(3, "0")}
                </span>

                <strong>{player.nickname}</strong>

                {uid === room.hostId && (
                  <span className="host-tag">
                    HOST
                  </span>
                )}

                {uid === session.playerId && (
                  <span className="you-tag">
                    YOU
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
          Waiting for more players...
        </p>

        {isHost ? (
          <button
            className="start-game-button"
            disabled={isStarting || isLeaving || players.length < 2}
            onClick={() => setShowTutorialChoice(true)}
          >
            {isStarting ? "STARTING..." : "START GAME"}
          </button>
        ) : (
          <p className="waiting-host">
            Waiting for the host to start the game...
          </p>
        )}
        {isHost && showTutorialChoice && (
          <div className="tutorial-choice">

            <h2>VIEW TUTORIAL?</h2>

            <p>
              Learn how to play before starting the game.
            </p>

            <button
              className="tutorial-yes"
              disabled={isStarting || isLeaving}
              onClick={handleStartTutorial}
            >
              YES, SHOW TUTORIAL
            </button>

            <button
              className="tutorial-no"
              disabled={isStarting || isLeaving}
              onClick={handleStartGame}
            >
              NO, START GAME
            </button>

            <button
              className="tutorial-cancel"
              onClick={() => setShowTutorialChoice(false)}
              disabled={isStarting}
            >
              CANCEL
            </button>

          </div>
        )}
        <button
          className="leave-room-button"
          disabled={isLeaving || isStarting}
          onClick={handleLeaveRoom}
        >
          {isLeaving
            ? "LEAVING..."
            : isHost
              ? "CLOSE ROOM"
              : "LEAVE ROOM"}
        </button>

      </div>
    </main>
  );
}

export default Lobby;