// BGM SERVICE

const tracks = {
  menu: "menu.mp3",
  lobby: "lobby.mp3",
  discussion: "discussion.mp3",
  results: "results.mp3",
};

let currentAudio = null;
let currentTrack = null;
let volume = 0.3;
let muted = false;
let fadeInterval = null;

// Play background music
export async function playMusic(name) {
  if (!tracks[name]) return;

  if (currentTrack === name && currentAudio) {
    try {
      await currentAudio.play();
    } catch (error) {
      console.warn("Music playback blocked:", error);
    }
    return;
  }

  stopMusic();

  const audio = new Audio(
    `${import.meta.env.BASE_URL}audio/${tracks[name]}`
  );

  audio.loop = true;
  audio.volume = 0;
  audio.muted = muted;

  currentAudio = audio;
  currentTrack = name;

  try {
    await audio.play();

    if (currentAudio === audio) {
      fadeIn();
    }
  } catch (error) {
    console.warn("Music playback blocked:", error);
  }
}

// Fade in
function fadeIn() {
  clearInterval(fadeInterval);

  fadeInterval = setInterval(() => {
    if (!currentAudio) {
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

// Stop background music
export function stopMusic() {
  clearInterval(fadeInterval);

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }

  currentAudio = null;
  currentTrack = null;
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
  return currentTrack;
}