import { describe, expect, it, vi } from "vitest";
import { AudioOutput, burstTier, FireworkAudio, FireworkSoundEvent, launchTier, SoundTier, ZoomBand, zoomBand } from "../src/audio/fireworkAudio";

function output(names: string[], zoom = 0, random = 0): AudioOutput & { played: { id: number; position: CoordsXYZ }[] } {
	const played: { id: number; position: CoordsXYZ }[] = [];
	return {
		played,
		sounds: () => names.map((name, index) => ({ name, id: index + 1 })),
		zoom: () => zoom,
		play: (id, position) => { played.push({ id, position }); },
		random: () => random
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

describe("picking a sound", () => {
	it("picks randomly among the sounds of the exact tier and band", () => {
		const names = ["burstLargeNear1", "burstLargeNear2", "burstLargeFar1", "launchLargeNear1"];
		expect(new FireworkAudio(output(names, 0, 0)).pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(1);
		expect(new FireworkAudio(output(names, 0, 0.99)).pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(2);
	});

	it("falls back to the nearest band, then to the nearest tier", () => {
		const audio = new FireworkAudio(output(["burstLargeFar1", "burstSmallNear1", "burstHugeNear1"]));
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(1);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Medium, ZoomBand.Near)).toBe(2);
		expect(audio.pickSound(FireworkSoundEvent.Launch, SoundTier.Medium, ZoomBand.Near)).toBeUndefined();
	});

	it("ignores loaded sounds that do not follow the naming", () => {
		expect(new FireworkAudio(output(["crowdCheer", "burstMediumNearby"])).pickSound(FireworkSoundEvent.Burst, SoundTier.Medium, ZoomBand.Near)).toBeUndefined();
	});
});

describe("playing", () => {
	it("plays a launch and a burst at the given position, picked by the main view's zoom", () => {
		const game = output(["launchSmallMid1", "launchSmallNear1", "burstHugeMid1"], 1);
		const audio = new FireworkAudio(game);

		audio.playShellLaunch(55, 1.5, at);
		audio.playShellBurst(6, at);

		expect(game.played).toEqual([{ id: 1, position: at }, { id: 3, position: at }]);
	});

	it("plays nothing without sounds, and nothing without a main view", () => {
		const silent = output([], 0);
		new FireworkAudio(silent).playShellBurst(2.5, at);
		expect(silent.played).toEqual([]);

		const headless = output(["burstMediumNear1"]);
		headless.zoom = () => undefined;
		const sounds = vi.spyOn(headless, "sounds");
		new FireworkAudio(headless).playShellBurst(2.5, at);
		expect(headless.played).toEqual([]);
		expect(sounds).not.toHaveBeenCalled();
	});
});
