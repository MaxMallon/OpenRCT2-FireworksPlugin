import { describe, expect, it, vi } from "vitest";
import { AudioOutput, burstTier, FireworkAudio, FireworkSoundEvent, launchTier, SoundTier, ZoomBand, zoomBand } from "../src/audio/fireworkAudio";
import { base64ToBytes, readSamples, readWavLayout } from "../src/audio/wav";
import { makeWav } from "./wavFixtures";

/** A short .wav with a lot of high frequencies, so its muffled variants are clearly quieter. */
const wav = makeWav(Array.from({ length: 2000 }, (_, index) => (index % 2 === 0 ? 10000 : -10000))).toString("base64");

type TestOutput = AudioOutput & { played: { id: number; position: CoordsXYZ }[]; loaded: string[]; logged: string[] };

/** Sounds get ids 1, 2, 3...; sounds loaded by the audio class get 101, 102, 103... */
function output(names: string[], zoom = 0, random = 0, data = wav): TestOutput {
	const played: { id: number; position: CoordsXYZ }[] = [];
	const loaded: string[] = [];
	const logged: string[] = [];
	return {
		played, loaded, logged,
		sounds: () => names.map((name, index) => ({ name, id: index + 1, data })),
		loadSound: base64 => { loaded.push(base64); return 100 + loaded.length; },
		zoom: () => zoom,
		play: (id, position) => { played.push({ id, position }); },
		random: () => random,
		now: () => 0,
		log: message => { logged.push(message); }
	};
}

const at = { x: 1, y: 2, z: 3 };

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

describe("preparing the sounds", () => {
	it("makes a muffled Mid and a more muffled Far variant of every firework sound, once", () => {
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
		expect(loudness(game.loaded[1])).toBeLessThan(loudness(game.loaded[0]));
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(1);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Mid)).toBe(101);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Far)).toBe(102);
		expect(game.logged).toEqual(["Fireworks: made the far away variants of 1 sound in 0 ms"]);
	});

	it("plays a sound that cannot be filtered as itself in every band", () => {
		const game = output(["launchSmall1"], 2, 0, Buffer.from("not a wav").toString("base64"));
		const audio = new FireworkAudio(game);

		audio.playShellLaunch(55, 1.5, at);

		expect(game.loaded).toEqual([]);
		expect(game.played).toEqual([{ id: 1, position: at }]);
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
		expect(new FireworkAudio(output(names, 0, 0)).pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(1);
		expect(new FireworkAudio(output(names, 0, 0.99)).pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(2);
	});

	it("falls back to the nearest tier, the smaller one first", () => {
		const audio = new FireworkAudio(output(["burstSmall1", "burstHuge1"]));
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(2);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Medium, ZoomBand.Near)).toBe(1);
		expect(audio.pickSound(FireworkSoundEvent.Launch, SoundTier.Medium, ZoomBand.Near)).toBeUndefined();
	});

	it("ignores loaded sounds that do not follow the naming", () => {
		const game = output(["crowdCheer", "burstMediumNear1"]);
		expect(new FireworkAudio(game).pickSound(FireworkSoundEvent.Burst, SoundTier.Medium, ZoomBand.Near)).toBeUndefined();
		expect(game.loaded).toEqual([]);
	});
});

describe("playing", () => {
	it("plays a launch and a burst at the given position, in the band of the main view's zoom", () => {
		const game = output(["launchSmall1", "burstHuge1"], 1);
		const audio = new FireworkAudio(game);

		audio.playShellLaunch(55, 1.5, at);
		audio.playShellBurst(6, at);

		// Mid variants: launchSmall1 -> 101 (Mid) and 102 (Far), burstHuge1 -> 103 (Mid) and 104 (Far)
		expect(game.played).toEqual([{ id: 101, position: at }, { id: 103, position: at }]);
	});

	it("plays nothing without sounds", () => {
		const silent = output([]);
		new FireworkAudio(silent).playShellBurst(2.5, at);
		expect(silent.played).toEqual([]);
		expect(silent.logged).toEqual([]);
	});
});
