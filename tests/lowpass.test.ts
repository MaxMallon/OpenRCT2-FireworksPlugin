import { describe, expect, it } from "vitest";
import { lowpass, lowpassWavBase64, lowpassWavVariants, raiseToLoudness } from "../src/audio/lowpass";
import { base64ToBytes, bytesToBase64, readSamples, readWavLayout } from "../src/audio/wav";
import { makeWav } from "./wavFixtures";

function tone(frequency: number, length: number, amplitude = 10000, sampleRate = 22050): number[] {
	return Array.from({ length }, (_, index) => amplitude * Math.sin(2 * Math.PI * frequency * index / sampleRate));
}

/** Loudness of the second half, past the filter's start. */
function rms(samples: ArrayLike<number>): number {
	let sum = 0, count = 0;
	for (let index = Math.floor(samples.length / 2); index < samples.length; index++) { sum += samples[index] * samples[index]; count++; }
	return Math.sqrt(sum / count);
}

describe("base64", () => {
	it("decodes and encodes the same as Node for every length and byte value", () => {
		for (let length = 0; length < 40; length++) {
			const bytes = Buffer.from(Array.from({ length }, (_, index) => (index * 97 + length * 31) % 256));
			const base64 = bytes.toString("base64");
			expect(Buffer.from(base64ToBytes(base64))).toEqual(bytes);
			expect(bytesToBase64(new Uint8Array(bytes))).toBe(base64);
		}
	});
});

describe("wav", () => {
	it("finds the samples past other chunks, for 16 and 8 bit", () => {
		const sixteen = readWavLayout(new Uint8Array(makeWav([1000, -2000, 32767], 16, 1)));
		expect(sixteen).toMatchObject({ channels: 1, sampleRate: 22050, bitsPerSample: 16, dataLength: 6 });
		expect(Array.from(readSamples(new Uint8Array(makeWav([1000, -2000, 32767])), sixteen!))).toEqual([1000, -2000, 32767]);

		const eight = new Uint8Array(makeWav([0, 25600, -25600], 8, 2));
		expect(Array.from(readSamples(eight, readWavLayout(eight)!))).toEqual([0, 25600, -25600]);
	});

	it("refuses anything that is not an 8 or 16 bit PCM .wav", () => {
		expect(readWavLayout(new Uint8Array(Buffer.from("not a wav at all")))).toBeUndefined();
		const float = makeWav([0, 0]);
		float.writeUInt16LE(3, 20);
		expect(readWavLayout(new Uint8Array(float))).toBeUndefined();
		expect(lowpassWavBase64(Buffer.from("nope").toString("base64"), 1000)).toBeUndefined();
	});
});

describe("lowpass", () => {
	it("keeps a low tone and cuts a high one", () => {
		const low = Float32Array.from(tone(200, 4000));
		const high = Float32Array.from(tone(8000, 4000));
		expect(rms(lowpass(low, 1, 22050, 1500, 2)) / rms(low)).toBeGreaterThan(0.95);
		expect(rms(lowpass(high, 1, 22050, 1500, 2)) / rms(high)).toBeLessThan(0.01);
	});

	it("filters each channel on its own", () => {
		const samples: number[] = [];
		const left = tone(200, 2000), right = tone(8000, 2000);
		for (let index = 0; index < 2000; index++) samples.push(left[index], right[index]);
		const filtered = lowpass(Float32Array.from(samples), 2, 22050, 1500, 2);
		expect(rms(filtered.filter((_, index) => index % 2 === 0))).toBeGreaterThan(6000);
		expect(rms(filtered.filter((_, index) => index % 2 === 1))).toBeLessThan(100);
	});

	it("leaves the sound alone at or above half the sample rate", () => {
		const samples = Float32Array.from(tone(8000, 100));
		expect(Array.from(lowpass(samples, 1, 22050, 11025))).toEqual(Array.from(samples));
	});

	it("raises samples to a loudness, but never down and never past full scale", () => {
		const quiet = Float32Array.from([100, -100, 100, -100]);
		expect(Array.from(raiseToLoudness(quiet, 200))).toEqual([200, -200, 200, -200]);
		expect(Array.from(raiseToLoudness(quiet, 50))).toEqual([100, -100, 100, -100]);
		expect(Math.max(...Array.from(raiseToLoudness(Float32Array.from([30000, 0, 0, 0]), 32000)))).toBeLessThanOrEqual(32000);
	});

	it("makes each further variant more muffled, raised back to the loudness of the one before", () => {
		const original = makeWav(tone(8000, 4000).map((value, index) => value + tone(200, 4000)[index]));
		const [mid, far] = lowpassWavVariants(original.toString("base64"), [4000, 1500])!.map(base64 => {
			const bytes = base64ToBytes(base64);
			return readSamples(bytes, readWavLayout(bytes)!);
		});
		const highs = (samples: Float32Array) => rms(Float32Array.from(samples.map((value, index) => value - (samples[index - 1] ?? value))));

		expect(rms(far)).toBeCloseTo(rms(mid), -1);
		expect(highs(far) / rms(far)).toBeLessThan(highs(mid) / rms(mid));
	});

	it("makes a muffled .wav that keeps every other chunk", () => {
		const original = makeWav(tone(8000, 4000).map((value, index) => value + tone(200, 4000)[index]));
		const muffled = Buffer.from(base64ToBytes(lowpassWavBase64(original.toString("base64"), 1500)!));

		expect(muffled.length).toBe(original.length);
		// Everything before the samples: RIFF, fmt, the LIST chunk and the data chunk header.
		expect(muffled.subarray(0, 56)).toEqual(original.subarray(0, 56));
		const samples = readSamples(new Uint8Array(muffled), readWavLayout(new Uint8Array(muffled))!);
		expect(rms(samples)).toBeGreaterThan(6500);
		expect(rms(samples)).toBeLessThan(7500);
	});
});
