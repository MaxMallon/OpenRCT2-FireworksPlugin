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
}

declare var audio: Audio;
