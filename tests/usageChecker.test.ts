import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/fireworks/parkStorage", () => ({
	defaultColourSequences: () => [],
	deserializeParkState: () => undefined,
	serializeParkState: () => undefined
}));

import { findUsages, onUnsavedEditorStateChanged, removeUsages } from "../src/fireworks/usageChecker";
import { ReferenceKind } from "../src/fireworks/structures/Reference";
import {
	getEditLoad,
	getEditSequence,
	getGroundEffectList,
	getGroundEffectToEdit,
	getLoadList,
	getSequenceList,
	getShotShow,
	setEditLoad,
	setEditSequence,
	setGroundEffectList,
	setGroundEffectToEdit,
	setLoadList,
	setSequenceList,
	setShellList,
	setShotShow
} from "../src/fireworks/persistent";
import { LoadColours } from "../src/fireworks/structures/ColourStructures";
import { Effect, EffectType } from "../src/fireworks/structures/Effect";
import { GroundEffect } from "../src/fireworks/structures/Firework";
import { Load } from "../src/fireworks/structures/Load";
import { Sequence, SequenceEntry, SequenceItemType } from "../src/fireworks/structures/Sequence";
import { ShellLoad } from "../src/fireworks/structures/ShellLoad";
import { Show } from "../src/fireworks/structures/Show";
import { CometFanEffect } from "../src/fireworks/structures/effects/burstEffects/cometFanEffect";
import { createPrecisionBurstItem, PrecisionBurstEffect } from "../src/fireworks/structures/effects/burstEffects/precisionBurstEffect";
import { ShellOfShellsEffect } from "../src/fireworks/structures/effects/burstEffects/shellOfShellsEffect";
import { RocketEffect } from "../src/fireworks/structures/effects/EmitterEffects/rocketEffect";
import { DEFAULT_FAN_SETTINGS, FanLaunchMode } from "../src/fireworks/structures/effects/sequenceEffects/fanEffect";

function resetUsageState(): void {
	setSequenceList([]);
	setShellList([]);
	setGroundEffectList([]);
	setLoadList([]);
	setShotShow([]);
	setEditSequence(undefined);
	setEditLoad(undefined);
	setGroundEffectToEdit(undefined);
}

function precisionBurstWithLoad(loadName: string): PrecisionBurstEffect {
	return new PrecisionBurstEffect([{ ...createPrecisionBurstItem("Load"), loadName }, createPrecisionBurstItem("Comet")]);
}

function shellOfShellsWithLoad(loadName: string): ShellOfShellsEffect {
	return new ShellOfShellsEffect(1, 1, 1, 4, 0, new LoadColours(), [new ShellLoad(loadName, 10)]);
}

function fanOnSites(siteNames: string[], launchMode: FanLaunchMode = FanLaunchMode.MultiSite): CometFanEffect {
	return new CometFanEffect(new LoadColours(), 0, 50, 0.5, 3, 40, { ...DEFAULT_FAN_SETTINGS, launchMode, siteNames });
}

function rocketWithPayloadSequence(sequenceName: string): RocketEffect {
	return new RocketEffect(new LoadColours(), 10, 40, 40, new Effect(EffectType.Sphere, new LoadColours([], sequenceName)));
}

function precisionBurstLoadNames(effect: Effect): string[] {
	return (effect as PrecisionBurstEffect).items.filter(item => item.type === "Load").map(item => item.loadName);
}

afterEach(resetUsageState);

describe("sequence override usage checks", () => {
	it("finds saved and unsaved launch-site overrides and clears them", () => {
		setSequenceList([
			new Sequence("Saved", [new SequenceEntry("Shell", SequenceItemType.Shell, 0, 0, true, undefined, "Tower")])
		]);
		setEditSequence(new Sequence("Editing", [new SequenceEntry("Ground", SequenceItemType.GroundEffect, 0, 0, true, undefined, "Tower")]));

		expect(findUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" })).toHaveLength(2);

		removeUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" });

		expect(getSequenceList()[0].items[0].positionOverride).toBe("");
		expect(findUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" })).toHaveLength(0);
	});

	it("finds saved and unsaved colour-sequence overrides and clears them", () => {
		const savedEntry = new SequenceEntry("Shell", SequenceItemType.Shell);
		savedEntry.colourOverrideMode = "colour sequence";
		savedEntry.colourOverrideSequenceName = "Festival";
		setSequenceList([new Sequence("Saved", [savedEntry])]);

		const editingEntry = new SequenceEntry("Ground", SequenceItemType.GroundEffect);
		editingEntry.colourOverrideMode = "colour sequence";
		editingEntry.colourOverrideSequenceName = "Festival";
		setEditSequence(new Sequence("Editing", [editingEntry]));

		expect(findUsages({ kind: ReferenceKind.ColourSequence, name: "Festival" })).toHaveLength(2);

		removeUsages({ kind: ReferenceKind.ColourSequence, name: "Festival" });

		for (const sequence of [...getSequenceList()]) {
			expect(sequence.items[0].colourOverrideMode).toBe("manual");
			expect(sequence.items[0].colourOverrideSequenceName).toBe("");
		}
		expect(findUsages({ kind: ReferenceKind.ColourSequence, name: "Festival" })).toHaveLength(0);
	});
});

describe("load usage checks", () => {
	it("finds Precision Burst loads and Shell of Shells sub-loads in loads, support effects and unsaved editors", () => {
		setLoadList([new Load([precisionBurstWithLoad("Core")], "Carrier"), new Load([], "Core")]);
		setGroundEffectList([new GroundEffect([shellOfShellsWithLoad("Core")], "Mine", "Tower")]);
		setEditLoad(new Load([precisionBurstWithLoad("Core")], "Draft"));
		setGroundEffectToEdit(new GroundEffect([shellOfShellsWithLoad("Core")], "Draft mine", "Tower"));

		const usages = findUsages({ kind: ReferenceKind.Load, name: "Core" });

		expect(usages).toContainEqual({ kind: "load", name: "Carrier", detail: "Precision Burst load" });
		expect(usages).toContainEqual({ kind: "groundEffect", name: "Mine", detail: "Shell of Shells sub-load" });
		expect(usages.filter(usage => usage.kind === "unsavedEditor")).toHaveLength(2);
		expect(findUsages({ kind: ReferenceKind.Load, name: "Other" })).toHaveLength(0);
	});

	it("clears the references on a cascade and keeps the items that held them", () => {
		setLoadList([new Load([precisionBurstWithLoad("Core")], "Carrier"), new Load([], "Core")]);
		setGroundEffectList([new GroundEffect([shellOfShellsWithLoad("Core")], "Mine", "Tower")]);
		setEditLoad(new Load([precisionBurstWithLoad("Core")], "Draft"));

		removeUsages({ kind: ReferenceKind.Load, name: "Core" });

		const carrier = getLoadList().find(load => load.name === "Carrier")!;
		expect(precisionBurstLoadNames(carrier.effects[0])).toEqual([""]);
		expect((carrier.effects[0] as PrecisionBurstEffect).items).toHaveLength(2);
		expect((getGroundEffectList()[0].effects[0] as ShellOfShellsEffect).subLoads).toHaveLength(0);
		expect(precisionBurstLoadNames(getEditLoad()!.effects[0])).toEqual([""]);
		expect(findUsages({ kind: ReferenceKind.Load, name: "Core" })).toHaveLength(0);
	});
});

describe("launch site usage checks", () => {
	it("finds multi-site fan effects and show locations", () => {
		setGroundEffectList([new GroundEffect([fanOnSites(["Left", "Tower"])], "Fan", "Left")]);
		setLoadList([new Load([fanOnSites(["Tower"], FanLaunchMode.OneSite)], "Single site fan")]);
		setShotShow([new Show("Evening", "Main", true, "", "", undefined, false, 0, "Tower", true)]);

		const usages = findUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" });

		expect(usages).toContainEqual({ kind: "groundEffect", name: "Fan", detail: "fan effect launch site" });
		expect(usages).toContainEqual({ kind: "show", name: "Evening", detail: "news message location" });
		expect(usages).toHaveLength(2);
	});

	it("drops the site from fan effects and shows on a cascade", () => {
		setGroundEffectList([new GroundEffect([fanOnSites(["Left", "Tower", "Right"])], "Fan", "Left")]);
		setShotShow([new Show("Evening", "Main", true, "", "", undefined, false, 0, "Tower", true)]);
		setEditLoad(new Load([fanOnSites(["Tower"])], "Draft"));

		removeUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" });

		expect((getGroundEffectList()[0].effects[0] as CometFanEffect).siteNames).toEqual(["Left", "Right"]);
		expect(getShotShow()[0].launchTerrain).toBeUndefined();
		expect(getShotShow()[0].enabled).toBe(true);
		expect((getEditLoad()!.effects[0] as CometFanEffect).siteNames).toEqual([]);
		expect(findUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" })).toHaveLength(0);
	});

	it("also cleans the site from the kept list of a fan that is not in multi-site mode", () => {
		setLoadList([new Load([fanOnSites(["Left", "Tower"], FanLaunchMode.OneSite)], "Single site fan")]);

		expect(findUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" })).toHaveLength(0);
		removeUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" });

		expect((getLoadList()[0].effects[0] as CometFanEffect).siteNames).toEqual(["Left"]);
	});
});

describe("colour sequence usage checks", () => {
	it("finds support effects and rocket payloads", () => {
		setGroundEffectList([
			new GroundEffect([new Effect(EffectType.Spray, new LoadColours([], "Festival"))], "Coloured", "Tower"),
			new GroundEffect([rocketWithPayloadSequence("Festival")], "Rocket", "Tower"),
			new GroundEffect([rocketWithPayloadSequence("Other")], "Unrelated", "Tower")
		]);
		setGroundEffectToEdit(new GroundEffect([rocketWithPayloadSequence("Festival")], "Draft", "Tower"));

		const usages = findUsages({ kind: ReferenceKind.ColourSequence, name: "Festival" });

		expect(usages).toContainEqual({ kind: "groundEffect", name: "Coloured" });
		expect(usages).toContainEqual({ kind: "groundEffect", name: "Rocket" });
		expect(usages.filter(usage => usage.kind === "unsavedEditor")).toHaveLength(1);
		expect(usages).toHaveLength(3);
	});

	it("clears the colour sequence of a rocket payload on a cascade and keeps the rocket", () => {
		const saved = rocketWithPayloadSequence("Festival");
		setGroundEffectList([new GroundEffect([saved], "Rocket", "Tower")]);
		setGroundEffectToEdit(new GroundEffect([rocketWithPayloadSequence("Festival")], "Draft", "Tower"));

		removeUsages({ kind: ReferenceKind.ColourSequence, name: "Festival" });

		const rocket = getGroundEffectList()[0].effects[0] as RocketEffect;
		expect(rocket.payload!.colours.sequenceName).toBe("");
		expect(saved.payload!.colours.sequenceName).toBe("Festival");
		expect((getGroundEffectToEdit()!.effects[0] as RocketEffect).payload!.colours.sequenceName).toBe("");
		expect(findUsages({ kind: ReferenceKind.ColourSequence, name: "Festival" })).toHaveLength(0);
	});
});

describe("unsaved editor notifications", () => {
	it("tells listeners after every cascading removal", () => {
		const listener = vi.fn();
		onUnsavedEditorStateChanged(listener);

		removeUsages({ kind: ReferenceKind.Load, name: "Core" });
		removeUsages({ kind: ReferenceKind.LaunchSite, name: "Tower" });
		removeUsages({ kind: ReferenceKind.ColourSequence, name: "Festival" });

		expect(listener).toHaveBeenCalledTimes(3);
	});
});

describe("removing a deleted item from sequences", () => {
	afterEach(resetUsageState);

	const shell = (name: string, delay: number) => new SequenceEntry(name, SequenceItemType.Shell, delay);
	const timesOf = (name: string) => getSequenceList().filter(seq => seq.name === name)[0].items.map(entry => [entry.itemName, entry.cumulativeTimeTillLight]);

	it("keeps the absolute times of the remaining entries, leaving a gap", () => {
		setSequenceList([new Sequence("Main", [shell("A", 10), shell("B", 20), shell("C", 15), shell("B", 5), shell("D", 40)])]);

		removeUsages({ kind: ReferenceKind.Shell, name: "B" });

		expect(timesOf("Main")).toEqual([["A", 10], ["C", 45], ["D", 90]]);
	});

	it("keeps the times when the first or the last entry is removed", () => {
		setSequenceList([new Sequence("Main", [shell("B", 10), shell("A", 20), shell("B", 15)])]);

		removeUsages({ kind: ReferenceKind.Shell, name: "B" });

		expect(timesOf("Main")).toEqual([["A", 30]]);
	});

	it("keeps the time of an entry that followed the end of a removed nested sequence", () => {
		const nested = new SequenceEntry("Inner", SequenceItemType.Sequence, 10, 0, true);
		setSequenceList([
			new Sequence("Inner", [shell("X", 0), shell("Y", 50)]),
			new Sequence("Main", [shell("A", 5), nested, shell("C", 20)])
		]);

		removeUsages({ kind: ReferenceKind.Sequence, name: "Inner" });

		expect(timesOf("Main")).toEqual([["A", 5], ["C", 85]]);
	});

	it("does the same in the sequence that is open in the editor", () => {
		setEditSequence(new Sequence("Draft", [shell("A", 10), shell("B", 20), shell("C", 15)]));

		removeUsages({ kind: ReferenceKind.Shell, name: "B" });

		expect(getEditSequence()!.items.map(entry => [entry.itemName, entry.cumulativeTimeTillLight])).toEqual([["A", 10], ["C", 45]]);
	});
});
