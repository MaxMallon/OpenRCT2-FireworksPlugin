import { describe, expect, it, vi } from "vitest";
import { LoadColours } from "../src/fireworks/structures/ColourStructures";
import { EffectType } from "../src/fireworks/structures/Effect";
import { FountainEffect, FountainEffectPhase } from "../src/fireworks/structures/effects/EmitterEffects/fountainEffect";
import { RocketEffect } from "../src/fireworks/structures/effects/EmitterEffects/rocketEffect";
import { RomanCandleEffect } from "../src/fireworks/structures/effects/EmitterEffects/romanCandleEffect";
import { BatteryEffect } from "../src/fireworks/structures/effects/sequenceEffects/batteryEffect";

vi.mock("../src/fireworks/persistent", () => ({
	GetConfiguredColourSequence: () => undefined
}));

const colours = () => new LoadColours([], "", false, "solid", { colour1: 1 });

describe("effect dirty-check data", () => {
	it("keeps saved duration while omitting Roman candle runtime state", () => {
		const effect = new RomanCandleEffect(10, 5, 0, 0, 45, 0, colours(), 3, 2, 123, 40, "Runtime site");

		expect(effect.getDirtyCheckData()).toMatchObject({
			type: EffectType.RomanCandle,
			duration: 123
		});
		expect(effect.getDirtyCheckData()).not.toHaveProperty("shotsFired");
		expect(effect.getDirtyCheckData()).not.toHaveProperty("ticksUntilNextShot");
		expect(effect.getDirtyCheckData()).not.toHaveProperty("timeLeft");
		expect(effect.getDirtyCheckData()).not.toHaveProperty("position");
	});

	it("omits only rocket runtime state and normalizes its payload", () => {
		const payload = new RomanCandleEffect(10, 5, 0, 0, 45, 0, colours(), 4, 3, 90, 10, "Runtime site");
		const effect = new RocketEffect(colours(), 10, 40, 30, payload, 0.5, 3, 40, 0, 0, 0, null, 20, "Runtime site");
		effect.duration = 123;
		effect.age = 2;
		effect.posX = 10;

		expect(effect.getDirtyCheckData()).toMatchObject({
			type: EffectType.Rocket,
			duration: 123,
			payload: { duration: 90 }
		});
		expect(effect.getDirtyCheckData()).not.toHaveProperty("age");
		expect(effect.getDirtyCheckData()).not.toHaveProperty("posX");
		expect(effect.getDirtyCheckData()).not.toHaveProperty("timeLeft");
		expect(effect.getDirtyCheckData().payload).not.toHaveProperty("shotsFired");
	});

	it("omits the generated launch-site reference from sequence effects", () => {
		const effect = new BatteryEffect(colours());
		effect.launchSite = "Runtime site";

		expect(effect.getDirtyCheckData()).not.toHaveProperty("launchSite");
	});

	it("omits the fountain's position", () => {
		const phases = () => [new FountainEffectPhase(2, 20, 1, 2, 3, 4, false, 8, 0, 0, 40)];
		const edited = new FountainEffect(phases(), 40, "");
		const saved = new FountainEffect(phases(), 40, "Launch site");

		expect(edited.getDirtyCheckData()).not.toHaveProperty("position");
		expect(edited.getDirtyCheckData()).toEqual(saved.getDirtyCheckData());
		expect(edited.getDirtyCheckData().phases).toHaveLength(1);
	});
});
