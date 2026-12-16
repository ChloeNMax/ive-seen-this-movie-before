// BGM SERVICE

const tracks = {
  menu: "menu.mp3",
  lobby: "lobby.mp3",
  discussion: "discussion.mp3",
  results: "results.mp3",
  sandstorm: "sandstorm.mp3",
};

let currentAudio = null;
let currentTrack = null;
let volume = 0.3;
let muted = false;
let fadeInterval = null;
let playbackId = 0;

// Reuse a single audio element
function getAudio() {
  if (!currentAudio) {
    currentAudio = new Audio();
    currentAudio.loop = true;
    currentAudio.preload = "auto";
    currentAudio.volume = volume;
    currentAudio.muted = muted;
  }

  return currentAudio;
}

// Play background music
export async function playMusic(name) {
  if (!tracks[name]) return;

  const audio = getAudio();
  const id = ++playbackId;

  clearInterval(fadeInterval);

  if (currentTrack !== name) {
    audio.pause();

    audio.src =
      `${import.meta.env.BASE_URL}audio/${tracks[name]}`;

    audio.volume = 0;
    currentTrack = name;
  }

  audio.muted = muted;

  try {
    await audio.play();

    if (id !== playbackId) return;

    fadeIn();
  } catch (error) {
    if (id === playbackId) {
      console.warn(
        "Music playback blocked:",
        error
      );
    }
  }
}

// Fade in
function fadeIn() {
  clearInterval(fadeInterval);

  fadeInterval = setInterval(() => {
    if (!currentAudio || currentAudio.paused) {
      clearInterval(fadeInterval);
      return;
    }

    currentAudio.volume = Math.min(
      volume,
      currentAudio.volume + 0.02
    );

    if (currentAudio.volume >= volume) {
      clearInterval(fadeInterval);
    }
  }, 50);
}

// Stop music without destroying audio element
export function stopMusic() {
  playbackId++;

  clearInterval(fadeInterval);

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }
}

// Music volume
export function setMusicVolume(value) {
  volume = Math.max(0, Math.min(1, value));

  if (currentAudio) {
    currentAudio.volume = volume;
  }
}

// Music mute
export function setMusicMuted(value) {
  muted = value;

  if (currentAudio) {
    currentAudio.muted = muted;
  }
}

// Get current track
export function getCurrentTrack() {
  return currentAudio && !currentAudio.paused
    ? currentTrack
    : null;
}