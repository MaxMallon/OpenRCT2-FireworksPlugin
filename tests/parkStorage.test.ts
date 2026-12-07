import { describe, expect, it, vi } from "vitest";
import { Colour } from "openrct2-flexui";
import { defaultColourSequences, deserializeParkState, serializeParkState } from "../src/fireworks/parkStorage";
import { ColourOverrideSlot, ColourSequence } from "../src/fireworks/structures/ColourStructures";
import { CrackleEffect } from "../src/fireworks/structures/effects/EmitterEffects/crackleEffect";
import { TrailEffect } from "../src/fireworks/structures/effects/EmitterEffects/trailEffect";
import { CometEffect } from "../src/fireworks/structures/effects/burstEffects/cometEffect";
import { CometFanEffect } from "../src/fireworks/structures/effects/burstEffects/cometFanEffect";
import { PalmEffect } from "../src/fireworks/structures/effects/burstEffects/palmEffect";
import { PrecisionBurstEffect } from "../src/fireworks/structures/effects/burstEffects/precisionBurstEffect";
import { RingEffect } from "../src/fireworks/structures/effects/burstEffects/ringEffect";
import { UnknownEffect } from "../src/fireworks/structures/effects/unknownEffect";
import { GroundEffect, Shell, ShotHeadType } from "../src/fireworks/structures/Firework";
import { LaunchSite } from "../src/fireworks/structures/LaunchSite";
import { Load } from "../src/fireworks/structures/Load";
import { Sequence, SequenceEntry, SequenceItemType } from "../src/fireworks/structures/Sequence";
import { ShellLoad } from "../src/fireworks/structures/ShellLoad";
import { Show, ShowTriggerKind } from "../src/fireworks/structures/Show";

vi.mock("../src/fireworks/persistent", () => ({
	GetConfiguredColourSequence: () => undefined,
	GetGroundEffectByName: () => undefined,
	GetLoadByName: () => undefined,
	GetShellByName: () => undefined,
	loadMap: new Map()
}));

describe("park state persistence", () => {
	it("does not treat legacy default-only data as user-defined fireworks", () => {
		const serializeState = (
			launchSites: LaunchSite[],
			colourSequences: ColourSequence[] = defaultColourSequences()
		) => serializeParkState({
			launchSites,
			loadMap: new Map(),
			shellMap: new Map(),
			groundEffectMap: new Map(),
			sequenceMap: new Map(),
			shotShowMap: new Map(),
			colourSequences,
			playback: {
				ticks: 0,
				fireworkEffectsActive: false,
				interruptWhenTooManyParticles: true,
				players: []
			}
		});
		const readDefinedDataFlag = (serialized: string): boolean | undefined => {
			let hasDefinedData: boolean | undefined;
			deserializeParkState(serialized, {
				setLaunchSites: () => {},
				setLoadMap: () => {},
				setShellMap: () => {},
				setGroundEffectMap: () => {},
				setSequenceMap: () => {},
				setShotShowMap: () => {},
				setColourSequences: () => {},
				resetTransientState: () => {},
				onPluginVersionLoaded: (_version, hasData) => { hasDefinedData = hasData; }
			});
			return hasDefinedData;
		};

		expect(readDefinedDataFlag(serializeState([]))).toBe(false);
		expect(readDefinedDataFlag(serializeState([
			new LaunchSite("Site", { x: 1, y: 2, z: 3 }, undefined)
		]))).toBe(true);
		expect(readDefinedDataFlag(serializeState([], [
			new ColourSequence("Custom", [Colour.BrightRed])
		]))).toBe(true);
	});

	it("round-trips effects, nested timing, and sequence colour overrides", () => {
		const futureEffectData = {
			className: "FutureEffect",
			typeName: "FutureEffect",
			customSetting: { spread: 7 }
		};
		const mainLoad = new Load([
			new CrackleEffect(3, 2, 1, 4, Colour.BrightRed, 5),
			new UnknownEffect("FutureEffect", futureEffectData)
		], "Main load");
		const launchSite = new LaunchSite("Test Site", { x: 10, y: 20, z: 3 }, undefined);
		const shell = new Shell(
			"Test Shell",
			new ShellLoad(mainLoad.name, 30),
			[],
			ShotHeadType.Small,
			true,
			0.75,
			4,
			launchSite.name
		);
		shell.trailLength = 23;
		const groundEffect = new GroundEffect(
			[new UnknownEffect("FutureEffect", futureEffectData)],
			"Test Ground Effect",
			launchSite.name
		);
		const nested = new Sequence("Nested", [
			new SequenceEntry(shell.name, SequenceItemType.Shell, 12)
		]);
		const main = new Sequence("Main", [
			new SequenceEntry(nested.name, SequenceItemType.Sequence, 5),
			new SequenceEntry(
				shell.name,
				SequenceItemType.Shell,
				3,
				0,
				true,
				undefined,
				launchSite.name,
				[new ColourOverrideSlot(Colour.BrightRed, true, true, 2)]
			)
		]);
		const sequences = new Map([[nested.name, nested], [main.name, main]]);
		for (const sequence of sequences.values()) {
			sequence.recalculateCumulativeTimes(0, name => sequences.get(name));
		}
		const show = new Show("Test Show", main.name, true, "Soon", "Now", {
			kind: ShowTriggerKind.RealTimeInterval,
			intervalMinutes: 5
		}, false, 0, undefined, true);
		const playback = {
			ticks: 0,
			fireworkEffectsActive: false,
			interruptWhenTooManyParticles: true,
			players: []
		};
		const serialized = serializeParkState({
			launchSites: [launchSite],
			loadMap: new Map([[mainLoad.name, mainLoad]]),
			shellMap: new Map([[shell.name, shell]]),
			groundEffectMap: new Map([[groundEffect.name, groundEffect]]),
			sequenceMap: sequences,
			shotShowMap: new Map([[show.name, show]]),
			colourSequences: [new ColourSequence("Festival", [Colour.BrightRed, Colour.BrightBlue])],
			playback
		});

		let restoredLaunchSites: LaunchSite[] = [];
		let restoredLoads = new Map<string, Load>();
		let restoredShells = new Map<string, Shell>();
		let restoredGroundEffects = new Map<string, GroundEffect>();
		let restoredSequences = new Map<string, Sequence>();
		let restoredShows = new Map<string, Show>();
		let restoredColourSequences: ColourSequence[] = [];
		let restoredPlayback: typeof playback | undefined;

		const loaded = deserializeParkState(serialized, {
			setLaunchSites: value => { restoredLaunchSites = value; },
			setLoadMap: value => { restoredLoads = value; },
			setShellMap: value => { restoredShells = value; },
			setGroundEffectMap: value => { restoredGroundEffects = value; },
			setSequenceMap: value => { restoredSequences = value; },
			setShotShowMap: value => { restoredShows = value; },
			setColourSequences: value => { restoredColourSequences = value; },
			resetTransientState: () => {},
			restorePlaybackState: value => { restoredPlayback = value; }
		});

		expect(loaded).toBe(true);
		expect(restoredLaunchSites[0].position).toEqual({ x: 10, y: 20, z: 3 });
		expect(restoredLoads.get("Main load")?.effects[0]).toBeInstanceOf(CrackleEffect);
		expect(restoredLoads.get("Main load")?.effects[0].className).toBe("CrackleEffect");
		expect(restoredLoads.get("Main load")?.effects[1].toParkData()).toEqual(futureEffectData);
		expect(restoredShells.get("Test Shell")?.load.loadName).toBe("Main load");
		expect(restoredShells.get("Test Shell")?.trailLength).toBe(23);
		expect(restoredGroundEffects.get("Test Ground Effect")?.effects[0].toParkData()).toEqual(futureEffectData);
		expect(restoredSequences.get("Main")?.items[1].cumulativeTimeTillLight).toBe(20);
		expect(restoredSequences.get("Main")?.items[1].colourOverrides[0]).toMatchObject({
			colour: Colour.BrightRed,
			overridable: true,
			enabled: true,
			index: 2
		});
		expect(restoredShows.get("Test Show")?.trigger).toEqual({
			kind: ShowTriggerKind.RealTimeInterval,
			intervalMinutes: 5
		});
		expect(restoredColourSequences[0].name).toBe("Festival");
		expect(restoredPlayback).toEqual(playback);
	});

	it("round-trips trail lengths and defaults missing legacy values to 40", () => {
		const comet = CometEffect.fromParkData({ trailLength: 24 });
		const cometFan = CometFanEffect.fromParkData({ trailLength: 25 });
		const palm = PalmEffect.fromParkData({ trailLength: 26 });
		const ring = RingEffect.fromParkData({ trailLength: 27 });
		const precisionBurst = PrecisionBurstEffect.fromParkData({ items: [{ type: "Comet", trailLength: 28 }] });

		expect(CometEffect.fromParkData(comet.toParkData()).trailLength).toBe(24);
		expect(CometFanEffect.fromParkData(cometFan.toParkData()).trailLength).toBe(25);
		expect(PalmEffect.fromParkData(palm.toParkData()).trailLength).toBe(26);
		expect(RingEffect.fromParkData(ring.toParkData()).trailLength).toBe(27);
		expect(PrecisionBurstEffect.fromParkData(precisionBurst.toParkData()).items[0].trailLength).toBe(28);
		expect(TrailEffect.fromParkData(TrailEffect.fromParkData({ trailLength: 29 }).toParkData()).trailLength).toBe(29);

		expect(CometEffect.fromParkData({}).trailLength).toBe(40);
		expect(CometFanEffect.fromParkData({}).trailLength).toBe(40);
		expect(PalmEffect.fromParkData({}).trailLength).toBe(40);
		expect(RingEffect.fromParkData({}).trailLength).toBe(40);
		expect(PrecisionBurstEffect.fromParkData({ items: [{ type: "Comet" }] }).items[0].trailLength).toBe(40);
		expect(TrailEffect.fromParkData({}).trailLength).toBe(40);

		const legacyShell = new Shell("Legacy Shell", new ShellLoad("", ShellLoad.explodeAtEnd));
		const legacyShellData = { ...legacyShell.toParkData() };
		delete legacyShellData.trailLength;
		expect(Shell.fromParkData(legacyShellData, () => comet).trailLength).toBe(40);
	});
});