import { useEffect, useRef, useState } from "react";
import { playMusic, stopMusic } from "./musicService";
import { playSound } from "./soundService";
import { subscribeToServerTime } from "./roomService";

export default function useHostAudio(
  room,
  session,
  soundEnabled
) {
  const [offset, setOffset] = useState(0);

  const previousState = useRef(null);
  const lastCountdown = useRef(null);

  const game = room?.game;

  const isHost =
    room?.hostId === session?.playerId;

  const hasMainDisplay = Object.values(
    room?.displays || {}
  ).some((connections) =>
    Object.values(connections || {}).some(
      (connected) => connected === true
    )
  );

  const enabled = Boolean(
    room &&
    isHost &&
    soundEnabled &&
    !hasMainDisplay
  );

  // Server time synchronization

  useEffect(() => {
    return subscribeToServerTime(setOffset);
  }, []);

  // Select background music

  const bgmTrack =
    room?.status === "lobby"
      ? "lobby"
      : game?.phase === "freeDiscussion"
        ? (
          game.secretMusic
            ? "sandstorm"
            : "discussion"
        )
        : game?.phase === "finalResults"
          ? "results"
          : null;

  // Background music control

  useEffect(() => {
    if (enabled && bgmTrack) {
      playMusic(bgmTrack);
    } else {
      stopMusic();
    }

    return () => stopMusic();
  }, [enabled, bgmTrack]);

  // Game event sound effects

  useEffect(() => {
    if (!room) {
      previousState.current = null;
      return;
    }

    const current = {
      phase: game?.phase,
      round: game?.currentRound,
      speakerIndex: game?.speakerIndex,

      playerIds: Object.keys(room.players || {}),

      transferIds: Object.keys(
        room.coinTransfers?.[game?.currentRound] || {}
      ),
    };

    const previous = previousState.current;

    previousState.current = current;

    if (!enabled || !previous) return;

    const phaseChanged =
      previous.phase !== current.phase ||
      previous.round !== current.round;

    // Player joined

    if (
      room.status === "lobby" &&
      current.playerIds.some(
        (id) => !previous.playerIds.includes(id)
      )
    ) {
      playSound("join");
    }

    // Movie reveal

    if (
      phaseChanged &&
      current.phase === "movieReveal"
    ) {
      playSound("movieReveal");
    }

    // Speaker changed

    if (
      current.phase === "openingStatement" &&
      (
        phaseChanged ||
        previous.speakerIndex !== current.speakerIndex
      )
    ) {
      playSound("speaker");
    }

    // Coin transfer

    if (
      previous.round === current.round &&
      current.transferIds.some(
        (id) => !previous.transferIds.includes(id)
      )
    ) {
      playSound("coin");
    }

    // Truth reveal

    if (
      phaseChanged &&
      current.phase === "truthReveal"
    ) {
      playSound("truthReveal");
    }

    // Final results

    if (
      phaseChanged &&
      current.phase === "finalResults"
    ) {
      playSound("gameOver");
    }
  }, [room, game, enabled]);

  // Countdown sound effects

  useEffect(() => {
    const isTimedPhase =
      game?.phase === "openingStatement" ||
      game?.phase === "freeDiscussion";

    if (
      !enabled ||
      !isTimedPhase ||
      !game?.phaseEndsAt
    ) {
      lastCountdown.current = null;
      return;
    }

    const checkCountdown = () => {
      const seconds = Math.max(
        0,
        Math.ceil(
          (game.phaseEndsAt - (Date.now() + offset))
          / 1000
        )
      );

      const key = [
        game.currentRound,
        game.phase,
        game.speakerIndex,
        game.phaseEndsAt,
        seconds,
      ].join("-");

      if (lastCountdown.current === key) return;

      lastCountdown.current = key;

      if (seconds > 0 && seconds <= 5) {
        playSound("countdown");
      }

      if (seconds === 0) {
        playSound("timeUp");
      }
    };

    checkCountdown();

    const interval = setInterval(
      checkCountdown,
      100
    );

    return () => clearInterval(interval);

  }, [
    enabled,
    game?.phase,
    game?.phaseEndsAt,
    game?.currentRound,
    game?.speakerIndex,
    offset,
  ]);
}