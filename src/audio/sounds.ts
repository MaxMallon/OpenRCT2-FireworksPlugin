// The base64 of src/audio/**/<name>.wav for every name in SoundMoniker, made at build time
// by the assetMonikers plugin in rollup.config.js. Add a sound by dropping in the file
// (uncompressed PCM, 8 or 16 bit) and adding its name to the enum.
// Firework sounds are found by their name, <launch|burst><Tiny|Small|Medium|Large|Huge><Near|Mid|Far><number>,
// ex. launchSmallNear1 or burstHugeFar2: see fireworkAudio.ts.
import soundData from "virtual:sounds";

enum SoundMoniker {
}

type SoundStringNames = keyof typeof SoundMoniker;

const wavToBase64 = soundData as Record<SoundStringNames, string>;

const soundMap: number[] = [];

/**
 * Call this function once to load the custom sounds, next to initCustomSprites().
 * Does nothing when this OpenRCT2 has no audio API.
 */
export const initCustomSounds = (): void => {
    if (typeof audio === "undefined") {
        return;
    }
    // In SoundMoniker order, so customSoundFor() can index by the enum value.
    for (let i = 0; SoundMoniker[i] !== undefined; i++) {
        soundMap[i] = audio.loadSound(wavToBase64[SoundMoniker[i] as SoundStringNames]);
    }
};

/** Every loaded sound with the id audio.loadSound() gave it, for code that picks sounds by name. */
export const customSounds = (): { name: string; id: number }[] => {
    const sounds: { name: string; id: number }[] = [];
    for (let i = 0; SoundMoniker[i] !== undefined; i++) {
        if (soundMap[i] !== undefined) {
            sounds.push({ name: SoundMoniker[i], id: soundMap[i] });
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
