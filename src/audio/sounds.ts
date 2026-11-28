// The sounds of the fireworks, in the order the Fireworks Sounds plugin loads them. Its build bundles the base64 of
// src/audio/**/<name>.wav for every name in SoundMoniker, by the assetMonikers plugin in rollup.config.js; this plugin
// only knows the names. Add a sound by dropping in the file (uncompressed PCM, 8 or 16 bit) and adding its name to the
// enum, and install both plugins built from the same source, as the handles are found by their place in this list.
// Firework sounds are found by their name, <launch|burst|crackle><Tiny|Small|Medium|Large|Huge><number>, ex. launchSmall1,
// burstHuge2 or crackleMedium1, rocketLaunch<number> for a rocket taking off, screamer<number> for a screamer's whistle
// and fountain<number> for a fountain; see fireworkAudio.ts.

export enum SoundMoniker {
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
    "screamer3",
    "fountain1"
}

/** The names of the sounds, in the order the Fireworks Sounds plugin loads them. */
export const soundNames: string[] = [];
for (let i = 0; SoundMoniker[i] !== undefined; i++) {
    soundNames.push(SoundMoniker[i]);
}

/**
 * How many handles each sound has: the sound as it is (Near), and the muffled variants for zooming out (Mid, Far),
 * loaded one after the other, so the handle of a variant is first + index * handlesPerSound + variant.
 */
export const handlesPerSound = 3;
