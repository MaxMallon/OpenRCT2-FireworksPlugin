import { describe, expect, it, vi } from "vitest";
import { AudioOutput, burstLevel, burstTier, FireworkAudio, FireworkSoundEvent, fountainFullHeight, fullVolume, launchLevel, launchTier, playbackRate, smallLaunchLevel, SoundTier, ZoomBand, zoomBand } from "../src/audio/fireworkAudio";
import { base64ToBytes, readSamples, readWavLayout } from "../src/audio/wav";
import { makeWav } from "./wavFixtures";

/** A short .wav with a lot of high frequencies, so its muffled variants are clearly quieter. */
const wav = makeWav(Array.from({ length: 2000 }, (_, index) => (index % 2 === 0 ? 10000 : -10000))).toString("base64");

type TestOutput = AudioOutput & { played: { id: number; position: CoordsXYZ; rate: number }[]; loudness: { copies: number; volume: number }[]; loaded: string[]; logged: string[]; ticks: number };

/** Sounds get ids 1, 2, 3...; sounds loaded by the audio class get 101, 102, 103... */
function output(names: string[], zoom = 0, random = 0, data = wav): TestOutput {
	const played: { id: number; position: CoordsXYZ; rate: number }[] = [];
	const loaded: string[] = [];
	const logged: string[] = [];
	const loudness: { copies: number; volume: number }[] = [];
	return {
		played, loudness, loaded, logged, ticks: 0,
		sounds: () => names.map((name, index) => ({ name, id: index + 1, data })),
		loadSound: base64 => { loaded.push(base64); return 100 + loaded.length; },
		zoom: () => zoom,
		play: (id, position, rate, copies, volume) => { played.push({ id, position, rate }); loudness.push({ copies, volume }); },
		random: () => random,
		tick() { return this.ticks; },
		now: () => 0,
		log: message => { logged.push(message); }
	};
}

const at = { x: 1, y: 2, z: 3 };

/** The audio class with its sounds loaded, as loadFireworkSounds() does in the game. */
function prepared(game: TestOutput): FireworkAudio {
	const audio = new FireworkAudio(game);
	audio.prepare();
	return audio;
}

describe("sound tiers", () => {
	it("puts the burst size presets S, M, L and XL in Small to Huge", () => {
		expect(burstTier(0.5)).toBe(SoundTier.Tiny);
		expect(burstTier(1.5)).toBe(SoundTier.Small);
		expect(burstTier(2.5)).toBe(SoundTier.Medium);
		expect(burstTier(4)).toBe(SoundTier.Large);
		expect(burstTier(5)).toBe(SoundTier.Huge);
		expect(burstTier(10)).toBe(SoundTier.Huge);
	});

	it("launches halfway between the shell's height and its load's size", () => {
		expect(launchTier(55, 1.5)).toBe(SoundTier.Small);
		expect(launchTier(115, 5)).toBe(SoundTier.Huge);
		expect(launchTier(115, 0.5)).toBe(SoundTier.Medium);
		expect(launchTier(20, 0.5)).toBe(SoundTier.Tiny);
		expect(launchTier(95, 2.5)).toBe(SoundTier.Large);
	});

	it("bands zoom levels into near, mid and far", () => {
		expect(zoomBand(-1)).toBe(ZoomBand.Near);
		expect(zoomBand(0)).toBe(ZoomBand.Near);
		expect(zoomBand(1)).toBe(ZoomBand.Mid);
		expect(zoomBand(2)).toBe(ZoomBand.Far);
		expect(zoomBand(3)).toBe(ZoomBand.Far);
	});
});

describe("playback rate", () => {
	it("plays the small end of a tier faster and the big end slower", () => {
		expect(playbackRate(burstLevel(1), SoundTier.Small, 0.5)).toBeCloseTo(1.08);
		expect(playbackRate(burstLevel(1.5), SoundTier.Small, 0.5)).toBeCloseTo(1);
		expect(playbackRate(burstLevel(1.99), SoundTier.Small, 0.5)).toBeCloseTo(0.92, 1);
		expect(playbackRate(burstLevel(4), burstTier(4), 0.5)).toBeLessThan(playbackRate(burstLevel(3.5), burstTier(3.5), 0.5));
	});

	it("adds up to 4% either way at random, and stays between 0.88 and 1.12", () => {
		expect(playbackRate(burstLevel(1.5), SoundTier.Small, 0)).toBeCloseTo(0.96);
		expect(playbackRate(burstLevel(1.5), SoundTier.Small, 1)).toBeCloseTo(1.04);
		for (const size of [0, 0.5, 2, 3, 4.5, 6, 20]) {
			for (const random of [0, 0.5, 1]) {
				const rate = playbackRate(burstLevel(size), burstTier(size), random);
				expect(rate).toBeGreaterThanOrEqual(0.88 - 1e-9);
				expect(rate).toBeLessThanOrEqual(1.12 + 1e-9);
			}
		}
	});

	it("places a launch halfway between its height and its load's size", () => {
		expect(launchLevel(55, 1.5)).toBeCloseTo(1.5);
		expect(launchLevel(95, 1.5)).toBeCloseTo(2.5);
		const rate = playbackRate(launchLevel(115, 0.5), launchTier(115, 0.5), 0.5);
		expect(rate).toBeGreaterThan(0.88);
		expect(rate).toBeLessThan(1.12);
	});
});

describe("preparing the sounds", () => {
	it("makes a muffled Mid and a more muffled but not quieter Far variant of every firework sound, once", () => {
		const game = output(["burstLarge1", "crowdCheer"]);
		const audio = new FireworkAudio(game);

		audio.prepare();
		audio.prepare();

		expect(game.loaded).toHaveLength(2);
		const loudness = (base64: string) => {
			const bytes = base64ToBytes(base64);
			const samples = readSamples(bytes, readWavLayout(bytes)!);
			return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
		};
		expect(loudness(game.loaded[0])).toBeLessThan(loudness(wav) / 2);
		expect(loudness(game.loaded[1])).toBeCloseTo(loudness(game.loaded[0]), 0);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(1);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Mid)).toBe(101);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Far)).toBe(102);
		expect(game.logged).toEqual(["Fireworks: made the far away variants of 1 sound in 0 ms"]);
	});

	it("plays a sound that cannot be filtered as itself in every band", () => {
		const game = output(["launchSmall1"], 2, 0, Buffer.from("not a wav").toString("base64"));
		const audio = prepared(game);

		audio.playShellLaunch(55, 1.5, at);

		expect(game.loaded).toEqual([]);
		expect(game.played).toEqual([{ id: 1, position: at, rate: expect.any(Number) }]);
	});

	it("does nothing without a main view", () => {
		const headless = output(["burstMedium1"]);
		headless.zoom = () => undefined;
		const sounds = vi.spyOn(headless, "sounds");

		new FireworkAudio(headless).prepare();
		new FireworkAudio(headless).playShellBurst(2.5, at);

		expect(sounds).not.toHaveBeenCalled();
		expect(headless.played).toEqual([]);
	});
});

describe("picking a sound", () => {
	it("picks randomly among the sounds of a tier", () => {
		const names = ["burstLarge1", "burstLarge2", "launchLarge1"];
		expect(prepared(output(names, 0, 0)).pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(1);
		expect(prepared(output(names, 0, 0.99)).pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(2);
	});

	it("falls back to the nearest tier, the smaller one first", () => {
		const audio = prepared(output(["burstSmall1", "burstHuge1"]));
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(2);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Medium, ZoomBand.Near)).toBe(1);
		expect(audio.pickSound(FireworkSoundEvent.Launch, SoundTier.Medium, ZoomBand.Near)).toBeUndefined();
	});

	it("ignores loaded sounds that do not follow the naming", () => {
		const game = output(["crowdCheer", "burstMediumNear1"]);
		expect(prepared(game).pickSound(FireworkSoundEvent.Burst, SoundTier.Medium, ZoomBand.Near)).toBeUndefined();
		expect(game.loaded).toEqual([]);
	});
});

describe("playing", () => {
	it("plays a launch and a burst at the given position, in the band of the main view's zoom", () => {
		const game = output(["launchSmall1", "burstHuge1"], 1);
		const audio = prepared(game);

		audio.playShellLaunch(55, 1.5, at);
		audio.playShellBurst(6, at);

		// Mid variants: launchSmall1 -> 101 (Mid) and 102 (Far), burstHuge1 -> 103 (Mid) and 104 (Far).
		// The launch is in the middle of Small, the burst at the big end of Huge; random 0 takes 0.04 off both.
		expect(game.played).toEqual([{ id: 101, position: at, rate: 0.96 }, { id: 103, position: at, rate: 0.88 }]);
	});

	it("plays a crackle sized like a burst, once for all crackles starting in the same tick", () => {
		const game = output(["crackleSmall1", "crackleLarge1"]);
		const audio = prepared(game);
		const elsewhere = { x: 5, y: 6, z: 7 };

		audio.playCrackle(4, at);
		audio.playCrackle(4, elsewhere);
		game.ticks++;
		audio.playCrackle(1.5, elsewhere);

		expect(game.played).toEqual([{ id: 2, position: at, rate: expect.any(Number) }, { id: 1, position: elsewhere, rate: 0.96 }]);
	});

	it("plays a rocket taking off at a rate of 1, give or take the random change, in the band of the zoom", () => {
		const game = output(["rocketLaunch1", "rocketLaunchSmall1", "launchMedium1"], 2, 1);
		const audio = prepared(game);

		audio.playRocketLaunch(at);

		// rocketLaunch1 -> 101 (Mid) and 102 (Far); rocketLaunchSmall1 does not follow the naming.
		expect(game.played).toEqual([{ id: 102, position: at, rate: 1.04 }]);
		expect(audio.pickSound(FireworkSoundEvent.Launch, SoundTier.Medium, ZoomBand.Near)).toBe(3);
	});

	it("plays a screamer's whistle like a rocket, from its own sounds", () => {
		const game = output(["rocketLaunch1", "screamer1", "screamerSmall1"], 0, 0);
		const audio = prepared(game);

		audio.playScreamer(at);

		expect(game.played).toEqual([{ id: 2, position: at, rate: 0.96 }]);
	});

	it("launches comets and sprays as Small or Medium by their height, once per spot and tick", () => {
		expect(smallLaunchLevel(10)).toBe(1);
		expect(smallLaunchLevel(55)).toBeCloseTo(1.5);
		expect(smallLaunchLevel(75)).toBeCloseTo(2.5);
		expect(smallLaunchLevel(200)).toBeLessThan(3);

		const game = output(["launchTiny1", "launchSmall1", "launchMedium1", "launchHuge1"]);
		const audio = prepared(game);
		const elsewhere = { x: 5, y: 6, z: 7 };

		audio.playSmallLaunch(10, at);
		audio.playSmallLaunch(10, at);
		audio.playSmallLaunch(200, elsewhere);
		game.ticks++;
		audio.playSmallLaunch(10, at);

		expect(game.played.map(sound => sound.id)).toEqual([2, 3, 2]);
	});

	it("amplifies bigger fireworks with more copies at full volume, but plays crackles once", () => {
		const game = output(["burstTiny1", "burstHuge1", "crackleLarge1"]);
		const audio = prepared(game);

		audio.playShellBurst(0.5, at);
		audio.playShellBurst(8, at);
		audio.playCrackle(4, at);

		expect(game.loudness[0].volume).toBe(fullVolume);
		expect(game.loudness[1].volume).toBe(fullVolume);
		expect(game.loudness[1].copies).toBeGreaterThan(game.loudness[0].copies);
		expect(game.loudness[2]).toEqual({ copies: 1, volume: fullVolume });
	});

	it("plays a roman candle's pop as a Tiny launch", () => {
		const game = output(["launchTiny1", "launchSmall1"]);
		prepared(game).playTinyLaunch(at);
		expect(game.played.map(sound => sound.id)).toEqual([1]);
	});

	it("plays a fountain once, louder the higher it sprays, and not at all when it sprays nothing", () => {
		const game = output(["fountain1"]);
		const audio = prepared(game);

		audio.playFountain(fountainFullHeight / 2, at);
		audio.playFountain(fountainFullHeight * 2, at);
		audio.playFountain(0, at);

		expect(game.played.map(sound => sound.id)).toEqual([1, 1]);
		expect(game.loudness).toEqual([{ copies: 1, volume: fullVolume / 2 }, { copies: 1, volume: fullVolume }]);
	});

	it("is an error to play a sound before the sounds are loaded", () => {
		expect(() => new FireworkAudio(output(["burstHuge1"])).playShellBurst(6, at)).toThrow("before loadFireworkSounds()");
	});

	it("plays nothing without sounds", () => {
		const silent = output([]);
		prepared(silent).playShellBurst(2.5, at);
		expect(silent.played).toEqual([]);
		expect(silent.logged).toEqual([]);
	});
});
