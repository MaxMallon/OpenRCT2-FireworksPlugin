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

/**
 * A lowpassed copy of a base64 .wav, as base64; undefined when it is not an 8 or 16 bit PCM .wav.
 * Used to make the muffled, far away variants of a sound when the plugin starts, so they need no file of their own.
 */
export function lowpassWavBase64(base64Wav: string, cutoff: number, passes: number = 2): string | undefined {
	const bytes = base64ToBytes(base64Wav);
	const layout = readWavLayout(bytes);
	if (!layout) return undefined;
	const filtered = lowpass(readSamples(bytes, layout), layout.channels, layout.sampleRate, cutoff, passes);
	return bytesToBase64(withSamples(bytes, layout, filtered));
}
