import { describe, expect, it } from "vitest";
import { findIndexByName, nextFreeName } from "../src/fireworks/naming";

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
