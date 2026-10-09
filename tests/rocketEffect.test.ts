import { describe, expect, it, vi } from "vitest";
import { EffectType } from "../src/fireworks/structures/Effect";
import { ROCKET_PAYLOAD_TYPES } from "../src/fireworks/structures/effects/EmitterEffects/rocketEffect";

vi.mock("../src/fireworks/persistent", () => ({
	GetConfiguredColourSequence: () => undefined
}));

describe("rocket payload choices", () => {
	it("includes Crackle", () => {
		expect(ROCKET_PAYLOAD_TYPES).toContain(EffectType.Crackle);
	});
});
