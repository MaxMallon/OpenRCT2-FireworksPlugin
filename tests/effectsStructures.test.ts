import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Colour } from "openrct2-flexui";
import { cloneEffect } from "../src/fireworks/cloneHelpers";
import { ColourOverridable, LoadColours } from "../src/fireworks/structures/ColourStructures";
import { GroundEffect, Shell, ShotHeadType } from "../src/fireworks/structures/Firework";
import { Load } from "../src/fireworks/structures/Load";
import { ShellLoad } from "../src/fireworks/structures/ShellLoad";
import { CometEffect } from "../src/fireworks/structures/effects/burstEffects/cometEffect";
import { CometFanEffect } from "../src/fireworks/structures/effects/burstEffects/cometFanEffect";
import { FlyingFishEffect } from "../src/fireworks/structures/effects/burstEffects/flyingFishEffect";
import { createPrecisionBurstItem, PrecisionBurstEffect } from "../src/fireworks/structures/effects/burstEffects/precisionBurstEffect";
import { RingEffect } from "../src/fireworks/structures/effects/burstEffects/ringEffect";
import { ShellOfShellsEffect } from "../src/fireworks/structures/effects/burstEffects/shellOfShellsEffect";
import { SphereEffect } from "../src/fireworks/structures/effects/burstEffects/sphereEffect";
import { SprayEffectFromAir, SprayEffectFromGround } from "../src/fireworks/structures/effects/burstEffects/sprayEffect";
import { SprayFanEffect } from "../src/fireworks/structures/effects/burstEffects/sprayFanEffect";
import { StarEffect } from "../src/fireworks/structures/effects/burstEffects/starEffect";
import { CrackleEffect } from "../src/fireworks/structures/effects/EmitterEffects/crackleEffect";
import { MicroBurstEffect } from "../src/fireworks/structures/effects/burstEffects/microBurstEffect";
import { FountainEffect, FountainEffectPhase } from "../src/fireworks/structures/effects/EmitterEffects/fountainEffect";
import { RocketEffect } from "../src/fireworks/structures/effects/EmitterEffects/rocketEffect";
import { ScreamerEffect } from "../src/fireworks/structures/effects/EmitterEffects/screamerEffect";
import { EffectType, setEmitterRuntime } from "../src/fireworks/structures/Effect";
import { RomanCandleEffect } from "../src/fireworks/structures/effects/EmitterEffects/romanCandleEffect";
import { TrailEffect } from "../src/fireworks/structures/effects/EmitterEffects/trailEffect";
import { BatteryEffect, BatteryProjectile } from "../src/fireworks/structures/effects/sequenceEffects/batteryEffect";
import { DEFAULT_FAN_SETTINGS, FanLaunchMode } from "../src/fireworks/structures/effects/sequenceEffects/fanEffect";
import type { ValidationContext, ValidationIssue } from "../src/fireworks/usageChecker";
import { counterGravity1sec, tilePerSecond, zScaleOffset } from "../src/fireworks/helpers";

const state = vi.hoisted(() => ({
	sequences: new Map<string, number[]>(),
	loads: new Map<string, unknown>(),
	light: vi.fn(),
	cluster: vi.fn(),
	trail: vi.fn(),
	crackleSound: vi.fn(),
	rocketSound: vi.fn(),
	burstSound: vi.fn(),
	screamerSound: vi.fn(),
	smallLaunchSound: vi.fn(),
	tinyLaunchSound: vi.fn(),
	fountainSound: vi.fn()
}));

vi.mock("../src/img/images", () => ({
	GetColouredEffectSprite: () => 0,
	customImageFor: () => 0,
	sprite: () => "#"
}));

vi.mock("../src/fireworks/structures/lookups", () => ({
	getColourSequenceColours: (name: string) => state.sequences.get(name),
	getLoad: (name: string) => state.loads.get(name),
	getShell: () => undefined,
	getGroundEffect: () => undefined
}));

vi.mock("../src/fireworks/particleSpawner", () => ({
	SpawnLight: state.light,
	SpawnLightCluster: state.cluster
}));

vi.mock("../src/audio/fireworkAudio", () => ({
	fireworkAudio: { playCrackle: state.crackleSound, playRocketLaunch: state.rocketSound, playShellBurst: state.burstSound, playScreamer: state.screamerSound, playSmallLaunch: state.smallLaunchSound, playTinyLaunch: state.tinyLaunchSound, playFountain: state.fountainSound }
}));


const origin = { x: 100, y: 100, z: 0 };
const still = { x: 0, y: 0, z: 0 };
const particle = (time: number) => ({ id: 1, timeToLive: Math.max(1, Math.floor(time)), x: 1, y: 2, z: 3, acceleration: { x: 0, y: 0, z: 0 } });
const context = (overrides: Partial<ValidationContext> = {}): ValidationContext => ({
	colourSequences: [],
	loadMap: new Map(),
	shellMap: new Map(),
	groundEffectMap: new Map(),
	sequenceMap: new Map(),
	launchSites: [],
	...overrides
});

beforeEach(() => {
	state.sequences.clear();
	state.loads.clear();
	state.light.mockReset().mockImplementation((_pos, _velocity, _c0, _c1, time) => particle(time));
	state.cluster.mockReset().mockImplementation((_pos, _velocity, _colour, time) => particle(time));
	state.trail.mockReset();
	setEmitterRuntime({ addEmitter: () => {}, addTrail: state.trail });
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe("rocket payload", () => {
	const rocket = () => new RocketEffect(
		new LoadColours([], "", false, "solid", { head: 1, trail1: 2, trail2: 3 }), 10, 40, 40,
		new SphereEffect(10, 2, 0, new LoadColours([], "", false, "one-pair", { colour1: new ColourOverridable(5, true, 1), colour2: 6 }))
	);

	it("gives a clone its own payload colours", () => {
		const blueprint = rocket();
		const clone = cloneEffect(blueprint) as RocketEffect;

		expect(clone.payload).not.toBe(blueprint.payload);
		expect(clone.payload!.colours).not.toBe(blueprint.payload!.colours);

		clone.applyColourOverride(value => value.overridable ? new ColourOverridable(20, true, value.index) : value);

		expect(clone.payload!.colours.getColour("colour1")).toBe(20);
		expect(blueprint.payload!.colours.getColour("colour1")).toBe(5);
	});

	it("plays its sound once, as it starts to rise when its thrust has overcome gravity", () => {
		state.rocketSound.mockClear();
		const effect = rocket();
		let soundTick = -1;
		let firstRiseTick = -1;

		for (let tick = 0; tick < 40; tick++) {
			const height = effect.posZ;
			effect.Make(origin, still);
			if (soundTick < 0 && state.rocketSound.mock.calls.length > 0) soundTick = tick;
			if (firstRiseTick < 0 && tick > 0 && effect.posZ > height) firstRiseTick = tick;
		}

		expect(state.rocketSound).toHaveBeenCalledTimes(1);
		expect(state.rocketSound).toHaveBeenCalledWith(origin);
		// The thrust builds over 10 ticks to 3g, so it lifts off a few ticks after it is lit
		expect(soundTick).toBeGreaterThan(1);
		expect(soundTick).toBe(firstRiseTick);
	});

	it("bursts with the sound of a load holding just its payload", () => {
		state.burstSound.mockClear();
		const effect = rocket();
		effect.Make(origin, still);
		const flight = effect.timeLeft;
		for (let tick = 0; tick < flight - 1; tick++) effect.Make(origin, still);
		expect(state.burstSound).not.toHaveBeenCalled();

		effect.Make(origin, still);

		expect(state.burstSound).toHaveBeenCalledTimes(1);
		expect(state.burstSound).toHaveBeenCalledWith(2, { x: effect.posX, y: effect.posY, z: effect.posZ });
	});

	it("bursts without a sound when it has no payload", () => {
		state.burstSound.mockClear();
		const effect = rocket();
		effect.payload = undefined;
		effect.Make(origin, still);
		const flight = effect.timeLeft;
		for (let tick = 0; tick < flight; tick++) effect.Make(origin, still);

		expect(effect.timeLeft).toBe(0);
		expect(state.burstSound).not.toHaveBeenCalled();
	});

	it("plays nothing when it gets no particle", () => {
		state.rocketSound.mockClear();
		state.light.mockReturnValue(undefined);

		rocket().Make(origin, still);

		expect(state.rocketSound).not.toHaveBeenCalled();
	});

	it("validates its payload", () => {
		const effect = rocket();
		effect.payload!.colours.sequenceName = "Missing";
		const issues: ValidationIssue[] = [];

		expect(effect.isValid(context(), issues, "Rocket")).toBe(false);
		expect(issues[0].problem).toContain("Missing");
	});
});

describe("screamer", () => {
	const colours = () => new LoadColours([], "", false, "solid", { head: 1, trail1: 2, trail2: 3 });
	const gravity = 5041;

	/** The highest a particle climbs from the velocity, moved as the game moves it: gravity, then air resistance. */
	const climb = (velocity: number, from: number): number => {
		let z = from;
		for (let v = velocity - gravity; v > 0; v -= gravity) {
			v -= Math.trunc(v / 256);
			z += v / 65536;
		}
		return z;
	};
	/** How high a shell of the height climbs, straight up. */
	const shellHeight = (height: number): number => climb(height / 20 * 40 * gravity, 0);
	/** How high a screamer of the height climbs straight up: its own burn, then the game's physics from the speed it hands over. */
	const screamerHeight = (height: number): number => {
		const screamer = new ScreamerEffect(colours(), height);
		screamer.Make(origin, still);
		while (screamer.age <= screamer.burnActual) screamer.Make(origin, still);
		return climb(screamer.particle!.acceleration.z, screamer.posZ - origin.z);
	};

	it("is a rocket of its own type, without a payload, flying for its height", () => {
		const screamer = new ScreamerEffect(colours());
		const flight = ScreamerEffect.flightFor(ScreamerEffect.DEFAULT_HEIGHT);
		expect(screamer).toBeInstanceOf(RocketEffect);
		expect(screamer.type).toBe(EffectType.Screamer);
		expect(screamer.payload).toBeUndefined();
		expect(screamer.getDuration()).toBe(flight.burnTime + flight.coastTime);
	});

	it("works out its thrust build, burn and coast from its height, within its range", () => {
		expect(ScreamerEffect.flightFor(85)).toEqual({ thrustBuildTime: 3, burnTime: 32, coastTime: 115 });
		expect(ScreamerEffect.flightFor(200)).toEqual(ScreamerEffect.flightFor(85));
		expect(ScreamerEffect.flightFor(0)).toEqual(ScreamerEffect.flightFor(10));
		expect(ScreamerEffect.flightFor(40).burnTime).toBeLessThan(ScreamerEffect.flightFor(70).burnTime);
	});

	it("climbs about as high as a shell of its height, and never higher than a shell of 85", () => {
		for (const height of [30, 45, 55, 70, 85]) {
			expect(screamerHeight(height) / shellHeight(height)).toBeGreaterThan(0.9);
			expect(screamerHeight(height) / shellHeight(height)).toBeLessThan(1.1);
		}
		expect(screamerHeight(85)).toBeLessThanOrEqual(shellHeight(85));
	});

	it("whistles as it takes off instead of the rocket sound, and bursts silently", () => {
		state.screamerSound.mockClear();
		state.rocketSound.mockClear();
		state.burstSound.mockClear();
		const screamer = new ScreamerEffect(colours());

		screamer.Make(origin, still);
		const flight = screamer.timeLeft;
		for (let tick = 0; tick < flight; tick++) screamer.Make(origin, still);

		expect(state.screamerSound).toHaveBeenCalledTimes(1);
		expect(state.screamerSound).toHaveBeenCalledWith(origin);
		expect(state.rocketSound).not.toHaveBeenCalled();
		expect(state.burstSound).not.toHaveBeenCalled();
	});

	it("restores mid-flight as a screamer of its height", () => {
		const running = new ScreamerEffect(colours(), 40);
		running.Make(origin, still);
		running.Make(origin, still);
		const restored = ScreamerEffect.fromParkData(JSON.parse(JSON.stringify(running.toParkData())));

		expect(restored).toBeInstanceOf(ScreamerEffect);
		expect(restored.type).toBe(EffectType.Screamer);
		expect(restored.height).toBe(40);
		expect(restored.burnTime).toBe(ScreamerEffect.flightFor(40).burnTime);
		expect(restored.age).toBe(2);
		expect(restored.posZ).toBe(running.posZ);
	});
});
describe("shell of shells with custom loads", () => {
	const empty = () => new ShellOfShellsEffect(20, 2, 5, 5, 0, new LoadColours([], "", false, "custom-load", { heads: 1 }), []);

	it("fires nothing without any sub-load", () => {
		expect(() => empty().Make(origin, still)).not.toThrow();
		expect(state.light).not.toHaveBeenCalled();
	});

	it("reports the missing sub-load", () => {
		const issues: ValidationIssue[] = [];
		expect(empty().isValid(context(), issues, "Load")).toBe(false);
		expect(issues).toHaveLength(1);
	});

	it("leaves the sprite string free of missing loads", () => {
		const effect = new ShellOfShellsEffect(20, 2, 5, 5, 0, new LoadColours([], "", false, "custom-load", { heads: 1 }), [new ShellLoad("Gone")]);
		expect(effect.GetSpriteString()).toBe("#");
	});
});

describe("random colour pairs", () => {
	it("pairs a final unpaired colour with itself", () => {
		const colours = new LoadColours([1, 2, 3]);
		vi.spyOn(Math, "random").mockReturnValue(0.99);
		expect(colours.getRandomColourPair()).toEqual({ first: 3, second: 3 });
		vi.spyOn(Math, "random").mockReturnValue(0);
		expect(colours.getRandomColourPair()).toEqual({ first: 1, second: 2 });
	});

	it("spawns every particle of a sphere and a star with an odd colour list", () => {
		const count = (pattern: string, make: (colours: LoadColours) => { Make(pos: CoordsXYZ, velocity: CoordsXYZ): unknown }): number => {
			state.light.mockClear();
			make(new LoadColours([1, 2, 3], "", false, pattern, pattern === "one-pair" ? { colour1: 1, colour2: 2 } : {})).Make(origin, still);
			for (const call of state.light.mock.calls) {
				expect(call[2]).toBeDefined();
				expect(call[3]).toBeDefined();
			}
			return state.light.mock.calls.length;
		};
		const sphere = (colours: LoadColours) => new SphereEffect(20, 2, 0, colours);
		const star = (colours: LoadColours) => new StarEffect(50, 2, 0, colours, 3);

		expect(count("one-pair", sphere)).toBeGreaterThan(0);
		expect(count("random", sphere)).toBe(count("one-pair", sphere));
		expect(count("one-pair", star)).toBeGreaterThan(0);
		expect(count("random", star)).toBe(count("one-pair", star));
	});
});

describe("support effect validation", () => {
	it("validates its effects", () => {
		const fan = new CometFanEffect(new LoadColours([], "", false, "solid", { head: 1, trail1: 2, trail2: 3 }), 0, 50, 0.5, 3, 40,
			{ ...DEFAULT_FAN_SETTINGS, launchMode: FanLaunchMode.MultiSite, siteNames: ["A", "Gone"] });
		const support = new GroundEffect([fan], "Support", "A");
		const issues: ValidationIssue[] = [];
		const sites = [{ name: "A" }] as ValidationContext["launchSites"];

		expect(support.isValid(context({ launchSites: sites }), issues, "Support")).toBe(false);
		expect(issues).toHaveLength(1);
		expect(issues[0].problem).toContain("Gone");
		expect(new GroundEffect([], "Empty", "A").isValid(context({ launchSites: sites }), [], "Empty")).toBe(true);
	});
});

describe("ring", () => {
	const ring = (pattern: string, trail: boolean, microburst = false) => new RingEffect(13, 2, 10,
		new LoadColours([], "", false, pattern, { head: 9, head1: 1, head2: 2, trail1: 7, trail2: 8 }), 0, 0, trail, microburst);

	it("spawns one cluster per point in that point's colour for 2-col", () => {
		ring("2-col", false).Make(origin, still);

		const colours = state.cluster.mock.calls.map(call => call[2]);
		expect(colours.length).toBeGreaterThan(1);
		colours.forEach((colour, index) => expect(colour).toBe(index % 2 == 0 ? 1 : 2));
	});

	it("lets a trail last exactly as long as its particle", () => {
		ring("solid", true).Make(origin, still);

		expect(state.trail).toHaveBeenCalled();
		state.trail.mock.calls.forEach((call, index) => {
			const spawned = state.cluster.mock.results[index].value;
			expect(call[0]).toBe(spawned.timeToLive);
			expect(call[5]).toBe(spawned);
		});
	});
});

describe("trail", () => {
	it("follows a live particle", () => {
		const followed = particle(50);
		const trail = new TrailEffect(50, 3, 5, 1, 2, followed as unknown as CrashedVehicleParticle);
		trail.Make(origin, still);

		expect(state.light).toHaveBeenCalled();
		expect(trail.timeLeft).toBe(49);
	});

	it("stops when its particle has no lifetime left", () => {
		const followed = particle(50);
		const trail = new TrailEffect(50, 3, 5, 1, 2, followed as unknown as CrashedVehicleParticle);
		followed.timeToLive = 0;
		trail.Make(origin, still);

		expect(state.light).not.toHaveBeenCalled();
		expect(trail.timeLeft).toBe(0);
	});

	it("stops when the entity slot holds a different particle", () => {
		const followed = particle(50);
		const trail = new TrailEffect(50, 3, 5, 1, 2, followed as unknown as CrashedVehicleParticle);
		trail.Make(origin, still);
		state.light.mockClear();
		followed.timeToLive = 80;
		trail.Make(origin, still);

		expect(state.light).not.toHaveBeenCalled();
		expect(trail.timeLeft).toBe(0);
	});

	it("stops when restored without its particle", () => {
		const trail = TrailEffect.fromParkData({ timeLeft: 30, position: { x: 5, y: 5, z: 5 } });
		trail.Make(origin, still);

		expect(state.light).not.toHaveBeenCalled();
		expect(trail.timeLeft).toBe(0);
	});
});

describe("roman candle", () => {
	const candle = (shots: number, interval: number, colours = new LoadColours([], "", false, "one-colour", { colour1: 1 })) =>
		new RomanCandleEffect(shots, interval, 0, 0, 15, 0, colours);

	it("pops once for every shot", () => {
		state.tinyLaunchSound.mockClear();
		const effect = candle(5, 3);
		while (effect.timeLeft > 0) effect.Make(origin, still);

		expect(state.tinyLaunchSound).toHaveBeenCalledTimes(5);
		expect(state.tinyLaunchSound).toHaveBeenCalledWith(origin);
	});

	it("fires every shot, one per interval, within its duration", () => {
		const effect = candle(120, 1);
		const ticks: number[] = [];
		for (let tick = 1; effect.timeLeft > 0; tick++) {
			const before = state.cluster.mock.calls.length;
			effect.Make(origin, still);
			if (state.cluster.mock.calls.length > before) ticks.push(tick);
		}

		expect(ticks).toHaveLength(120);
		expect(ticks.slice(0, 4)).toEqual([1, 2, 3, 4]);
	});

	it("spaces shots by the interval", () => {
		const effect = candle(3, 4);
		const ticks: number[] = [];
		for (let tick = 1; tick <= 12; tick++) {
			const before = state.cluster.mock.calls.length;
			effect.Make(origin, still);
			if (state.cluster.mock.calls.length > before) ticks.push(tick);
		}

		expect(ticks).toEqual([1, 5, 9]);
	});

	it("follows edits to its colour sequence", () => {
		state.sequences.set("Fire", [1, 2]);
		const effect = candle(2, 1, new LoadColours([], "Fire", false, "colour-sequence", {}));
		state.sequences.set("Fire", [30, 40]);
		effect.Make(origin, still);
		effect.Make(origin, still);

		expect(state.cluster.mock.calls.map(call => call[2])).toEqual([30, 40]);
	});
});

describe("spray fan layered colour sequence", () => {
	it("keeps every layer's stall positive and ordered for a long list", () => {
		const list = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
		const fan = new SprayFanEffect(40, 0, 20, new LoadColours(list, "", false, "colour-sequence-layered", {}), { ...DEFAULT_FAN_SETTINGS, numberShots: 1 });
		const shot = fan.buildRuntimeItem(0, origin) as GroundEffect;
		const stalls = shot.effects.map(effect => (effect as SprayEffectFromGround).timeTillStall);

		expect(stalls).toHaveLength(10);
		expect(stalls[0]).toBeGreaterThanOrEqual(10);
		for (let index = 1; index < stalls.length; index++) expect(stalls[index]).toBeGreaterThan(stalls[index - 1]);
		expect(stalls[stalls.length - 1]).toBeLessThan(20);
		expect(shot.effects.map(effect => (effect as SprayEffectFromGround).colour.colour)).toEqual([...list].reverse());
	});

	it("spaces layers 4 ticks apart when there is room", () => {
		expect(SprayFanEffect.layerSpacing(50, 5)).toBe(4);
		expect(SprayFanEffect.layerSpacing(20, 10)).toBe(1);
	});
});

describe("crackle", () => {
	it("restores at its anchor when saved during the start delay", () => {
		const running = cloneEffect(new CrackleEffect(20, 3, 40, 40, 1, 0)) as CrackleEffect;
		running.position = { x: 500, y: 600, z: 70 };
		const restored = CrackleEffect.fromParkData(JSON.parse(JSON.stringify(running.toParkData())));

		expect(restored.position).toEqual({ x: 500, y: 600, z: 70 });
		expect(restored.delay).toBe(40);
	});

	it("plays its sound when its first particles appear, once", () => {
		state.crackleSound.mockClear();
		const crackle = new CrackleEffect(20, 3, 2, 2, 1, 0);

		crackle.Make(origin, still);
		crackle.Make(origin, still);
		expect(state.crackleSound).not.toHaveBeenCalled();

		crackle.Make(origin, still);
		crackle.Make(origin, still);
		expect(state.crackleSound).toHaveBeenCalledTimes(1);
		expect(state.crackleSound).toHaveBeenCalledWith(3, origin);
	});

	it("counts its start delay in the duration", () => {
		expect(new CrackleEffect(20, 3, 40, 40, 1, 0).getDuration()).toBe(40 + 24 + 5);
	});
});

describe("one colour of a pair invisible", () => {
	it("still spawns the particles of a sphere and a star, leaving only both invisible to the spawner", () => {
		const pair = () => new LoadColours([], "", false, "one-pair", { colour1: Colour.BrightRed, colour2: Colour.Invisible });
		for (const effect of [new SphereEffect(20, 2, 0, pair()), new StarEffect(50, 2, 0, pair(), 3)]) {
			state.light.mockClear();
			effect.Make(origin, still);
			expect(state.light).toHaveBeenCalled();
			expect(state.light.mock.calls.every(call => call[2] === Colour.BrightRed && call[3] === Colour.Invisible)).toBe(true);
		}
	});
});

describe("a tilted sphere", () => {
	it("stretches its height only after turning, so it stays as tall and as wide as an upright one", () => {
		const pair = new LoadColours([], "", false, "one-pair", { colour1: Colour.BrightRed, colour2: Colour.BrightRed });
		for (const tilt of [0, 90, 45]) {
			state.light.mockClear();
			new SphereEffect(20, 2, 0, pair, 30, tilt).Make(origin, still);
			expect(state.light).toHaveBeenCalled();
			for (const [, velocity] of state.light.mock.calls) {
				const x = velocity.x / tilePerSecond;
				const y = velocity.y / tilePerSecond;
				const z = (velocity.z - 1.5 * counterGravity1sec) / tilePerSecond / zScaleOffset;
				expect(Math.hypot(x, y, z)).toBeCloseTo(2);
			}
		}
	});
});

describe("fountain", () => {
	it("does nothing without phases and reports it", () => {
		const issues: ValidationIssue[] = [];
		const fountain = FountainEffect.fromParkData({ className: "FountainEffect" });

		expect(fountain.phases).toEqual([]);
		expect(() => fountain.Make(origin, still)).not.toThrow();
		expect(fountain.timeLeft).toBe(0);
		expect(() => fountain.GetSpriteString()).not.toThrow();
		expect(fountain.isValid(context(), issues, "Fountain")).toBe(false);
		expect(issues).toHaveLength(1);
		expect(state.light).not.toHaveBeenCalled();
	});

	it("is valid with a phase", () => {
		const fountain = new FountainEffect([new FountainEffectPhase(2, 20, 1, 2, 3, 4, false, 8, 0, 0, 40)], 40, "");
		expect(fountain.isValid(context(), [], "Fountain")).toBe(true);
	});

	it("plays its sound every half second, with how high it sprays at that moment", () => {
		state.fountainSound.mockClear();
		const fountain = new FountainEffect([new FountainEffectPhase(2, 20, 1, 2, 3, 4, false, 8, 0, 0, 40), new FountainEffectPhase(2, 60, 1, 2, 3, 4, false, 8, 0, 0, 40)], 40, "");

		for (let tick = 0; tick < 50; tick++) fountain.Make(origin, still);

		const heights = state.fountainSound.mock.calls.map(call => call[0] as number);
		expect(heights).toHaveLength(3);
		expect(heights[0]).toBeCloseTo(20);
		expect(heights[1]).toBeGreaterThan(heights[0]);
		expect(state.fountainSound.mock.calls[0][1]).toBe(origin);
	});

	it("marks its crackles to play the crackle sound as they pop", () => {
		const launched: Shell[] = [];
		const light = vi.spyOn(Shell.prototype, "Light").mockImplementation(function (this: Shell) { launched.push(this); });
		vi.spyOn(Math, "random").mockReturnValue(0.1);
		new FountainEffect([new FountainEffectPhase(2, 20, 1, 2, 3, 4, true, 8, 0, 0, 40)], 40, "").Make(origin, still);
		light.mockRestore();

		const pop = launched[0].load.runtimeLoad!.effects[0] as MicroBurstEffect;
		expect(pop.crackleSound).toBe(true);
		state.crackleSound.mockClear();
		pop.Make(origin, still);
		expect(state.crackleSound).toHaveBeenCalledWith(Load.microBurstSize, origin);
		state.crackleSound.mockClear();
		new MicroBurstEffect(new LoadColours(), 3).Make(origin, still);
		expect(state.crackleSound).not.toHaveBeenCalled();
	});
});

describe("durations match what is fired", () => {
	const colours = () => new LoadColours([], "", false, "solid", { head: 1, trail1: 2, trail2: 3 });

	it("comet, comet fan and battery follow the comet's flight time", () => {
		expect(new CometEffect(0, colours(), 80, 0.5, 3, 0, 0).getDuration()).toBe(80 * 1.5 + 20);
		expect(new CometEffect(100, colours(), 0, 0.5, 3, 0, 0).getDuration()).toBe(100 + 20);

		const fan = new CometFanEffect(colours(), 10, 60, 0.5, 3, 40, { ...DEFAULT_FAN_SETTINGS, numberShots: 5, fanAngle: 60 });
		const delays = [0, 1, 2, 3, 4].map(index => (fan.buildRuntimeItem(index, origin) as Shell).delay);
		expect(fan.getDuration()).toBeCloseTo(Math.max(...delays) + 20);

		const battery = new BatteryEffect(colours(), 2, 2, 4, 5, BatteryProjectile.Comet, 5, 0, 0, 0, false, 0.5, 3, 40, 80, 10);
		expect(battery.getDuration()).toBe(3 * 5 + 10 + 80 * 1.5 + 20);
	});

	it("star covers its longest-lived particle", () => {
		expect(new StarEffect(50, 1, 10, new LoadColours(), 20).getDuration()).toBe(10 + 18 + 15 + 100);
	});

	it("air spray covers the random tail of its particles", () => {
		expect(new SprayEffectFromAir(10, { x: 0, y: 0, z: 1 }, 60, 1, 5, 0.5, 1).getDuration()).toBe(90);
	});
});

describe("shell sprite string", () => {
	it("is empty when the load is missing", () => {
		expect(new Shell("Shell", new ShellLoad("Gone")).GetSpriteString()).toBe("");
	});
});

describe("precision burst nested loads", () => {
	const burst = () => {
		const item = createPrecisionBurstItem("Load");
		item.loadName = "Inner";
		return new PrecisionBurstEffect([item, createPrecisionBurstItem("Comet")]);
	};

	it("hands load items an overridden runtime copy", () => {
		const inner = new Load([], "Inner");
		const overridden = new Load([], "Inner");
		const effect = burst();
		effect.applyNestedLoadOverrides(name => name === "Inner" ? inner : undefined, load => load === inner ? overridden : load);

		expect(effect.items[0].runtimeLoad).toBe(overridden);
		expect(effect.items[1].runtimeLoad).toBeUndefined();
	});

	it("clones the runtime copy and keeps it out of park data", () => {
		const effect = burst();
		effect.items[0].runtimeLoad = new Load([], "Inner");
		const clone = cloneEffect(effect) as PrecisionBurstEffect;

		expect(clone.items[0].runtimeLoad).toBeInstanceOf(Load);
		expect(clone.items[0].runtimeLoad).not.toBe(effect.items[0].runtimeLoad);
		expect(effect.toParkData().items[0]).not.toHaveProperty("runtimeLoad");
		expect(effect.toParkData().items[1]).not.toHaveProperty("runtimeLoad");
		expect(PrecisionBurstEffect.fromParkData({ items: [{ type: "Load", loadName: "Inner", runtimeLoad: { name: "Inner" } }] }).items[0]).not.toHaveProperty("runtimeLoad");
	});
});

describe("load size", () => {
	it("is the size of its largest effect, and the M preset when no effect has a size", () => {
		const colours = new LoadColours();
		expect(new Load([new StarEffect(50, 4, 10, colours, 20)]).getSize()).toBe(4);
		expect(new Load([new CrackleEffect(20, 3, 3, 1, 1, 0)]).getSize()).toBe(3);
		expect(new Load([new PrecisionBurstEffect([])]).getSize()).toBe(Load.defaultSize);
		expect(new Load([]).getSize()).toBe(Load.defaultSize);
	});

	it("adds a small share of the size of every other bursting effect to the biggest", () => {
		const colours = new LoadColours();
		const star = (size: number) => new StarEffect(50, size, 10, colours, 20);
		expect(new Load([star(1.5), star(4)]).getSize()).toBeCloseTo(4.06);
		// Three rings of 4 and a sphere of 2.5 stay Large (below 4.5)
		expect(new Load([star(4), star(4), star(4), star(2.5)]).getSize()).toBeCloseTo(4.42);
	});

	it("adds up micro bursts with half the size of each after the first, five sounding like S to M", () => {
		const colours = new LoadColours();
		const microBursts = (count: number) => Array.from({ length: count }, () => new MicroBurstEffect(colours, 3));
		expect(new Load(microBursts(1)).getSize()).toBeCloseTo(0.67);
		expect(new Load(microBursts(5)).getSize()).toBeCloseTo(2.01);
		// Next to a bigger effect, the micro bursts count as one effect
		expect(new Load([new StarEffect(50, 4, 10, colours, 20), ...microBursts(5)]).getSize()).toBeCloseTo(4.0804);
	});

	it("sizes a flying fish at 3/4, a shell of shells at 0.6 and a precision burst by how fast and how much it shoots out", () => {
		const colours = new LoadColours();
		expect(new FlyingFishEffect(50, 4, 10, colours).getSize()).toBeCloseTo(3);
		expect(new ShellOfShellsEffect(32, 1.8, 10, 30, 10, colours).getSize()).toBeCloseTo(6);
		const spray = createPrecisionBurstItem("Spray");
		spray.particleCount = 200;
		// 200 particles at the default speed 8
		expect(new PrecisionBurstEffect([spray]).getSize()).toBeCloseTo(Math.sqrt(8 * Math.sqrt(200) / 5.7));
		const comet = createPrecisionBurstItem("Comet");
		comet.speed = 12;
		spray.particleCount = 100;
		spray.speed = 2;
		// A big head counts 5: 105 particles at an average speed of (100 * 2 + 5 * 12) / 105
		expect(new PrecisionBurstEffect([spray, comet]).getSize()).toBeCloseTo(Math.sqrt(260 / 105 * Math.sqrt(105) / 5.7));
		spray.particleCount = 300;
		spray.speed = 20;
		expect(new PrecisionBurstEffect(Array.from({ length: 20 }, () => spray)).getSize()).toBe(6);
	});

	it("leaves crackles out next to bursting effects, as they have a sound of their own", () => {
		const colours = new LoadColours();
		expect(new Load([new StarEffect(50, 2, 10, colours, 20), new CrackleEffect(20, 3, 3, 1, 1, 0)]).getSize()).toBe(2);
		expect(new Load([new CrackleEffect(20, 3, 3, 1, 1, 0), new CrackleEffect(20, 2, 3, 1, 1, 0)]).getSize()).toBe(3);
	});
});

describe("bursting with a bang", () => {
	it("is what a load does unless it is empty or holds only crackles", () => {
		const colours = new LoadColours();
		expect(new Load([]).hasBurst()).toBe(false);
		expect(new Load([new CrackleEffect(20, 3, 3, 1, 1, 0), new CrackleEffect(20, 2, 3, 1, 1, 0)]).hasBurst()).toBe(false);
		expect(new Load([new CrackleEffect(20, 3, 3, 1, 1, 0), new MicroBurstEffect(colours, 3)]).hasBurst()).toBe(true);
	});

	it("is not what a rocket with a crackle payload does", () => {
		state.burstSound.mockClear();
		const rocket = new RocketEffect(new LoadColours([], "", false, "solid", { head: 1, trail1: 2, trail2: 3 }), 10, 40, 40, new CrackleEffect(20, 3, 3, 1, 1, 0));
		rocket.Make(origin, still);
		const flight = rocket.timeLeft;
		for (let tick = 0; tick < flight; tick++) rocket.Make(origin, still);

		expect(rocket.timeLeft).toBe(0);
		expect(state.burstSound).not.toHaveBeenCalled();
	});
});

describe("launch sounds of comets and sprays", () => {
	it("marks the comets of comet mines, comet fans and batteries", () => {
		const cometColours = new LoadColours([], "", false, "solid", { head: 1, trail1: 2, trail2: 3 });
		const launched: Shell[] = [];
		const light = vi.spyOn(Shell.prototype, "Light").mockImplementation(function (this: Shell) { launched.push(this); });

		new CometEffect(0, cometColours, 50, 0.5, 3, 0, 0).Make(origin, still);
		light.mockRestore();
		const fanShot = new CometFanEffect(cometColours, 0, 50).buildRuntimeItem(0, origin) as Shell;
		const batteryShot = new BatteryEffect(cometColours).buildRuntimeItem(0, origin) as Shell;

		expect(launched[0].isComet).toBe(true);
		expect(fanShot.isComet).toBe(true);
		expect(batteryShot.isComet).toBe(true);
		expect(Shell.fromGround("", new ShellLoad(""), [], ShotHeadType.Big, false, 0.5, 3, origin).isComet).toBe(false);
	});

	it("plays a small launch for a spray mine with particles", () => {
		state.smallLaunchSound.mockClear();
		new SprayEffectFromGround(20, 0, 0, 40, 0.8, 0, 1).Make(origin, still);
		new SprayEffectFromGround(0, 0, 0, 40, 0.8, 0, 1).Make(origin, still);

		expect(state.smallLaunchSound).toHaveBeenCalledTimes(1);
		expect(state.smallLaunchSound).toHaveBeenCalledWith(40, origin);
	});
});
