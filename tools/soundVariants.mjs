// Makes the muffled Mid and Far variants of the firework sounds at build time, for zooming out: rollup.config.js
// bundles every sound as itself and these two, so the game only has to load them. Having lost their high
// frequencies, the variants are stored at a lower rate, which the game converts back as it loads them.

/** The lowpass cutoff of each variant, and the lowest rate it is stored at, in Hz: Mid, then Far. */
export const variants = [{ cutoff: 4000, rate: 14700 }, { cutoff: 1500, rate: 8820 }];

/** The highest sample value a variant is scaled up to, just under full scale. */
const loudestSample = 32000;

/**
 * The channels and rate of a 16 bit PCM .wav and where its samples are; undefined for anything else.
 * @param {Buffer} data
 */
export function readWavLayout(data) {
	if (data.length < 12 || data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WAVE") return undefined;
	let format;
	// Chunks are padded to an even size
	for (let offset = 12; offset + 8 <= data.length; ) {
		const id = data.toString("ascii", offset, offset + 4);
		const size = data.readUInt32LE(offset + 4);
		if (id === "fmt ") {
			if (size < 16 || data.readUInt16LE(offset + 8) !== 1 || data.readUInt16LE(offset + 22) !== 16) return undefined;
			format = { channels: data.readUInt16LE(offset + 10), sampleRate: data.readUInt32LE(offset + 12) };
		}
		else if (id === "data") {
			return format && { ...format, dataOffset: offset + 8, dataLength: Math.min(size, data.length - offset - 8) };
		}
		offset += 8 + size + (size & 1);
	}
	return undefined;
}

/**
 * The interleaved samples of a .wav with the layout.
 * @param {Buffer} data
 * @param {{ dataOffset: number, dataLength: number }} layout
 */
export function readSamples(data, layout) {
	const samples = new Float32Array(layout.dataLength >> 1);
	for (let index = 0; index < samples.length; index++) samples[index] = data.readInt16LE(layout.dataOffset + 2 * index);
	return samples;
}

/**
 * A 16 bit PCM .wav of the interleaved samples.
 * @param {Float32Array} samples
 * @param {number} channels
 * @param {number} sampleRate
 */
export function writeWav(samples, channels, sampleRate) {
	const data = Buffer.alloc(44 + 2 * samples.length);
	data.write("RIFF", 0, "ascii");
	data.writeUInt32LE(data.length - 8, 4);
	data.write("WAVEfmt ", 8, "ascii");
	data.writeUInt32LE(16, 16);
	data.writeUInt16LE(1, 20);
	data.writeUInt16LE(channels, 22);
	data.writeUInt32LE(sampleRate, 24);
	data.writeUInt32LE(sampleRate * channels * 2, 28);
	data.writeUInt16LE(channels * 2, 32);
	data.writeUInt16LE(16, 34);
	data.write("data", 36, "ascii");
	data.writeUInt32LE(2 * samples.length, 40);
	for (let index = 0; index < samples.length; index++) {
		data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[index]))), 44 + 2 * index);
	}
	return data;
}

/**
 * Filters interleaved samples with a second-order (biquad) lowpass at the cutoff frequency, `passes` times in a row
 * for a steeper cut. Each channel is filtered on its own. The coefficients are the usual audio cookbook ones, with a
 * Q of 1/sqrt(2) for a flat pass band.
 * @param {Float32Array} samples
 * @param {number} channels
 * @param {number} sampleRate
 * @param {number} cutoff
 * @param {number} [passes]
 */
export function lowpass(samples, channels, sampleRate, cutoff, passes = 1) {
	const result = Float32Array.from(samples);
	// At or above half the sample rate there is nothing left to cut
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
 * Every factor-th frame of the interleaved samples.
 * @param {Float32Array} samples
 * @param {number} channels
 * @param {number} factor
 */
export function decimate(samples, channels, factor) {
	const frames = Math.ceil(samples.length / channels / factor);
	const result = new Float32Array(frames * channels);
	for (let frame = 0; frame < frames; frame++) {
		for (let channel = 0; channel < channels; channel++) result[frame * channels + channel] = samples[frame * factor * channels + channel];
	}
	return result;
}

/**
 * The root mean square of the samples: how loud they are.
 * @param {Float32Array} samples
 */
export function rms(samples) {
	let sum = 0;
	for (let index = 0; index < samples.length; index++) sum += samples[index] * samples[index];
	return samples.length > 0 ? Math.sqrt(sum / samples.length) : 0;
}

/**
 * Scales the samples up to the loudness, as far as the loudest sample allows without clipping; never down.
 * @param {Float32Array} samples
 * @param {number} loudness
 */
export function raiseToLoudness(samples, loudness) {
	let peak = 0;
	for (let index = 0; index < samples.length; index++) peak = Math.max(peak, Math.abs(samples[index]));
	const current = rms(samples);
	if (current <= 0 || peak <= 0) return samples;
	const gain = Math.min(loudness / current, loudestSample / peak);
	return gain <= 1 ? samples : samples.map(value => value * gain);
}

/**
 * The whole number to divide the rate by to come closest to the target without going under it.
 * @param {number} sampleRate
 * @param {number} target
 */
export function rateDivisor(sampleRate, target) {
	for (let divisor = Math.floor(sampleRate / target); divisor > 1; divisor--) {
		if (sampleRate % divisor === 0) return divisor;
	}
	return 1;
}

/**
 * The muffled variants of a 16 bit PCM .wav, from the least to the most muffled, each a .wav at its own lower rate.
 * Each after the first is raised back to the loudness of the one before: further away sounds more muffled but not
 * quieter, as the game already makes a sound quieter the further out it is zoomed.
 * @param {Buffer} data
 */
export function muffledVariants(data) {
	const layout = readWavLayout(data);
	if (!layout) throw new Error("not a 16 bit PCM .wav");
	const { channels, sampleRate } = layout;
	const samples = readSamples(data, layout);
	let previousLoudness;
	return variants.map(({ cutoff, rate }) => {
		const divisor = rateDivisor(sampleRate, rate);
		const storedRate = sampleRate / divisor;
		// A second lowpass under half the stored rate keeps what is left from folding back as noise
		const filtered = lowpass(lowpass(samples, channels, sampleRate, cutoff, 2), channels, sampleRate, 0.45 * storedRate, 2);
		let variant = decimate(filtered, channels, divisor);
		if (previousLoudness !== undefined) variant = raiseToLoudness(variant, previousLoudness);
		previousLoudness = rms(variant);
		return writeWav(variant, channels, storedRate);
	});
}
