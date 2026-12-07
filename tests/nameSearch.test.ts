import { describe, expect, it } from "vitest";
import { createNameSearch } from "../src/fireworks/naming";

describe("name search", () => {
	it("matches a case-insensitive substring anywhere in the name", () => {
		const matches = createNameSearch("  BaLl  ");
		expect(matches("big_ball_4")).toBe(true);
		expect(matches("balloon")).toBe(true);
		expect(matches("fireball")).toBe(true);
		expect(matches("big_bell_4")).toBe(false);
		expect(createNameSearch("all")("balloon")).toBe(true);
	});

	it("matches all names for an empty or whitespace-only query", () => {
		expect(createNameSearch("")("big_ball_4")).toBe(true);
		expect(createNameSearch("   ")("big_ball_4")).toBe(true);
	});
});
