import { describe, expect, it } from "vitest";
import { findIndexByName, nextFreeName, readName } from "../src/fireworks/naming";
import { Sequence } from "../src/fireworks/structures/Sequence";
import { Show } from "../src/fireworks/structures/Show";

describe("nextFreeName", () => {
	it("starts at 1 and skips names in use", () => {
		expect(nextFreeName("Load", [])).toBe("Load 1");
		expect(nextFreeName("Load", ["Load 1", "Load 2"])).toBe("Load 3");
	});

	it("fills a gap instead of reusing an existing name", () => {
		expect(nextFreeName("Load", ["Load 2"])).toBe("Load 1");
		expect(nextFreeName("Load", ["Load 1", "Load 3"])).toBe("Load 2");
		expect(nextFreeName("S.E.", ["S.E. 1", "Load 2"])).toBe("S.E. 2");
	});
});

describe("findIndexByName", () => {
	const items = [{ name: "A" }, { name: "B" }];

	it("finds the item wherever it sits in the list", () => {
		expect(findIndexByName(items, "B")).toBe(1);
		expect(findIndexByName([{ name: "B" }], "B")).toBe(0);
	});

	it("reports a missing or absent name", () => {
		expect(findIndexByName(items, "C")).toBe(-1);
		expect(findIndexByName(items, undefined)).toBe(-1);
		expect(findIndexByName(items, "")).toBe(-1);
	});
});

describe("readName", () => {
	it("trims a stored name once, and reads a missing one as empty", () => {
		expect(readName("  Finale ")).toBe("Finale");
		expect(readName(undefined)).toBe("");
		expect(readName(null)).toBe("");
		expect(readName(7)).toBe("7");
	});
});

describe("names read from stored data", () => {
	it("are trimmed, so they match the names they refer to", () => {
		const sequence = Sequence.fromParkData({
			name: " Main ",
			items: [{ itemName: " Finale ", itemType: "sequence", timeTillLight: 0, positionOverride: " Tower ", colourOverrideSequenceName: " Festival " }]
		});
		expect(sequence.name).toBe("Main");
		expect(sequence.items[0].itemName).toBe("Finale");
		expect(sequence.items[0].positionOverride).toBe("Tower");
		expect(sequence.items[0].colourOverrideSequenceName).toBe("Festival");

		const show = Show.fromParkData({ name: " Evening ", sequence: " Main ", launchTerrain: "  " });
		expect(show.name).toBe("Evening");
		expect(show.sequence).toBe("Main");
		expect(show.launchTerrain).toBeUndefined();
	});
});
