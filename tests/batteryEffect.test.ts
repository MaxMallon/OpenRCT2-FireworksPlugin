import { describe, expect, it, vi } from "vitest";
import { LoadColours } from "../src/fireworks/structures/ColourStructures";
import { BatteryEffect, BatteryFireOrder, BatteryProjectile } from "../src/fireworks/structures/effects/sequenceEffects/batteryEffect";
import { GroundEffect, Shell } from "../src/fireworks/structures/Firework";
import { ScreamerEffect } from "../src/fireworks/structures/effects/EmitterEffects/rocketEffect";

vi.mock("../src/fireworks/persistent", () => ({
	GetConfiguredColourSequence: () => undefined,
	loadMap: new Map()
}));

const colours = () => new LoadColours([], "", false, "solid", { head: 1, trail1: 2, trail2: 3 });

describe("battery fire order", () => {
	const orderOf = (o: BatteryFireOrder, r = 3, c = 3) => {
		const b = new BatteryEffect(colours(), r, c);
		b.fireOrder = o;
		return b.getFireOrder();
	};
	it("supports the grid orders", () => {
		expect(orderOf(BatteryFireOrder.RowByRow)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
		expect(orderOf(BatteryFireOrder.ColumnByColumn)).toEqual([0, 3, 6, 1, 4, 7, 2, 5, 8]);
		expect(orderOf(BatteryFireOrder.RowByRowAlternating)).toEqual([0, 1, 2, 5, 4, 3, 6, 7, 8]);
		expect(orderOf(BatteryFireOrder.ColumnByColumnAlternating)).toEqual([0, 3, 6, 7, 4, 1, 2, 5, 8]);
	});
	it("supports spirals and random as permutations", () => {
		expect(orderOf(BatteryFireOrder.SpiralInLeft)).toEqual([0, 1, 2, 5, 8, 7, 6, 3, 4]);
		expect(orderOf(BatteryFireOrder.SpiralInRight)).toEqual([0, 3, 6, 7, 8, 5, 2, 1, 4]);
		expect(orderOf(BatteryFireOrder.SpiralOutLeft)).toEqual([4, 1, 2, 5, 8, 7, 6, 3, 0]);
		expect(orderOf(BatteryFireOrder.SpiralInLeft, 2, 4).slice().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
		expect(orderOf(BatteryFireOrder.Random).slice().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
	});
});

describe("battery effect", () => {
	it("produces one timed comet per grid cell, centred and spread", () => {
		const battery = new BatteryEffect(colours(), 4, 4, 2, 5, BatteryProjectile.Comet, 40);
		const sequence = battery.produceSequence({ x: 100, y: 100, z: 0 });
		expect(sequence.items.length).toBe(16);
		expect(sequence.items.map(i => i.cumulativeTimeTillLight)).toEqual(Array.from({ length: 16 }, (_, i) => i * 5));
		const shells = sequence.items.map(i => i.runtimeItem as Shell);
		expect(shells.every(s => s instanceof Shell)).toBe(true);
		const maxTilt = Math.max(...shells.map(s => s.tilt));
		expect(maxTilt).toBeCloseTo(20, 5);
		const xs = shells.map(s => (s.position as CoordsXYZ).x + s.positionOffset!.x);
		expect(Math.min(...xs)).toBeCloseTo(97, 5);
		expect(Math.max(...xs)).toBeCloseTo(103, 5);
	});

	it("keeps following a named launch site per shot", () => {
		const battery = new BatteryEffect(colours(), 2, 2, 2, 5, BatteryProjectile.Comet, 0, 30, 0, 0, true);
		battery.launchSite = "Site A";
		const sequence = battery.produceSequence({ x: 100, y: 100, z: 0 });
		const shells = sequence.items.map(i => i.runtimeItem as Shell);
		expect(shells.every(s => s.position === "Site A" && !!s.positionOffset)).toBe(true);
	});

	it("produces rockets as support effects at coordinates and saves round trip", () => {
		const battery = new BatteryEffect(colours(), 2, 3, 2, 4, BatteryProjectile.Rocket, 0, 30, 0, 0, true);
		const sequence = battery.produceSequence({ x: 0, y: 0, z: 0 });
		expect(sequence.items.length).toBe(6);
		const first = sequence.items[0].runtimeItem as GroundEffect;
		expect(first).toBeInstanceOf(GroundEffect);
		expect(first.positionCoords).toBeDefined();
		const restored = BatteryEffect.fromParkData(JSON.parse(JSON.stringify(battery.toParkData())));
		expect(restored.projectile).toBe(BatteryProjectile.Rocket);
		expect(restored.crackle).toBe(true);
		expect(restored.randomness).toBe(30);
		const ordered = new BatteryEffect(colours());
		ordered.fireOrder = BatteryFireOrder.SpiralOutLeft;
		expect(BatteryEffect.fromParkData(JSON.parse(JSON.stringify(ordered.toParkData()))).fireOrder).toBe(BatteryFireOrder.SpiralOutLeft);
		expect(restored.buildRuntimeItem(5, { x: 0, y: 0, z: 0 })).toBeInstanceOf(GroundEffect);
	});

	it("fires screamers without a crackle, even when crackle was ticked for another projectile", () => {
		const battery = new BatteryEffect(colours(), 1, 2, 2, 4, BatteryProjectile.Screamer, 0, 30, 0, 0, true);
		battery.screamerBurnTime = 25;
		battery.screamerCoastTime = 5;

		const shot = battery.buildRuntimeItem(0, { x: 0, y: 0, z: 0 }) as GroundEffect;
		const screamer = shot.effects[0] as ScreamerEffect;

		expect(screamer).toBeInstanceOf(ScreamerEffect);
		expect(screamer.payload).toBeUndefined();
		expect(screamer.burnTime).toBe(25);
		expect(screamer.coastTime).toBe(5);
		expect(battery.getDuration()).toBe(4 + 25 + 5);
		const restored = BatteryEffect.fromParkData(JSON.parse(JSON.stringify(battery.toParkData())));
		expect(restored.projectile).toBe(BatteryProjectile.Screamer);
		expect(restored.screamerBurnTime).toBe(25);
		expect(restored.burnTime).toBe(60);
	});
});
