import { beforeEach, describe, expect, it, vi } from "vitest";

describe("the definitions without the store and the player", () => {
	beforeEach(() => {
		vi.resetModules();
	});

	it("load a screamer on its own, its base class defined before it", async () => {
		const { ScreamerEffect } = await import("../src/fireworks/structures/effects/EmitterEffects/screamerEffect");
		const { RocketEffect } = await import("../src/fireworks/structures/effects/EmitterEffects/rocketEffect");
		expect(Object.getPrototypeOf(ScreamerEffect)).toBe(RocketEffect);
	});

	it("is an error to look up a definition by name before persistent.ts registered the lookups", async () => {
		const lookups = await import("../src/fireworks/structures/lookups");
		expect(() => lookups.getLoad("Main")).toThrow("before persistent.ts registered the lookups");

		lookups.setNamedDefinitions({ load: () => undefined, shell: () => undefined, groundEffect: () => undefined, colourSequence: () => [1, 2] });
		expect(lookups.getColourSequenceColours("Any")).toEqual([1, 2]);
	});

	it("is an error to start emitting before the player registered itself", async () => {
		const { emitterRuntime, setEmitterRuntime } = await import("../src/fireworks/structures/Effect");
		expect(() => emitterRuntime()).toThrow("before the player registered itself");

		const runtime = { addEmitter: vi.fn(), addTrail: vi.fn() };
		setEmitterRuntime(runtime);
		expect(emitterRuntime()).toBe(runtime);
	});
});
