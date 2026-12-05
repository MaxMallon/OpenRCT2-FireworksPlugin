import { describe, expect, it } from "vitest";
// @ts-expect-error: a build-side JavaScript module without type declarations
import { decimate, lowpass, muffledVariants, raiseToLoudness, rateDivisor, readSamples, readWavLayout, writeWav } from "../tools/soundVariants.mjs";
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

function samplesOf(wav: Buffer): Float32Array {
	return readSamples(wav, readWavLayout(wav));
}

describe("wav", () => {
	it("finds the samples past other chunks, and writes them back", () => {
		const wav = makeWav([1000, -2000, 32767]);
		expect(readWavLayout(wav)).toMatchObject({ channels: 1, sampleRate: 22050, dataLength: 6 });
		expect(Array.from(samplesOf(wav))).toEqual([1000, -2000, 32767]);
		const written = writeWav(Float32Array.from([1000, -2000, 40000]), 2, 11025);
		expect(readWavLayout(written)).toMatchObject({ channels: 2, sampleRate: 11025, dataLength: 6 });
		expect(Array.from(samplesOf(written))).toEqual([1000, -2000, 32767]);
	});

	it("refuses anything that is not a 16 bit PCM .wav", () => {
		expect(readWavLayout(Buffer.from("not a wav at all"))).toBeUndefined();
		const eightBit = makeWav([0, 0]);
		eightBit.writeUInt16LE(8, 34);
		expect(readWavLayout(eightBit)).toBeUndefined();
		const float = makeWav([0, 0]);
		float.writeUInt16LE(3, 20);
		expect(readWavLayout(float)).toBeUndefined();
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
		const filtered: Float32Array = lowpass(Float32Array.from(samples), 2, 22050, 1500, 2);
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
		expect(Math.max(...Array.from(raiseToLoudness(Float32Array.from([30000, 0, 0, 0]), 32000) as Float32Array))).toBeLessThanOrEqual(32000);
	});
});

describe("lower rate", () => {
	it("divides the rate by a whole number, coming closest to the target without going under", () => {
		expect(rateDivisor(44100, 14700)).toBe(3);
		expect(rateDivisor(44100, 8820)).toBe(5);
		expect(rateDivisor(48000, 14700)).toBe(3);
		expect(rateDivisor(22050, 14700)).toBe(1);
	});

	it("keeps every so many frames, of every channel", () => {
		expect(Array.from(decimate(Float32Array.from([1, -1, 2, -2, 3, -3, 4, -4, 5, -5]), 2, 2))).toEqual([1, -1, 3, -3, 5, -5]);
	});
});

describe("muffled variants", () => {
	it("makes the variants without the high frequencies and at lower rates, each raised back to the loudness of the one before", () => {
		const low = tone(200, 8820, 10000, 44100);
		const original = makeWav(tone(8000, 8820, 10000, 44100).map((value, index) => value + low[index]), 1, 44100);
		const [mid, far]: Buffer[] = muffledVariants(original);

		expect(readWavLayout(mid)).toMatchObject({ channels: 1, sampleRate: 14700, dataLength: 2 * 2940 });
		expect(readWavLayout(far)).toMatchObject({ channels: 1, sampleRate: 8820, dataLength: 2 * 1764 });
		// The 8000 Hz tone is gone from both; the 200 Hz one is kept
		expect(rms(samplesOf(mid))).toBeGreaterThan(6500);
		expect(rms(samplesOf(mid))).toBeLessThan(7500);
		expect(rms(samplesOf(far))).toBeCloseTo(rms(samplesOf(mid)), -1);
	});

	it("is an error for anything that is not a 16 bit PCM .wav", () => {
		expect(() => muffledVariants(Buffer.from("nope"))).toThrow("not a 16 bit PCM .wav");
	});
});
