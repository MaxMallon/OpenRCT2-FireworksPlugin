// The sounds of the fireworks, in the order the Fireworks Sounds plugin loads them; that plugin bundles the files, this
// one only knows the names. Add a sound by dropping an uncompressed 16 bit PCM .wav under src/audio and adding its name
// here, and install both plugins from the same build, as the handles go by this order. The names decide what a sound
// is for: <launch|burst|crackle><Tiny|Small|Medium|Large|Huge|Biggest><number>, or rocketLaunch, screamer or fountain <number>.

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
