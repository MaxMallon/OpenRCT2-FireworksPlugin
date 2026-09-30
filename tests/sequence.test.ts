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
});