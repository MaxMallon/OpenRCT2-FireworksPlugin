import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decodeEffect, defaultColourSequences, deserializeParkState, serializeParkState, UndecodedParkItems } from "../src/fireworks/parkStorage";
import type { PlaybackState } from "../src/fireworks/parkStorage";
import { UnknownEffect } from "../src/fireworks/structures/effects/unknownEffect";
import { StarEffect } from "../src/fireworks/structures/effects/burstEffects/starEffect";
import { CrackleEffect } from "../src/fireworks/structures/effects/EmitterEffects/crackleEffect";
import { LaunchSite } from "../src/fireworks/structures/LaunchSite";
import { Load } from "../src/fireworks/structures/Load";
import { Sequence } from "../src/fireworks/structures/Sequence";

vi.mock("../src/fireworks/persistent", () => ({
	GetConfiguredColourSequence: () => undefined,
	GetGroundEffectByName: () => undefined,
	GetLoadByName: () => undefined,
	GetShellByName: () => undefined,
	loadMap: new Map()
}));

vi.mock("../src/img/images", () => ({
	GetColouredEffectSprite: () => 0,
	sprite: () => "",
	customImageFor: () => 0
}));

interface Loaded {
	launchSites: LaunchSite[];
	loads: Map<string, Load>;
	sequences: Map<string, Sequence>;
	undecoded: UndecodedParkItems;
	playback?: PlaybackState;
	editorsRestored: boolean;
}

function load(raw: unknown, restorePlaybackState?: (playback: PlaybackState) => void): { ok: boolean; loaded: Loaded } {
	const loaded: Loaded = { launchSites: [], loads: new Map(), sequences: new Map(), undecoded: {}, editorsRestored: false };
	const ok = deserializeParkState(JSON.stringify(raw), {
		setLaunchSites: value => { loaded.launchSites = value; },
		setLoadMap: value => { loaded.loads = value; },
		setShellMap: () => {},
		setGroundEffectMap: () => {},
		setSequenceMap: value => { loaded.sequences = value; },
		setShotShowMap: () => {},
		setColourSequences: () => {},
		resetTransientState: () => {},
		setUndecodedItems: value => { loaded.undecoded = value; },
		restorePlaybackState: restorePlaybackState ?? (playback => { loaded.playback = playback; }),
		restoreEditorState: () => { loaded.editorsRestored = true; }
	});
	return { ok, loaded };
}

// Stands for stored data of a known effect type that its decoder cannot rebuild.
const brokenEffect = { className: "StarEffect", size: 3, marker: "keep me" };

describe("park state decoding robustness", () => {
	beforeEach(() => {
		vi.spyOn(console, "log").mockImplementation(() => {});
		vi.spyOn(StarEffect, "fromParkData").mockImplementation(() => { throw new Error("cannot rebuild"); });
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("keeps an effect that cannot be decoded as an unknown effect that stores it back unchanged", () => {
		const effect = decodeEffect(brokenEffect);

		expect(effect).toBeInstanceOf(UnknownEffect);
		expect(effect.toParkData()).toEqual(brokenEffect);
		expect(decodeEffect(null)).toBeInstanceOf(UnknownEffect);
	});

	it("loads the rest of a park when single items cannot be decoded and keeps those for the next save", () => {
		const badSequence = { className: "Sequence", name: "bad", items: "nonsense" };
		const { ok, loaded } = load({
			version: "1.0",
			launchSites: [{ name: "pad", position: { x: 1, y: 2, z: 3 } }],
			loadList: [{ name: "mixed", effects: [brokenEffect, { className: "CrackleEffect" }] }],
			shellList: {},
			sequenceList: [badSequence, { className: "Sequence", name: "good", items: [] }],
			playback: { ticks: 5, fireworkEffectsActive: false, interruptWhenTooManyParticles: true, players: [] }
		});

		expect(ok).toBe(true);
		expect(loaded.launchSites.map(site => site.name)).toEqual(["pad"]);
		expect(loaded.loads.get("mixed")!.effects).toHaveLength(2);
		expect(loaded.loads.get("mixed")!.effects[0]).toBeInstanceOf(UnknownEffect);
		expect(loaded.loads.get("mixed")!.effects[1]).toBeInstanceOf(CrackleEffect);
		expect([...loaded.sequences.keys()]).toEqual(["good"]);
		expect(loaded.undecoded).toEqual({ sequenceList: [badSequence] });
		expect(loaded.playback!.ticks).toBe(5);
		expect(loaded.editorsRestored).toBe(true);

		const stored = JSON.parse(serializeParkState({
			launchSites: loaded.launchSites,
			loadMap: loaded.loads,
			shellMap: new Map(),
			groundEffectMap: new Map(),
			sequenceMap: loaded.sequences,
			shotShowMap: new Map(),
			colourSequences: defaultColourSequences(),
			playback: loaded.playback!,
			undecoded: loaded.undecoded
		}));
		expect(stored.sequenceList.map((sequence: any) => sequence.name)).toEqual(["good", "bad"]);
		expect(stored.sequenceList[1]).toEqual(badSequence);
		expect(stored.loadList[0].effects[0]).toEqual(brokenEffect);
	});

	it("loads stored data without playback state as not playing", () => {
		const { ok, loaded } = load({ version: "1.0", launchSites: [{ name: "pad", position: { x: 1, y: 2, z: 3 } }] });

		expect(ok).toBe(true);
		expect(loaded.playback).toEqual({ ticks: 0, fireworkEffectsActive: false, interruptWhenTooManyParticles: true, players: [] });
	});

	it("keeps the definitions and still restores editor drafts when restoring playback fails", () => {
		const { ok, loaded } = load(
			{ version: "1.0", launchSites: [{ name: "pad", position: { x: 1, y: 2, z: 3 } }], playback: { ticks: 1 } },
			() => { throw new Error("boom"); }
		);

		expect(ok).toBe(true);
		expect(loaded.launchSites).toHaveLength(1);
		expect(loaded.editorsRestored).toBe(true);
	});
});
