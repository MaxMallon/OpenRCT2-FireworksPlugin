import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Colour } from "openrct2-flexui";
import { Effect, EffectType } from "../src/fireworks/structures/Effect";
import { LoadColours, ShellColours } from "../src/fireworks/structures/ColourStructures";
import { GroundEffect, Shell, ShotHeadType } from "../src/fireworks/structures/Firework";
import { Load } from "../src/fireworks/structures/Load";
import { ShellLoad } from "../src/fireworks/structures/ShellLoad";
import { SprayEffectFromGround } from "../src/fireworks/structures/effects/burstEffects/sprayEffect";
import { CometEffect } from "../src/fireworks/structures/effects/burstEffects/cometEffect";
import { CometFanEffect } from "../src/fireworks/structures/effects/burstEffects/cometFanEffect";
import { SprayFanEffect } from "../src/fireworks/structures/effects/burstEffects/sprayFanEffect";
import { DEFAULT_FAN_SETTINGS, FanLaunchMode } from "../src/fireworks/structures/effects/sequenceEffects/fanEffect";
import { BatteryEffect, BatteryProjectile } from "../src/fireworks/structures/effects/sequenceEffects/batteryEffect";
import { FountainEffect, FountainEffectPhase } from "../src/fireworks/structures/effects/EmitterEffects/fountainEffect";
import { fireEffects, getEmittersSnapshot, getExplosionsSnapshot, MakeContinousFireworks, MakeLaunchedFireworks, restorePlayersFromSnapshot, Stop } from "../src/fireworks/fireworksEffectsPlayer";

const state = vi.hoisted(() => ({
	orientation: { azimuth: 0, tilt: 0, roll: 0 },
	loads: new Map(),
	spawn: vi.fn(),
	made: vi.fn()
}));

vi.mock("../src/fireworks/helpers", async importOriginal => {
	const actual = await importOriginal<typeof import("../src/fireworks/helpers")>();
	return { ...actual, getEntityOrientation: () => ({ ...state.orientation }) };
});

vi.mock("../src/audio/fireworkAudio", () => ({
	fireworkAudio: { playShellLaunch: () => {}, playSmallLaunch: () => {}, playShellBurst: () => {}, playCrackle: () => {}, playRocketLaunch: () => {}, playScreamer: () => {}, playTinyLaunch: () => {}, playFountain: () => {} }
}));

vi.mock("../src/img/images", () => ({
	GetColouredEffectSprite: () => 0,
	sprite: () => ""
}));

vi.mock("../src/fireworks/persistent", () => ({
	GetConfiguredColourSequence: () => undefined,
	getLaunchSiteByName: (name: string) => name === "vehicle" ? { name, entityId: 7 } : undefined,
	resolveLaunchSitePosition: (position: string | CoordsXYZ) => typeof position === "string" ? { x: 100, y: 200, z: 30 } : position,
	launchSites: [{ name: "vehicle", entityId: 7 }],
	loadMap: state.loads,
	interruptWhenTooManyParticles: false,
	setFireworkEffectsActive: () => {}
}));

vi.mock("../src/fireworks/particleSpawner", () => ({
	SpawnLight: state.spawn,
	SpawnLightCluster: state.spawn,
	IncrementDelayedShotsCount: () => {},
	IncrementLaunchedShotsCount: () => {},
	IncrementSkippedShotsCount: () => {}
}));

class DirectionEffect extends Effect {
	constructor(public azimuth: number, public tilt: number, public randomAngle = false) {
		super(EffectType.Comet, new LoadColours([], "", false, ""));
	}
	override Make(): undefined {
		state.made(this.azimuth, this.tilt);
		return undefined;
	}
}

describe("vehicle orientation playback", () => {
	beforeEach(() => {
		state.orientation = { azimuth: 0, tilt: 0, roll: 0 };
		state.spawn.mockReset().mockImplementation((_pos, _velocity) => ({ id: 5, timeToLive: 1, x: 0, y: 0, z: 0, acceleration: { x: 0, y: 0, z: 0 } }));
		state.made.mockReset();
		state.loads.clear();
		vi.stubGlobal("map", { getEntity: () => ({ id: 7, type: "car" }) });
		vi.stubGlobal("context", { subscribe: () => ({ dispose: () => {} }) });
	});
	afterEach(() => {
		Stop();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("applies shell load and vehicle rotations separately and leaves random effect angles unchanged", () => {
		const load = new Load([new DirectionEffect(0, 90), new DirectionEffect(0, 90, true)]);
		fireEffects(load.effects, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 90, 0, { azimuth: 0, tilt: 0, roll: 90 });
		expect(state.made.mock.calls[0][1]).toBeCloseTo(0);
		expect(state.made.mock.calls[1]).toEqual([0, 90]);
	});

	it("rotates shell trajectory and offsets, then keeps full orientation until the load explodes", () => {
		state.orientation = { azimuth: 0, tilt: 0, roll: 90 };
		const load = new Load([new DirectionEffect(0, 0)]);
		const shell = Shell.fromGround("", new ShellLoad("", -1, undefined, load), [], ShotHeadType.Small, false, 0, 0,
			"vehicle", new ShellColours(), 20, 1, 0, 0);
		shell.positionOffset = { x: 0, y: 0, z: 10 };
		expect(shell.Light()).toBe(true);
		const [position, velocity] = state.spawn.mock.calls[0];
		expect(position.x).toBeCloseTo(110);
		expect(position.y).toBeCloseTo(200);
		expect(position.z).toBeCloseTo(30);
		expect(velocity.x).toBeGreaterThan(0);
		MakeLaunchedFireworks();
		expect(state.made.mock.calls[0][0]).toBeCloseTo(90);
		expect(state.made.mock.calls[0][1]).toBeCloseTo(90);
	});

	it("rotates spray fan shot angles using the vehicle orientation", () => {
		state.orientation = { azimuth: 0, tilt: 0, roll: 90 };
		vi.spyOn(Math, "random").mockReturnValue(0);
		const spray = new SprayEffectFromGround(1, 0, 0, 20, 1, 0, Colour.BrightRed);
		expect(new GroundEffect([spray], "", "vehicle").Light()).toBe(true);
		const velocity = state.spawn.mock.calls[0][1];
		expect(velocity.x).toBeGreaterThan(0);
		expect(Math.abs(velocity.y)).toBeLessThan(0.001);
	});

	it("does not apply the vehicle orientation twice to a ground comet", () => {
		state.orientation = { azimuth: 0, tilt: 0, roll: 90 };
		const colours = new LoadColours([], "", false, "solid", { head: Colour.BrightRed, trail1: Colour.BrightRed, trail2: Colour.BrightRed });
		const comet = new CometEffect(0, colours, 20, 0, 0, 0, 0);
		expect(new GroundEffect([comet], "", "vehicle").Light()).toBe(true);
		expect(state.spawn.mock.calls[0][1].x).toBeGreaterThan(0);
	});

	it("applies the same three-axis orientation to comet and spray fans", () => {
		state.orientation = { azimuth: 35, tilt: 25, roll: 40 };
		vi.spyOn(Math, "random").mockReturnValue(0);
		const colours = new LoadColours([], "", false, "solid", { head: Colour.BrightRed, trail1: Colour.BrightRed, trail2: Colour.BrightRed, colour1: Colour.BrightRed });
		const settings = { ...DEFAULT_FAN_SETTINGS, launchMode: FanLaunchMode.Offsets, siteCount: 3, fanAngle: 20, tilt: 10, azimuth: 15 };
		const comet = new CometFanEffect(colours, 0, 20, 0, 0, 40, settings);
		const spray = new SprayFanEffect(1, 0, 20, colours, settings);
		comet.launchSite = spray.launchSite = "vehicle";
		const origin = { x: 100, y: 200, z: 30 };
		const cometShots = comet.produceSequence(origin).items.map(item => item.runtimeItem as Shell);
		const sprayShots = spray.produceSequence(origin).items.map(item => item.runtimeItem as GroundEffect);
		for (let i = 0; i < cometShots.length; i++) {
			cometShots[i].Light();
			sprayShots[i].Light();
			const [cometPos, cometVelocity] = state.spawn.mock.calls[i * 2];
			const [sprayPos, sprayVelocity] = state.spawn.mock.calls[i * 2 + 1];
			for (const axis of ["x", "y", "z"] as const) {
				expect(cometPos[axis]).toBeCloseTo(sprayPos[axis], 6);
				const cometSpeed = Math.hypot(cometVelocity.x, cometVelocity.y, cometVelocity.z);
				const spraySpeed = Math.hypot(sprayVelocity.x, sprayVelocity.y, sprayVelocity.z);
				expect(cometVelocity[axis] / cometSpeed).toBeCloseTo(sprayVelocity[axis] / spraySpeed, 6);
			}
		}
	});

	it("orients battery rockets at launch without steering them when the vehicle turns", () => {
		state.orientation = { azimuth: 0, tilt: 0, roll: 90 };
		const colours = new LoadColours([], "", false, "solid", { head: Colour.BrightRed, trail1: Colour.BrightRed, trail2: Colour.BrightRed });
		const battery = new BatteryEffect(colours, 1, 1, 4, 1, BatteryProjectile.Rocket, 0);
		battery.launchSite = "vehicle";
		const shot = battery.produceSequence({ x: 100, y: 200, z: 30 }).items[0].runtimeItem as GroundEffect;
		shot.Light();
		const launched = getEmittersSnapshot()[0];
		expect(launched.azimuth).toBeCloseTo(90);
		expect(launched.tilt).toBeCloseTo(90);
		state.orientation = { azimuth: 0, tilt: 0, roll: 0 };
		MakeContinousFireworks();
		const flying = getEmittersSnapshot()[0];
		expect(flying.azimuth).toBeCloseTo(90);
		expect(flying.tilt).toBeCloseTo(90);
	});

	it("does not apply the vehicle orientation to a random shell load", () => {
		state.orientation = { azimuth: 0, tilt: 0, roll: 90 };
		vi.spyOn(Math, "random").mockReturnValue(0);
		const load = new Load([new DirectionEffect(0, 0)]);
		const shell = Shell.fromGround("", new ShellLoad("", -1, undefined, load), [], ShotHeadType.Small, false, 0, 0,
			"vehicle", new ShellColours(), 20, 1, 0, 0, 0, 0, 0, true);
		shell.Light();
		MakeLaunchedFireworks();
		expect(state.made.mock.calls[0]).toEqual([0, 0]);
	});

	it("restores a shell's launch orientation when playback is saved in flight", () => {
		state.orientation = { azimuth: 0, tilt: 0, roll: 90 };
		state.loads.set("test", new Load([new DirectionEffect(0, 0)]));
		const shell = Shell.fromGround("", new ShellLoad("test"), [], ShotHeadType.Small, false, 0, 0,
			"vehicle", new ShellColours(), 20, 1, 0, 0);
		shell.Light();
		const pendingExplosions = getExplosionsSnapshot();
		expect(pendingExplosions[0].siteOrientation?.roll).toBe(90);
		vi.stubGlobal("map", { getEntity: () => ({ id: 5, timeToLive: 1, x: 0, y: 0, z: 0, acceleration: { x: 0, y: 0, z: 0 } }) });
		restorePlayersFromSnapshot({ ticks: 0, fireworkEffectsActive: true, interruptWhenTooManyParticles: false, players: [], pendingExplosions });
		MakeLaunchedFireworks();
		expect(state.made.mock.calls[0][0]).toBeCloseTo(90);
		expect(state.made.mock.calls[0][1]).toBeCloseTo(90);
	});

	it("updates a fountain as the vehicle turns and retains its wind-down phase", () => {
		vi.spyOn(Math, "random").mockReturnValue(0);
		const phase = new FountainEffectPhase(1, 20, Colour.BrightRed, Colour.Invisible, Colour.Invisible, Colour.Invisible, false, 0, 0, 0, 3);
		const fountain = new FountainEffect([phase], 3, "vehicle");
		expect(new GroundEffect([fountain], "", "vehicle").Light()).toBe(true);
		MakeContinousFireworks();
		state.orientation = { azimuth: 0, tilt: 0, roll: 90 };
		MakeContinousFireworks();
		expect(state.spawn.mock.calls[1][1].x).toBeGreaterThan(0);
		MakeContinousFireworks();
		MakeContinousFireworks();
		MakeContinousFireworks();
		expect(state.spawn).toHaveBeenCalledTimes(3);
	});

	it("restores a fountain's dynamic orientation while playback resumes", () => {
		vi.spyOn(Math, "random").mockReturnValue(0);
		const phase = new FountainEffectPhase(1, 20, Colour.BrightRed, Colour.Invisible, Colour.Invisible, Colour.Invisible, false, 0, 0, 0, 3);
		new GroundEffect([new FountainEffect([phase], 3, "vehicle")], "", "vehicle").Light();
		MakeContinousFireworks();
		const pendingEmitters = JSON.parse(JSON.stringify(getEmittersSnapshot()));
		restorePlayersFromSnapshot({ ticks: 0, fireworkEffectsActive: true, interruptWhenTooManyParticles: false, players: [], pendingEmitters });
		state.orientation = { azimuth: 0, tilt: 0, roll: 90 };
		MakeContinousFireworks();
		expect(state.spawn.mock.calls[1][1].x).toBeGreaterThan(0);
	});
});
