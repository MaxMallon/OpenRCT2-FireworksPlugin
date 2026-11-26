import { describe, expect, it } from "vitest";
import { ReceiveSoundsArgs, SoundPackHost, SoundPackLoader } from "../src/audio/soundPackLoader";
import { base64ToBytes, readSamples, readWavLayout } from "../src/audio/wav";
import { makeWav } from "./wavFixtures";

/** A short .wav with a lot of high frequencies, so its muffled variants are clearly quieter. */
const wav = makeWav(Array.from({ length: 2000 }, (_, index) => (index % 2 === 0 ? 10000 : -10000))).toString("base64");
const notAWav = Buffer.from("not a wav").toString("base64");

type TestHost = SoundPackHost & {
	loaded: string[];
	sent: ReceiveSoundsArgs[];
	progress: string[];
	paused: boolean;
	pending: (() => void)[];
	/** Runs the frames that were put off until nothing is left. */
	runFrames(): void;
};

function host(sounds: { name: string; data: string }[], firstHandle = 10, step = 1): TestHost {
	const test: TestHost = {
		loaded: [], sent: [], progress: [], paused: false, pending: [],
		sounds: () => sounds,
		loadSound: base64 => { test.loaded.push(base64); return firstHandle + (test.loaded.length - 1) * step; },
		later: run => { test.pending.push(run); },
		afterDraw: run => { test.progress.push("drawn"); test.pending.push(run); },
		isPaused: () => test.paused,
		setPaused: paused => { test.paused = paused; },
		showLoading: () => { test.progress.push(`shown paused:${test.paused}`); },
		closeLoading: () => { test.progress.push("closed"); },
		send: args => { test.sent.push(args); },
		now: () => 0,
		log: () => {},
		runFrames: () => {
			while (test.pending.length > 0) test.pending.shift()!();
		}
	};
	return test;
}

function loudness(base64: string): number {
	const bytes = base64ToBytes(base64);
	const samples = readSamples(bytes, readWavLayout(bytes)!);
	return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
}

describe("the Fireworks Sounds plugin", () => {
	it("pauses the game and has the loading window drawn before it makes the variants", () => {
		const game = host([{ name: "burstLarge1", data: wav }, { name: "launchSmall1", data: wav }]);
		const loader = new SoundPackLoader(game);

		loader.request();
		game.pending.shift()!();
		expect(game.progress).toEqual(["shown paused:true", "drawn"]);
		expect(game.loaded).toEqual([]);
		game.runFrames();

		expect(game.progress).toEqual(["shown paused:true", "drawn", "closed"]);
		expect(game.paused).toBe(false);
		expect(game.sent).toEqual([{ firstHandle: 10, count: 6 }]);
	});

	it("loads every sound as it is, then its muffled Mid and Far variants, the Far one no quieter than the Mid one", () => {
		const game = host([{ name: "burstLarge1", data: wav }]);
		new SoundPackLoader(game).request();
		game.runFrames();

		expect(game.loaded).toHaveLength(3);
		expect(game.loaded[0]).toBe(wav);
		expect(loudness(game.loaded[1])).toBeLessThan(loudness(wav) / 2);
		expect(loudness(game.loaded[2])).toBeCloseTo(loudness(game.loaded[1]), 0);
	});

	it("uses a sound that cannot be filtered as its own variants", () => {
		const game = host([{ name: "launchSmall1", data: notAWav }]);
		new SoundPackLoader(game).request();
		game.runFrames();

		expect(game.loaded).toEqual([notAWav, notAWav, notAWav]);
	});

	it("loads only once, and sends the same handles when asked again, as for another park", () => {
		const game = host([{ name: "burstLarge1", data: wav }]);
		const loader = new SoundPackLoader(game);
		loader.request();
		loader.request();
		game.runFrames();
		loader.request();
		game.runFrames();

		expect(game.loaded).toHaveLength(3);
		expect(game.sent).toEqual([{ firstHandle: 10, count: 3 }, { firstHandle: 10, count: 3 }]);
	});

	it("leaves a game that was paused paused", () => {
		const game = host([{ name: "burstLarge1", data: wav }]);
		game.paused = true;
		new SoundPackLoader(game).request();
		game.runFrames();

		expect(game.paused).toBe(true);
	});

	it("is an error when the handles do not follow one another", () => {
		const game = host([{ name: "burstLarge1", data: wav }], 10, 2);
		new SoundPackLoader(game).request();

		expect(() => game.runFrames()).toThrow("does not follow on from");
	});
});
