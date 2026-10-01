import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/fireworks/parkStorage", () => ({
	defaultColourSequences: () => [],
	deserializeParkState: () => undefined,
	serializeParkState: () => undefined
}));

import {
	findColourSequenceUsages,
	findLaunchSiteUsages,
	removeColourSequenceUsages,
	removeLaunchSiteUsages
} from "../src/fireworks/usageChecker";
import {
	getSequenceList,
	setEditSequence,
	setGroundEffectList,
	setLoadList,
	setSequenceList,
	setShellList
} from "../src/fireworks/persistent";
import { Sequence, SequenceEntry, SequenceItemType } from "../src/fireworks/structures/Sequence";

function resetUsageState(): void {
	setSequenceList([]);
	setShellList([]);
	setGroundEffectList([]);
	setLoadList([]);
	setEditSequence(undefined);
}

afterEach(resetUsageState);

describe("sequence override usage checks", () => {
	it("finds saved and unsaved launch-site overrides and clears them", () => {
		setSequenceList([
			new Sequence("Saved", [new SequenceEntry("Shell", SequenceItemType.Shell, 0, 0, true, undefined, "Tower")])
		]);
		setEditSequence(new Sequence("Editing", [new SequenceEntry("Ground", SequenceItemType.GroundEffect, 0, 0, true, undefined, "Tower")]));

		expect(findLaunchSiteUsages("Tower")).toHaveLength(2);

		removeLaunchSiteUsages("Tower");

		expect(getSequenceList()[0].items[0].positionOverride).toBe("");
		expect(findLaunchSiteUsages("Tower")).toHaveLength(0);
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

		expect(findColourSequenceUsages("Festival")).toHaveLength(2);

		removeColourSequenceUsages("Festival");

		for (const sequence of [...getSequenceList()]) {
			expect(sequence.items[0].colourOverrideMode).toBe("manual");
			expect(sequence.items[0].colourOverrideSequenceName).toBe("");
		}
		expect(findColourSequenceUsages("Festival")).toHaveLength(0);
	});
});
