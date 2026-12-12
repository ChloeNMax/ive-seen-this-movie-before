import { initAudio, playSound } from "./soundService";
import {
    playMusic,
    stopMusic,
    setMusicVolume,
} from "./musicService";

function SoundTest() {
    const sounds = [
        "click",
        "join",
        "movieReveal",
        "speaker",
        "coin",
        "countdown",
        "timeUp",
        "truthReveal",
        "gameOver",
    ];

    return (
        <div className="sound-test">
            <h2>SOUND TEST</h2>

            {sounds.map((sound) => (
                <button
                    key={sound}
                    className="leave-room-button"
                    onClick={async () => {
                        await initAudio();
                        playSound(sound);
                    }}
                >
                    {sound}
                </button>
            ))}
            <h2>BGM TEST</h2>

            {["menu", "lobby", "discussion", "results"].map(
                (track) => (
                    <button
                        key={track}
                        className="leave-room-button"
                        onClick={() => playMusic(track)}
                    >
                        {track}
                    </button>
                )
            )}

            <button
                className="leave-room-button"
                onClick={stopMusic}
            >
                STOP BGM
            </button>

            <h3>BGM VOLUME</h3>

            <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                defaultValue="0.3"
                onChange={(e) =>
                    setMusicVolume(Number(e.target.value))
                }
            />
        </div>
    );
}

export default SoundTest;