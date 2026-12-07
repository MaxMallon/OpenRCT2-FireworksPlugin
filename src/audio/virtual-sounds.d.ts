/**
 * Made at build time by the assetMonikers plugin in rollup.config.js: SoundMoniker name -> base64 .wav of the sound as
 * it is (Near), then of its muffled Mid and Far variants, made by tools/soundVariants.mjs.
 */
declare module "virtual:sounds" {
	const sounds: Record<string, string[]>;
	export default sounds;
}

/**
 * The plugin audio API, which is not in @openrct2/types yet. Copied from the openrct2.d.ts of the OpenRCT2 build
 * that has it; replace it with the types package once that has the API.
 */
interface Audio {
	/**
	 * Plays a built-in sound effect, or a sound loaded with loadSound().
	 * @param sound The name of a built-in sound (e.g. "scream_1"), or a handle returned by loadSound().
	 * @param position Optional world position. If given, the volume and pan are set from the position at the
	 * moment the sound starts. They are not updated afterwards.
	 * @param rate Optional playback rate, where 1 is normal speed. Defaults to 1. Cannot be changed once playing.
	 * @param volume Optional volume multiplier from 0 to 4, where 1 is normal. Applied after any position-based
	 * volume and capped at the maximum volume, so values above 1 only boost sounds that were attenuated.
	 */
	playSound(sound: string | number, position?: CoordsXYZ | null, rate?: number, volume?: number): void;

	/**
	 * Loads a sound effect from base64 encoded PCM WAV data (8 or 16 bit).
	 * The sound is freed automatically when the plugin stops.
	 * @returns A handle that can be passed to playSound().
	 */
	loadSound(base64Wav: string): number;

	/** Frees a sound loaded with loadSound(). */
	freeSound(handle: number): void;
}

declare var audio: Audio;
