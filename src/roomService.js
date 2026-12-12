import { signInAnonymously } from "firebase/auth";
import {
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  runTransaction,
  serverTimestamp,
  query,
  orderByChild,
  endAt,
} from "firebase/database";
import { auth, db } from "./firebase";
import { selectNextMovie } from "./movieService";


// Anonymous Authentication
async function getCurrentUser() {
  await auth.authStateReady();

  if (auth.currentUser) {
    return auth.currentUser;
  }

  const result = await signInAnonymously(auth);
  return result.user;
}

// Generate a random four-digit room code
function generateRoomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

// Create player data
function createPlayer(profile) {
  return {
    nickname: profile.nickname,
    avatar: profile.avatar,
    coins: 20,
    joinedAt: serverTimestamp(),
  };
}

// Create a new room
export async function createRoom(
  profile,
  rounds,
  difficulty = "mixed",
  openingTime = 15,
  discussionTime = 200
) {
  if (
    !Number.isInteger(openingTime) ||
    openingTime < 5 ||
    openingTime > 60 ||
    !Number.isInteger(discussionTime) ||
    discussionTime < 30 ||
    discussionTime > 300
  ) {
    throw new Error("Invalid timer settings.");
  }
  const user = await getCurrentUser();
  await cleanupExpiredRooms();
  for (let attempt = 0; attempt < 20; attempt++) {
    const roomCode = generateRoomCode();
    const roomRef = ref(db, `rooms/${roomCode}`);

    const snapshot = await get(roomRef);

    if (snapshot.exists()) {
      continue;
    }

    try {
      await set(roomRef, {
        hostId: user.uid,
        rounds: Number(rounds),
        difficulty: difficulty,
        openingDuration: openingTime * 1000,
        discussionDuration: discussionTime * 1000,
        status: "lobby",
        createdAt: serverTimestamp(),

        players: {
          [user.uid]: createPlayer(profile),
        },
      });

      return {
        roomCode,
        playerId: user.uid,
      };
    } catch (error) {
      // Retry if another host created the same room
      const latest = await get(roomRef);

      if (latest.exists()) {
        continue;
      }

      throw error;
    }
  }

  throw new Error("Unable to generate a room code.");
}

// Join an existing room
export async function joinRoom(profile, roomCode) {
  const user = await getCurrentUser();

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);

  if (!snapshot.exists()) {
    throw new Error("Room not found.");
  }

  const room = snapshot.val();

  if (room.status !== "lobby") {
    throw new Error("This game has already started.");
  }

  if (!room.players?.[user.uid]) {
    const playerRef = ref(
      db,
      `rooms/${roomCode}/players/${user.uid}`
    );

    await set(playerRef, createPlayer(profile));
  }

  return {
    roomCode,
    playerId: user.uid,
  };
}

// Listen for real-time room updates
export function subscribeToRoom(
  roomCode,
  callback,
  onError
) {
  const roomRef = ref(db, `rooms/${roomCode}`);

  return onValue(
    roomRef,
    (snapshot) => {
      callback(snapshot.val());
    },
    onError
  );
}

// Start the game
export async function startGame(roomCode) {
  const user = await getCurrentUser();

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);

  if (!snapshot.exists()) {
    throw new Error("Room not found.");
  }

  const room = snapshot.val();

  if (room.hostId !== user.uid) {
    throw new Error("Only the host can start the game.");
  }

  if (room.status !== "lobby") {
    throw new Error("Game has already started.");
  }

  if (Object.keys(room.players || {}).length < 2) {
    throw new Error("At least 2 players are required.");
  }

  const firstMovie = selectNextMovie(
    room.rounds,
    room.difficulty || "mixed",
    []
  );

  await update(roomRef, {
    status: "playing",

    game: {
      currentRound: 1,
      currentMovieId: firstMovie.id,
      phase: "movieReveal",
      usedMovieIds: [firstMovie.id],
    },
  });
}

// Submit a private movie answer
export async function submitWatchAnswer(
  roomCode,
  round,
  watched
) {
  const user = await getCurrentUser();

  if (typeof watched !== "boolean") {
    throw new Error("Invalid answer.");
  }

  const answerRef = ref(
    db,
    `privateAnswers/${roomCode}/${round}/${user.uid}`
  );

  const existingAnswer = await get(answerRef);

  if (existingAnswer.exists()) {
    return;
  }

  const updates = {};

  updates[
    `privateAnswers/${roomCode}/${round}/${user.uid}`
  ] = watched;

  updates[
    `rooms/${roomCode}/game/readyPlayers/${user.uid}`
  ] = true;

  await update(ref(db), updates);
}

// GAME PHASE SETTINGS

const OPENING_DURATION = 15000;
const DISCUSSION_DURATION = 120000;

// Host timer settings
export async function updateGameTiming(
  roomCode,
  type,
  seconds,
  serverTimeOffset = 0
) {
  const user = await getCurrentUser();
  const roomRef = ref(db, `rooms/${roomCode}`);

  const snapshot = await get(roomRef);
  const room = snapshot.val();

  if (!room || room.hostId !== user.uid) {
    throw new Error("Only the host can change timers.");
  }

  const isOpening = type === "opening";

  if (!isOpening && type !== "discussion") {
    throw new Error("Invalid timer type.");
  }

  const min = isOpening ? 5 : 30;
  const max = isOpening ? 60 : 300;

  if (
    !Number.isInteger(seconds) ||
    seconds < min ||
    seconds > max
  ) {
    throw new Error("Invalid duration.");
  }

  const duration = seconds * 1000;

  const targetPhase = isOpening
    ? "openingStatement"
    : "freeDiscussion";

  const settingKey = isOpening
    ? "openingDuration"
    : "discussionDuration";

  const gameRef = ref(db, `rooms/${roomCode}/game`);

  await runTransaction(gameRef, (game) => {
    if (!game || game.phase === "finalResults") return;

    const nextGame = {
      ...game,
      [settingKey]: duration,
    };

    const now = Date.now() + serverTimeOffset;

    // Update the active timer without restarting it
    if (
      game.phase === targetPhase &&
      game.phaseStartedAt &&
      now < game.phaseEndsAt
    ) {
      nextGame.phaseEndsAt = Math.max(
        now,
        game.phaseStartedAt + duration
      );
    }

    return nextGame;
  });
}

// Subscribe to Firebase server time offset
export function subscribeToServerTime(callback) {
  return onValue(
    ref(db, ".info/serverTimeOffset"),
    (snapshot) => {
      callback(snapshot.val() || 0);
    }
  );
}

// Randomize speaking order
function shufflePlayers(players) {
  const result = [...players];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [
      result[j],
      result[i],
    ];
  }

  return result;
}

// Start opening statements
export async function startOpeningStatement(
  roomCode,
  serverTimeOffset = 0
) {
  const user = await getCurrentUser();

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);

  if (!snapshot.exists()) return;

  const room = snapshot.val();

  if (room.hostId !== user.uid) return;

  const playerIds = Object.entries(room.players || {})
    .filter(([, player]) => player.left !== true)
    .map(([uid]) => uid);
  const speakingOrder = shufflePlayers(playerIds);

  const gameRef = ref(db, `rooms/${roomCode}/game`);

  await runTransaction(gameRef, (game) => {
    if (!game) return;

    if (game.phase !== "movieReveal") return;

    if (
      !playerIds.length ||
      !playerIds.every(
        (uid) => game.readyPlayers?.[uid] === true
      )
    ) {
      return;
    }

    const now = Date.now() + serverTimeOffset;

    return {
      ...game,
      phase: "openingStatement",
      speakingOrder,
      speakerIndex: 0,
      phaseStartedAt: now,
      phaseEndsAt:
        now + (game.openingDuration ?? OPENING_DURATION),
    };
  });
}

// Finish the current player's statement early
export async function finishSpeaking(roomCode) {
  const user = await getCurrentUser();

  const gameRef = ref(db, `rooms/${roomCode}/game`);
  const snapshot = await get(gameRef);
  const game = snapshot.val();

  if (!game || game.phase !== "openingStatement") {
    return;
  }

  const currentSpeaker =
    game.speakingOrder?.[game.speakerIndex];

  if (currentSpeaker !== user.uid) {
    throw new Error("It is not your turn.");
  }

  if (game.speakerDone === true) return;

  await set(
    ref(db, `rooms/${roomCode}/game/speakerDone`),
    true
  );
}

// Advance to the next speaker or game phase
export async function advanceGamePhase(
  roomCode,
  expectedGame,
  serverTimeOffset = 0,
  forceSkip = false
) {
  const user = await getCurrentUser();

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);

  if (!snapshot.exists()) return;

  const room = snapshot.val();

  if (room.hostId !== user.uid) return;

  const gameRef = ref(db, `rooms/${roomCode}/game`);

  await runTransaction(gameRef, (game) => {
    if (!game) return;

    // Prevent duplicate phase transitions
    if (
      game.currentRound !== expectedGame.currentRound ||
      game.phase !== expectedGame.phase ||
      game.speakerIndex !== expectedGame.speakerIndex ||
      game.phaseEndsAt !== expectedGame.phaseEndsAt
    ) {
      return;
    }

    const now = Date.now() + serverTimeOffset;

    if (game.phase === "openingStatement") {
      const timeExpired = now >= game.phaseEndsAt;
      const speakerLeft =
        room.players?.[
          game.speakingOrder[game.speakerIndex]
        ]?.left === true;

      if (
        !timeExpired &&
        !speakerLeft &&
        game.speakerDone !== true
      ) {
        return;
      }

      let nextIndex = game.speakerIndex + 1;

      while (
        nextIndex < game.speakingOrder.length &&
        room.players?.[game.speakingOrder[nextIndex]]?.left === true
      ) {
        nextIndex++;
      }

      // Clear the previous speaker's completion flag
      const nextGame = { ...game };
      delete nextGame.speakerDone;

      if (nextIndex < game.speakingOrder.length) {
        return {
          ...nextGame,
          speakerIndex: nextIndex,
          phaseStartedAt: now,
          phaseEndsAt:
            now + (game.openingDuration ?? OPENING_DURATION),
        };
      }

      // All statements are complete
      return {
        ...nextGame,
        phase: "freeDiscussion",
        phaseStartedAt: now,
        phaseEndsAt:
          now + (game.discussionDuration ?? DISCUSSION_DURATION),
      };
    }

    if (
      game.phase === "freeDiscussion" &&
      (now >= game.phaseEndsAt || forceSkip)
    ) {
      return {
        ...game,
        phase: "truthReveal",
        phaseStartedAt: now,
        phaseEndsAt: now,
      };
    }

    return;
  });
}

// COIN TRANSFER SYSTEM

export const ROUND_COIN_LIMIT = 10;

// Check whether coin transfers are currently allowed
function isCoinTransferPhase(phase) {
  return (
    phase === "openingStatement" ||
    phase === "freeDiscussion"
  );
}

// Request a coin transfer
export async function requestCoinTransfer(
  roomCode,
  recipientId,
  round
) {
  const user = await getCurrentUser();

  if (user.uid === recipientId) {
    throw new Error("You cannot give coins to yourself.");
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  const room = snapshot.val();

  if (!room || room.status !== "playing") {
    throw new Error("Game is not active.");
  }

  if (
    room.game.currentRound !== round ||
    !isCoinTransferPhase(room.game.phase)
  ) {
    throw new Error("Coin transfers are not available.");
  }

  const sender = room.players?.[user.uid];

  if (
    !sender ||
    sender.left === true ||
    !room.players?.[recipientId] ||
    room.players[recipientId].left === true
  ) {
    throw new Error("Player not found.");
  }

  if (sender.coins < 1) {
    throw new Error("Not enough coins.");
  }

  const sent =
    room.game.roundCoinsSent?.[user.uid] || 0;

  if (sent >= ROUND_COIN_LIMIT) {
    throw new Error("Round coin limit reached.");
  }

  const requestRef = push(
    ref(db, `rooms/${roomCode}/coinRequests`)
  );

  await set(requestRef, {
    from: user.uid,
    to: recipientId,
    round,
    timestamp: serverTimestamp(),
  });

  return requestRef.key;
}

// Process pending coin transfers (Host only)
export async function processCoinRequests(
  roomCode,
  serverTimeOffset = 0
) {
  const user = await getCurrentUser();
  const roomRef = ref(db, `rooms/${roomCode}`);

  // Load the current room before starting a transaction
  await get(roomRef);

  await runTransaction(
    roomRef,
    (room) => {
      if (
        !room ||
        room.hostId !== user.uid ||
        room.status !== "playing" ||
        !room.game
      ) {
        return;
      }

      const requests = Object.entries(
        room.coinRequests || {}
      );

      if (!requests.length) return;

      requests.sort(
        (a, b) =>
          a[1].timestamp - b[1].timestamp ||
          a[0].localeCompare(b[0])
      );

      room.game.roundCoinsSent ??= {};
      room.coinTransfers ??= {};

      const now = Date.now() + serverTimeOffset;

      for (const [requestId, request] of requests) {
        const { from, to, round } = request;

        const sender = room.players?.[from];
        const recipient = room.players?.[to];

        const sent =
          room.game.roundCoinsSent[from] || 0;

        const alreadyProcessed =
          room.coinTransfers?.[round]?.[requestId];

        const valid =
          !alreadyProcessed &&
          sender &&
          recipient &&
          sender.left !== true &&
          recipient.left !== true &&
          from !== to &&
          sender.coins >= 1 &&
          sent < ROUND_COIN_LIMIT &&
          round === room.game.currentRound &&
          isCoinTransferPhase(room.game.phase) &&
          now < room.game.phaseEndsAt;

        if (valid) {
          sender.coins -= 1;
          recipient.coins += 1;

          room.game.roundCoinsSent[from] =
            sent + 1;

          room.coinTransfers[round] ??= {};

          room.coinTransfers[round][requestId] = {
            from,
            to,
            amount: 1,
            timestamp: request.timestamp,
          };
        }

        delete room.coinRequests[requestId];
      }

      return room;
    },
    { applyLocally: false }
  );
}

// TRUTH REVEAL SYSTEM

export async function getRoundAnswers(
  roomCode,
  round,
  playerIds
) {
  await getCurrentUser();

  const entries = await Promise.all(
    playerIds.map(async (uid) => {
      const answerRef = ref(
        db,
        `privateAnswers/${roomCode}/${round}/${uid}`
      );

      const snapshot = await get(answerRef);

      return [
        uid,
        snapshot.exists() ? snapshot.val() : null,
      ];
    })
  );

  return Object.fromEntries(entries);
}

// NEXT ROUND SYSTEM

export async function proceedToNextRound(
  roomCode,
  expectedRound
) {
  const user = await getCurrentUser();

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  const currentRoom = snapshot.val();

  if (!currentRoom) {
    throw new Error("Room not found.");
  }

  if (currentRoom.hostId !== user.uid) {
    throw new Error("Only the host can proceed.");
  }

  if (
    currentRoom.status !== "playing" ||
    currentRoom.game?.phase !== "truthReveal" ||
    currentRoom.game.currentRound !== expectedRound
  ) {
    return;
  }

  const isFinalRound =
    expectedRound >= currentRoom.rounds;

  const usedMovieIds =
    currentRoom.game.usedMovieIds || [];

  const nextMovie = isFinalRound
    ? null
    : selectNextMovie(
      currentRoom.rounds,
      currentRoom.difficulty,
      usedMovieIds
    );

  if (!isFinalRound && !nextMovie) {
    throw new Error("No available movies.");
  }

  await runTransaction(
    roomRef,
    (room) => {
      if (
        !room ||
        room.hostId !== user.uid ||
        room.status !== "playing" ||
        room.game?.phase !== "truthReveal" ||
        room.game.currentRound !== expectedRound
      ) {
        return;
      }

      // Remove any remaining coin requests
      delete room.coinRequests;

      // Finish the final round
      if (isFinalRound) {
        room.game.phase = "finalResults";

        return room;
      }

      // Start the next round
      room.game = {
        openingDuration:
          room.game.openingDuration ?? OPENING_DURATION,

        discussionDuration:
          room.game.discussionDuration ?? DISCUSSION_DURATION,
        currentRound: expectedRound + 1,
        currentMovieId: nextMovie.id,
        phase: "movieReveal",

        usedMovieIds: [
          ...usedMovieIds,
          nextMovie.id,
        ],
      };

      return room;
    },
    { applyLocally: false }
  );
}
// LEAVE ROOM SYSTEM

export async function leaveRoom(roomCode) {
  const user = await getCurrentUser();

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  const room = snapshot.val();

  if (!room) return;

  if (room.status !== "lobby") {
    throw new Error(
      "You cannot leave after the game has started."
    );
  }

  if (room.hostId === user.uid) {
    // Host closes the entire room
    await remove(roomRef);
  } else {
    // Player leaves the lobby
    await remove(
      ref(db, `rooms/${roomCode}/players/${user.uid}`)
    );
  }
}

// RECONNECT SYSTEM

export async function restoreRoomSession(savedSession) {
  if (!savedSession?.roomCode || !savedSession?.playerId) {
    return null;
  }

  const user = await getCurrentUser();

  if (user.uid !== savedSession.playerId) {
    return null;
  }

  const snapshot = await get(
    ref(db, `rooms/${savedSession.roomCode}`)
  );

  const room = snapshot.val();

  if (
    !room ||
    !room.players?.[user.uid] ||
    room.players[user.uid].left === true
  ) {
    return null;
  }

  return savedSession;
}

// EXPIRED ROOM CLEANUP

const ROOM_LIFETIME = 24 * 60 * 60 * 1000;

async function cleanupExpiredRooms() {
  let step = "Reading server time";

  try {
    const offsetSnapshot = await new Promise(
      (resolve, reject) => {
        onValue(
          ref(db, ".info/serverTimeOffset"),
          resolve,
          reject,
          { onlyOnce: true }
        );
      }
    );

    const serverNow =
      Date.now() + (offsetSnapshot.val() || 0);

    const cutoff =
      serverNow - ROOM_LIFETIME - 300000;

    console.log("[Cleanup] Server time OK");

    step = "Searching expired rooms";

    const expiredRoomsQuery = query(
      ref(db, "rooms"),
      orderByChild("createdAt"),
      endAt(cutoff)
    );

    const snapshot = await get(expiredRoomsQuery);

    console.log(
      "[Cleanup] Expired rooms found:",
      snapshot.size
    );

    if (!snapshot.exists()) return;

    const updates = {};

    snapshot.forEach((child) => {
      if (typeof child.val()?.createdAt !== "number") {
        return;
      }

      console.log("[Cleanup] Removing room:", child.key);

      updates[`rooms/${child.key}`] = null;
      updates[`privateAnswers/${child.key}`] = null;
    });

    step = "Deleting expired rooms";

    if (Object.keys(updates).length > 0) {
      await update(ref(db), updates);
    }

    console.log("[Cleanup] Successfully completed.");

  } catch (error) {
    console.error(
      `[Cleanup] Failed at: ${step}`,
      error
    );
  }
}

// LEAVE GAME SYSTEM

export async function leaveGame(roomCode) {
  const user = await getCurrentUser();

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  const room = snapshot.val();

  if (!room) return;

  if (room.hostId === user.uid) {
    await update(ref(db), {
      [`rooms/${roomCode}`]: null,
      [`privateAnswers/${roomCode}`]: null,
    });

    return;
  }

  if (!room.players?.[user.uid]) return;

  await set(
    ref(
      db,
      `rooms/${roomCode}/players/${user.uid}/left`
    ),
    true
  );
}

export async function finishAbandonedGame(roomCode) {
  const user = await getCurrentUser();

  const roomRef = ref(db, `rooms/${roomCode}`);

  await get(roomRef);

  await runTransaction(roomRef, (room) => {
    if (
      !room ||
      room.hostId !== user.uid ||
      room.status !== "playing" ||
      !room.game ||
      room.game.phase === "finalResults"
    ) {
      return;
    }

    const activeCount = Object.values(
      room.players || {}
    ).filter((player) => player.left !== true).length;

    if (activeCount > 1) return;

    room.game.phase = "finalResults";

    delete room.coinRequests;

    return room;
  }, { applyLocally: false });
}

// PUBLIC DISPLAY SYSTEM

export async function connectMainDisplay(roomCode) {
  await getCurrentUser();

  const snapshot = await get(
    ref(db, `rooms/${roomCode}`)
  );

  if (!snapshot.exists()) {
    throw new Error("Room not found.");
  }

  return roomCode;
}