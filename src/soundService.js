// GAME AUDIO ENGINE

let audioContext = null;
let masterGain = null;
let muted = false;
let volume = 0.5;

// Initialize browser audio
export async function initAudio() {
    if (!audioContext) {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return false;

        audioContext = new AudioContextClass();

        masterGain = audioContext.createGain();
        masterGain.gain.value = muted ? 0 : volume;

        masterGain.connect(audioContext.destination);
    }

    if (audioContext.state === "suspended") {
        await audioContext.resume();
    }

    return audioContext.state === "running";
}

// Volume control
export function setSoundVolume(value) {
    volume = Math.max(0, Math.min(1, value));

    if (masterGain) {
        masterGain.gain.value = muted ? 0 : volume;
    }
}

// Mute control
export function setSoundMuted(value) {
    muted = value;

    if (masterGain) {
        masterGain.gain.value = muted ? 0 : volume;
    }
}

// Generate an individual sound
function tone(
    frequency,
    duration = 0.1,
    type = "sine",
    delay = 0,
    strength = 0.3,
    endFrequency = frequency
) {
    if (
        !audioContext ||
        audioContext.state !== "running" ||
        muted
    ) {
        return;
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    const start = audioContext.currentTime + delay;
    const end = start + duration;

    oscillator.type = type;

    oscillator.frequency.setValueAtTime(
        frequency,
        start
    );

    oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(1, endFrequency),
        end
    );

    gain.gain.setValueAtTime(0.001, start);

    gain.gain.exponentialRampToValueAtTime(
        strength,
        start + Math.min(0.015, duration / 2)
    );

    gain.gain.exponentialRampToValueAtTime(
        0.001,
        end
    );

    oscillator.connect(gain);
    gain.connect(masterGain);

    oscillator.start(start);
    oscillator.stop(end + 0.01);

    oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
    };
}

// FILTERED NOISE GENERATOR

function noise(
    duration = 0.2,
    frequency = 1000,
    strength = 0.2,
    delay = 0,
    filterType = "lowpass"
) {
    if (
        !audioContext ||
        audioContext.state !== "running" ||
        muted
    ) {
        return;
    }

    const sampleRate = audioContext.sampleRate;
    const length = Math.floor(sampleRate * duration);

    const buffer = audioContext.createBuffer(
        1,
        length,
        sampleRate
    );

    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    const source = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();

    source.buffer = buffer;

    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = 0.7;

    const start = audioContext.currentTime + delay;
    const end = start + duration;

    gain.gain.setValueAtTime(0.001, start);

    gain.gain.exponentialRampToValueAtTime(
        strength,
        start + Math.min(0.01, duration / 3)
    );

    gain.gain.exponentialRampToValueAtTime(
        0.001,
        end
    );

    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    source.start(start);
    source.stop(end);

    source.onended = () => {
        source.disconnect();
        filter.disconnect();
        gain.disconnect();
    };
}

// CINEMATIC IMPACT

function impact(delay = 0, strength = 0.5) {
    tone(85, 1.1, "sine", delay, strength, 32);
    tone(140, 0.4, "triangle", delay, 0.2, 45);

    noise(0.12, 1800, 0.25, delay, "lowpass");
    noise(0.8, 180, 0.18, delay, "lowpass");
}

// METALLIC CHIME

function chime(frequency, delay = 0) {
    tone(frequency, 0.65, "sine", delay, 0.18);

    tone(
        frequency * 2.01,
        0.3,
        "sine",
        delay,
        0.06
    );

    tone(
        frequency * 3.02,
        0.15,
        "sine",
        delay,
        0.025
    );
}

// SOUND EFFECTS

export function playSound(name) {
  switch (name) {

    // Soft physical button click

    case "click":
      noise(0.035, 2200, 0.16, 0, "bandpass");
      tone(180, 0.045, "sine", 0, 0.12, 100);
      break;


    // Player joined notification

    case "join":
      chime(523.25, 0);
      chime(783.99, 0.13);
      break;


    // Cinematic movie reveal

    case "movieReveal":
      impact(0, 0.6);

      tone(55, 1.5, "sine", 0.08, 0.25, 40);

      noise(0.6, 350, 0.12, 0.1, "lowpass");
      break;


    // Next speaker chime

    case "speaker":
      chime(659.25, 0);
      chime(880, 0.1);
      break;


    // ORIGINAL COIN SOUND - UNCHANGED

    case "coin":
      tone(1200, 0.09, "triangle", 0, 0.3);
      tone(1800, 0.12, "sine", 0.05, 0.2);
      tone(2400, 0.18, "sine", 0.09, 0.1);
      break;


    // Mechanical clock tick

    case "countdown":
      noise(0.045, 2800, 0.25, 0, "bandpass");
      tone(210, 0.035, "sine", 0, 0.15, 120);
      break;


    // Time is up

    case "timeUp":
      tone(145, 0.22, "triangle", 0, 0.3);
      tone(110, 0.55, "triangle", 0.25, 0.3);

      noise(0.15, 500, 0.15, 0.25, "lowpass");
      break;


    // Suspenseful drumroll and reveal

    case "truthReveal":
      for (let i = 0; i < 14; i++) {
        const delay = i * 0.075;

        noise(
          0.07,
          1400,
          0.05 + i * 0.012,
          delay,
          "bandpass"
        );

        tone(
          100,
          0.07,
          "sine",
          delay,
          0.08,
          60
        );
      }

      impact(1.12, 0.6);

      tone(130.81, 1.4, "triangle", 1.15, 0.12);
      tone(155.56, 1.4, "sine", 1.15, 0.12);
      tone(196, 1.4, "sine", 1.15, 0.1);
      break;


    // Dramatic cinematic ending

    case "gameOver":
      impact(0, 0.55);

      tone(130.81, 2.2, "triangle", 0.1, 0.2);
      tone(155.56, 2.2, "sine", 0.1, 0.15);
      tone(185, 2.2, "triangle", 0.1, 0.1);

      impact(1.6, 0.45);

      tone(65.41, 2.4, "sine", 1.6, 0.35, 45);
      break;

    default:
      break;
  }
}