import { base64ToBytes, bytesToBase64, readSamples, readWavLayout, withSamples } from "./wav";

/**
 * Filters interleaved samples with a second-order (biquad) lowpass at the cutoff frequency,
 * `passes` times in a row for a steeper cut. Each channel is filtered on its own.
 * The coefficients are the usual audio cookbook ones, with a Q of 1/sqrt(2) for a flat pass band.
 */
export function lowpass(samples: Float32Array, channels: number, sampleRate: number, cutoff: number, passes: number = 1): Float32Array {
	const result = new Float32Array(samples.length);
	result.set(samples);
	// At or above half the sample rate there is nothing left to cut.
	if (cutoff <= 0 || cutoff >= sampleRate / 2) return result;

	const w0 = 2 * Math.PI * cutoff / sampleRate;
	const cos = Math.cos(w0);
	const alpha = Math.sin(w0) / (2 * Math.SQRT1_2);
	const a0 = 1 + alpha;
	const b0 = (1 - cos) / 2 / a0;
	const b1 = (1 - cos) / a0;
	const b2 = b0;
	const a1 = -2 * cos / a0;
	const a2 = (1 - alpha) / a0;

	for (let pass = 0; pass < passes; pass++) {
		for (let channel = 0; channel < channels; channel++) {
			let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
			for (let index = channel; index < result.length; index += channels) {
				const x0 = result[index];
				const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
				x2 = x1; x1 = x0;
				y2 = y1; y1 = y0;
				result[index] = y0;
			}
		}
	}
	return result;
}

/** The highest sample value a variant is scaled up to, just under full scale on the 16 bit scale of readSamples(). */
const loudestSample = 32000;

/** The root mean square of the samples: how loud they are. */
export function rms(samples: Float32Array): number {
	let sum = 0;
	for (let index = 0; index < samples.length; index++) sum += samples[index] * samples[index];
	return samples.length > 0 ? Math.sqrt(sum / samples.length) : 0;
}

/** Scales the samples up to the loudness, as far as the loudest sample allows without clipping; never down. */
export function raiseToLoudness(samples: Float32Array, loudness: number): Float32Array {
	let peak = 0;
	for (let index = 0; index < samples.length; index++) peak = Math.max(peak, Math.abs(samples[index]));
	const current = rms(samples);
	if (current <= 0 || peak <= 0) return samples;
	const gain = Math.min(loudness / current, loudestSample / peak);
	if (gain <= 1) return samples;
	const result = new Float32Array(samples.length);
	for (let index = 0; index < samples.length; index++) result[index] = samples[index] * gain;
	return result;
}

/**
 * Lowpassed copies of a base64 .wav, as base64, one for each cutoff from the least to the most muffled; undefined when
 * it is not an 8 or 16 bit PCM .wav. Each copy after the first is raised back to the loudness of the one before, so
 * further away sounds more muffled but not quieter: the game already makes a sound quieter the further out it is zoomed.
 * Used to make the far away variants of a sound when the plugin starts, so they need no file of their own.
 */
export function lowpassWavVariants(base64Wav: string, cutoffs: number[], passes: number = 2): string[] | undefined {
	const bytes = base64ToBytes(base64Wav);
	const layout = readWavLayout(bytes);
	if (!layout) return undefined;
	const samples = readSamples(bytes, layout);
	let previousLoudness: number | undefined;
	return cutoffs.map(cutoff => {
		let filtered = lowpass(samples, layout.channels, layout.sampleRate, cutoff, passes);
		if (previousLoudness !== undefined) filtered = raiseToLoudness(filtered, previousLoudness);
		previousLoudness = rms(filtered);
		return bytesToBase64(withSamples(bytes, layout, filtered));
	});
}

/** A lowpassed copy of a base64 .wav, as base64; undefined when it is not an 8 or 16 bit PCM .wav. */
export function lowpassWavBase64(base64Wav: string, cutoff: number, passes: number = 2): string | undefined {
	return lowpassWavVariants(base64Wav, [cutoff], passes)?.[0];
}
