/** Made at build time by the assetMonikers plugin in rollup.config.js: SoundMoniker name -> base64 .wav. */
declare module "virtual:sounds" {
	const sounds: Record<string, string>;
	export default sounds;
}

/**
 * Not in @openrct2/types (checked up to 0.5.7). Assumed signature: takes the base64 of an
 * 8 or 16 bit PCM .wav and returns the id of the loaded sound. Adjust this to the real API.
 */
interface Audio {
	loadSound(base64Wav: string): number;

	/**
	 * Plays a built-in sound effect, or a sound loaded with loadSound().
	 * @param sound The name of a built-in sound (e.g. "scream_1"), or an id returned by loadSound().
	 * @param position Optional world position. If given, the volume and pan are set from the position at the
	 * moment the sound starts. They are not updated afterwards.
	 * @param rate Optional playback rate, where 1 is normal speed. Defaults to 1. Cannot be changed once playing.
	 */
	playSound(sound: string | number, position?: CoordsXYZ | null, rate?: number): void;
}

declare var audio: Audio;
