// The base64 of src/audio/**/<name>.wav for every name in SoundMoniker, made at build time
// by the assetMonikers plugin in rollup.config.js. Add a sound by dropping in the file
// (uncompressed PCM, 8 or 16 bit) and adding its name to the enum.
// Firework sounds are found by their name, <launch|burst|crackle><Tiny|Small|Medium|Large|Huge><number>, ex. launchSmall1,
// burstHuge2 or crackleMedium1, rocketLaunch<number> for a rocket taking off and screamer<number> for a screamer's whistle; their muffled far away variants are made from them when the plugin starts: see fireworkAudio.ts.
import soundData from "virtual:sounds";

enum SoundMoniker {
    "launchTiny1",
    "launchSmall1",
    "launchSmall2",
    "launchSmall3",
    "launchMedium1",
    "launchMedium2",
    "launchMedium3",
    "launchMedium4",
    "launchMedium5",
    "launchLarge1",
    "launchLarge2",
    "launchLarge3",
    "launchHuge1",
    "launchHuge2",
    "launchHuge3",
    "launchHuge4",
    "burstTiny1",
    "burstSmall1",
    "burstSmall2",
    "burstSmall3",
    "burstSmall4",
    "burstMedium1",
    "burstMedium2",
    "burstMedium3",
    "burstMedium4",
    "burstLarge1",
    "burstLarge2",
    "burstLarge3",
    "burstLarge4",
    "burstHuge1",
    "burstHuge2",
    "burstHuge3",
    "crackleTiny1",
    "crackleSmall1",
    "crackleMedium1",
    "crackleLarge1",
    "rocketLaunch1",
    "rocketLaunch2",
    "screamer1",
    "screamer2",
    "screamer3"
}

type SoundStringNames = keyof typeof SoundMoniker;

const wavToBase64 = soundData as Record<SoundStringNames, string>;

const soundMap: number[] = [];
let soundsLoaded = false;

/**
 * Loads the custom sounds into the game, the first time it is called; later calls do nothing.
 * Does nothing when this OpenRCT2 has no audio API.
 */
export const loadCustomSounds = (): void => {
    if (soundsLoaded || typeof audio === "undefined") {
        return;
    }
    soundsLoaded = true;
    // In SoundMoniker order, so customSoundFor() can index by the enum value.
    for (let i = 0; SoundMoniker[i] !== undefined; i++) {
        soundMap[i] = audio.loadSound(wavToBase64[SoundMoniker[i] as SoundStringNames]);
    }
};

/** Every loaded sound with the id audio.loadSound() gave it and its base64 .wav, for code that picks sounds by name. */
export const customSounds = (): { name: string; id: number; data: string }[] => {
    const sounds: { name: string; id: number; data: string }[] = [];
    for (let i = 0; SoundMoniker[i] !== undefined; i++) {
        if (soundMap[i] !== undefined) {
            sounds.push({ name: SoundMoniker[i], id: soundMap[i], data: wavToBase64[SoundMoniker[i] as SoundStringNames] });
        }
    }
    return sounds;
};

/**
 * The id audio.loadSound() gave for a sound, ex. customSoundFor("launch").
 */
export const customSoundFor = (sound: SoundStringNames): number => {
    // The cast keeps this compiling while the enum is still empty.
    return soundMap[(SoundMoniker as unknown as Record<SoundStringNames, number>)[sound]];
};
