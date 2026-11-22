import { describe, expect, it } from "vitest";
import { InsertTimeReference, Sequence, SequenceEntry, SequenceItemType } from "../src/fireworks/structures/Sequence";

describe("Sequence", () => {
	it("recalculates cumulative times and normalizes invalid delays", () => {
		const sequence = new Sequence("Timing", [
			new SequenceEntry("First", SequenceItemType.Shell, 2.9),
			new SequenceEntry("Second", SequenceItemType.Shell, Number.NaN),
			new SequenceEntry("Third", SequenceItemType.Shell, 4.8)
		]);

		expect(sequence.items.map(entry => entry.timeTillLight)).toEqual([2, 0, 4]);
		expect(sequence.items.map(entry => entry.cumulativeTimeTillLight)).toEqual([2, 2, 6]);
	});

	it("includes nested sequence duration when scheduling following entries", () => {
		const nested = new Sequence("Nested", [
			new SequenceEntry("First", SequenceItemType.Shell, 10),
			new SequenceEntry("Second", SequenceItemType.Shell, 20)
		]);
		const sequences = new Map([[nested.name, nested]]);
		const main = new Sequence("Main", [
			new SequenceEntry("Nested", SequenceItemType.Sequence, 5),
			new SequenceEntry("Last", SequenceItemType.Shell, 3)
		]);

		main.recalculateCumulativeTimes(0, name => sequences.get(name));

		expect(main.items.map(entry => entry.cumulativeTimeTillLight)).toEqual([5, 38]);
		expect(main.getEndCumulativeTime(name => sequences.get(name))).toBe(38);
	});

	it("inserts at a clamped index using the previous entry start as the reference", () => {
		const sequence = new Sequence("Editable", [
			new SequenceEntry("First", SequenceItemType.Shell, 10)
		]);

		const inserted = sequence.addItemAt(
			"Last",
			SequenceItemType.Shell,
			4,
			Number.POSITIVE_INFINITY,
			InsertTimeReference.PreviousEntryStart
		);

		expect(sequence.items).toHaveLength(2);
		expect(inserted.cumulativeTimeTillLight).toBe(14);
	});

	describe("that contains itself", () => {
		const build = () => {
			const outer = new Sequence("Outer", [
				new SequenceEntry("Shot", SequenceItemType.Shell, 10),
				new SequenceEntry("Inner", SequenceItemType.Sequence, 5)
			]);
			const inner = new Sequence("Inner", [
				new SequenceEntry("Shot", SequenceItemType.Shell, 7),
				new SequenceEntry("Outer", SequenceItemType.Sequence, 3)
			]);
			const sequences = new Map([[outer.name, outer], [inner.name, inner]]);
			return { outer, inner, sequences, lookup: (name: string) => sequences.get(name) };
		};

		it("still measures its end time", () => {
			const { outer, lookup } = build();

			// Outer: shot at 10, Inner at 15; Inner: shot at 7, Outer again at 10 (counted as empty there)
			expect(outer.getEndCumulativeTime(lookup)).toBe(25);
			expect(() => outer.recalculateCumulativeTimes(0, lookup)).not.toThrow();
		});

		it("still answers which sequences it contains", () => {
			const { outer, lookup } = build();

			expect(outer.containsSequenceWithName("Inner", lookup)).toBe(true);
			expect(outer.containsSequenceWithName("Outer", lookup)).toBe(true);
			expect(outer.containsSequenceWithName("Elsewhere", lookup)).toBe(false);
		});

		it("is reported as invalid", () => {
			const { outer, sequences } = build();
			const shell = { isValid: () => true };
			const issues: { path: string; problem: string }[] = [];
			const valid = outer.isValid({
				colourSequences: [],
				loadMap: new Map(),
				shellMap: new Map([["Shot", shell]]) as never,
				groundEffectMap: new Map(),
				sequenceMap: sequences,
				launchSites: []
			}, issues, "Outer");

			expect(valid).toBe(false);
			expect(issues).toHaveLength(1);
			expect(issues[0].problem).toContain("contains itself");
		});

		it("accepts a sequence used twice without containing itself", () => {
			const shared = new Sequence("Shared", [new SequenceEntry("Shot", SequenceItemType.Shell, 1)]);
			const main = new Sequence("Main", [
				new SequenceEntry("Shared", SequenceItemType.Sequence, 0),
				new SequenceEntry("Shared", SequenceItemType.Sequence, 5)
			]);
			const issues: { path: string; problem: string }[] = [];
			const valid = main.isValid({
				colourSequences: [],
				loadMap: new Map(),
				shellMap: new Map([["Shot", { isValid: () => true }]]) as never,
				groundEffectMap: new Map(),
				sequenceMap: new Map([[shared.name, shared], [main.name, main]]),
				launchSites: []
			}, issues, "Main");

			expect(valid).toBe(true);
			expect(issues).toEqual([]);
		});
	});
});
