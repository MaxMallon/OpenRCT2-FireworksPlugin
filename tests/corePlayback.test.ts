import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Effect, EffectType, EmitterEffect } from "../src/fireworks/structures/Effect";
import { LoadColours, ShellColours } from "../src/fireworks/structures/ColourStructures";
import { Shell, ShotHeadType } from "../src/fireworks/structures/Firework";
import { Load } from "../src/fireworks/structures/Load";
import { Sequence, SequenceEntry, SequenceItemType } from "../src/fireworks/structures/Sequence";
import { ShellLoad } from "../src/fireworks/structures/ShellLoad";
import {
	AddFireworkToEmit, AddFireworkToExplode, AddFireworksPlayer, FireWorksLoop, getExplosionsSnapshot, getPlayersSnapshot,
	burstLoad, fireEffects, isFireworksActivityInProgress, LoadFireworks, MakeContinousFireworks, MakeLaunchedFireworks, restorePlayersFromSnapshot, Stop
} from "../src/fireworks/fireworksEffectsPlayer";

const state = vi.hoisted(() => ({
	tick: 0,
	active: true,
	interrupt: true,
	shells: new Map(),
	groundEffects: new Map(),
	loads: new Map(),
	sequences: new Map(),
	spawn: vi.fn(),
	made: vi.fn(),
	skipped: vi.fn(),
	launchSound: vi.fn(),
	burstSound: vi.fn(),
	smallLaunchSound: vi.fn(),
	entities: new Map<number, unknown>()
}));

vi.mock("../src/audio/fireworkAudio", () => ({
	fireworkAudio: { playShellLaunch: state.launchSound, playShellBurst: state.burstSound, playSmallLaunch: state.smallLaunchSound }
}));

vi.mock("../src/img/images", () => ({
	GetColouredEffectSprite: () => 0,
	sprite: () => "",
	customImageFor: () => 0
}));

vi.mock("../src/fireworks/persistent", () => ({
	get effectTick() { return state.tick; },
	incrementEffectTick: () => { state.tick++; },
	get fireworkEffectsActive() { return state.active; },
	setFireworkEffectsActive: (value: boolean) => { state.active = value; },
	get interruptWhenTooManyParticles() { return state.interrupt; },
	shellMap: state.shells,
	groundEffectMap: state.groundEffects,
	loadMap: state.loads,
	resolveSequence: (name: string) => state.sequences.get(name.trim()),
	resolveLoad: (name: string) => state.loads.get(name.trim()),
	GetConfiguredColourSequence: () => undefined,
	GetShellByName: () => undefined,
	GetGroundEffectByName: () => undefined,
	GetLoadByName: () => undefined,
	getLaunchSiteByName: () => undefined,
	resolveLaunchSitePosition: (position: string | CoordsXYZ) => typeof position === "string"
		? (position === "site" ? { x: 10, y: 20, z: 30 } : undefined)
		: position
}));

vi.mock("../src/fireworks/particleSpawner", () => ({
	SpawnLight: state.spawn,
	SpawnLightCluster: state.spawn,
	IncrementDelayedShotsCount: () => {},
	IncrementLaunchedShotsCount: () => {},
	IncrementSkippedShotsCount: state.skipped
}));

class MarkerEffect extends Effect {
	override readonly className: string = "MarkerEffect";
	constructor(public label: string) {
		super(EffectType.Sphere, new LoadColours([], "", false, ""));
	}
	override Make(posOri: CoordsXYZ): undefined {
		state.made(this.label, posOri.x);
		return undefined;
	}
}

class TestEmitter extends EmitterEffect {
	override readonly className: string = "TestEmitter";
	constructor(public label: string, timeLeft: number, position: string | CoordsXYZ = { x: 1, y: 1, z: 1 }) {
		super(EffectType.Fountain, timeLeft, timeLeft, new LoadColours([], "", false, ""), position);
	}
	override Make(): undefined {
		this.timeLeft--;
		state.made(this.label);
		return undefined;
	}
}

function particle(id: number, x = 5): CrashedVehicleParticle {
	const entity = { id, x, y: 0, z: 0, timeToLive: 1, acceleration: { x: 0, y: 0, z: 0 } };
	state.entities.set(id, entity);
	return entity as unknown as CrashedVehicleParticle;
}

function shell(name: string, position = "site"): Shell {
	return Shell.fromGround(name, new ShellLoad("main"), [], ShotHeadType.Small, false, 0.5, 3, position, new ShellColours(), 20, 10);
}

function entry(name: string, type: SequenceItemType, delay = 0): SequenceEntry {
	return new SequenceEntry(name, type, delay);
}

describe("fireworks playback robustness", () => {
	let nextId = 100;

	beforeEach(() => {
		state.tick = 0;
		state.active = true;
		state.interrupt = true;
		state.shells.clear();
		state.groundEffects.clear();
		state.loads.clear();
		state.sequences.clear();
		state.entities.clear();
		state.made.mockReset();
		state.skipped.mockReset();
		state.launchSound.mockReset();
		state.burstSound.mockReset();
		state.smallLaunchSound.mockReset();
		state.spawn.mockReset().mockImplementation(() => particle(nextId++));
		vi.stubGlobal("map", { getEntity: (id: number) => state.entities.get(id) });
		vi.stubGlobal("context", { subscribe: () => ({ dispose: () => {} }) });
		vi.spyOn(console, "log").mockImplementation(() => {});
	});
	afterEach(() => {
		Stop();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("drops a load whose head particle is gone instead of bursting it or retrying it", () => {
		const gone = particle(1);
		state.entities.delete(1);
		AddFireworkToExplode(new ShellLoad("", 1, gone, new Load([new MarkerEffect("gone")])));
		AddFireworkToExplode(new ShellLoad("", 1, particle(2, 7), new Load([new MarkerEffect("alive")])));

		MakeLaunchedFireworks();
		MakeLaunchedFireworks();

		expect(state.made.mock.calls).toEqual([["alive", 7]]);
		expect(getExplosionsSnapshot()).toEqual([]);
	});

	it("stops an emitter whose particle is gone and one without a launch site, and keeps the rest running", () => {
		const riding = new TestEmitter("riding", 5) as TestEmitter & { particle?: CrashedVehicleParticle };
		riding.particle = particle(3);
		state.entities.delete(3);
		AddFireworkToEmit(riding);
		AddFireworkToEmit(new TestEmitter("homeless", 5, "deleted site"));
		AddFireworkToEmit(new TestEmitter("good", 2));

		MakeContinousFireworks();
		expect(isFireworksActivityInProgress()).toBe(true);
		MakeContinousFireworks();

		expect(state.made.mock.calls).toEqual([["good"], ["good"]]);
		expect(isFireworksActivityInProgress()).toBe(false);
	});

	it("skips a shot that can never be lit and carries on with the rest of the sequence", () => {
		state.shells.set("real", shell("real"));
		state.shells.set("no site", shell("no site", "deleted site"));
		AddFireworksPlayer(new Sequence("show", [
			entry("missing", SequenceItemType.Shell),
			entry("no site", SequenceItemType.Shell),
			entry("missing", SequenceItemType.GroundEffect),
			entry("real", SequenceItemType.Shell)
		]));

		FireWorksLoop();

		expect(state.skipped).toHaveBeenCalledTimes(3);
		expect(state.spawn).toHaveBeenCalledTimes(1);
		expect(getPlayersSnapshot()).toEqual([]);
		expect(state.tick).toBe(1);
	});

	it("retries a shot that only failed for lack of particles and remembers the delay across a save", () => {
		state.shells.set("real", shell("real"));
		state.spawn.mockImplementation(() => null);
		AddFireworksPlayer(new Sequence("show", [entry("real", SequenceItemType.Shell)]));

		FireWorksLoop();
		FireWorksLoop();
		FireWorksLoop();

		const saved = JSON.parse(JSON.stringify(getPlayersSnapshot()));
		expect(saved).toHaveLength(1);
		expect(saved[0].tickOffset).toBe(3);
		expect(saved[0].sequencePath).toEqual(["show"]);

		restorePlayersFromSnapshot({ ticks: state.tick, fireworkEffectsActive: true, interruptWhenTooManyParticles: true, players: saved });
		expect(getPlayersSnapshot()[0].tickOffset).toBe(3);

		state.spawn.mockImplementation(() => particle(nextId++));
		FireWorksLoop();
		expect(getPlayersSnapshot()).toEqual([]);
	});

	it("does not start a sequence again from inside itself", () => {
		const outer = new Sequence("outer", [entry("inner", SequenceItemType.Sequence)]);
		const inner = new Sequence("inner", [entry("outer", SequenceItemType.Sequence), entry("inner", SequenceItemType.Sequence)]);
		state.sequences.set("outer", outer);
		state.sequences.set("inner", inner);
		AddFireworksPlayer(outer);

		for (let tick = 0; tick < 20; tick++) FireWorksLoop();

		expect(isFireworksActivityInProgress()).toBe(false);
	});

	it("plays a launch sound for a shell from the ground, with its height, load size and launch site", () => {
		state.loads.set("main", new Load([new MarkerEffect("main")], "main"));
		state.shells.set("Shot", shell("Shot"));
		AddFireworksPlayer(new Sequence("show", [entry("Shot", SequenceItemType.Shell)]));

		FireWorksLoop();

		expect(state.launchSound).toHaveBeenCalledTimes(1);
		expect(state.launchSound).toHaveBeenCalledWith(20, Load.defaultSize, { x: 10, y: 20, z: 30 });
	});

	it("plays the small launch sound for a comet, with its height", () => {
		const comet = shell("Comet");
		comet.isComet = true;
		state.shells.set("Comet", comet);
		AddFireworksPlayer(new Sequence("show", [entry("Comet", SequenceItemType.Shell)]));

		FireWorksLoop();

		expect(state.smallLaunchSound).toHaveBeenCalledWith(20, { x: 10, y: 20, z: 30 });
		expect(state.launchSound).not.toHaveBeenCalled();
	});

	it("plays no burst sound for a load that is empty or holds only crackles", () => {
		AddFireworkToExplode(new ShellLoad("", 1, particle(9, 40), new Load([])));

		MakeLaunchedFireworks();

		expect(state.burstSound).not.toHaveBeenCalled();
	});

	it("plays no launch sound for a shell that another effect bursts out in the air", () => {
		LoadFireworks(Shell.fromBurst("Sub", new ShellLoad("main"), [], ShotHeadType.Small, false, 0.5, 3, { x: 1, y: 2, z: 3 }));

		FireWorksLoop();

		expect(state.spawn).toHaveBeenCalled();
		expect(state.launchSound).not.toHaveBeenCalled();
	});

	it("plays a burst sound with the load's size where the shell bursts", () => {
		const big = new Load([new MarkerEffect("big")], "big");
		big.getSize = () => 5;
		AddFireworkToExplode(new ShellLoad("", 1, particle(9, 40), big));

		MakeLaunchedFireworks();

		expect(state.burstSound).toHaveBeenCalledWith(5, { x: 40, y: 0, z: 0 });
	});

	it("bursts a load with its bang, as the load tab's test does, but a support effect's effects without one", () => {
		const load = new Load([new MarkerEffect("tested")], "tested");
		load.getSize = () => 4;
		const position = { x: 7, y: 8, z: 900 };

		burstLoad(load, position, { x: 0, y: 0, z: 0 });
		expect(state.burstSound).toHaveBeenCalledWith(4, position);
		expect(state.made).toHaveBeenCalledWith("tested", 7);

		state.burstSound.mockClear();
		fireEffects(load.effects, position, { x: 0, y: 0, z: 0 });
		expect(state.burstSound).not.toHaveBeenCalled();
	});

	it("bursts a load at the end of the flight on its particle's last tick, however long the flight", () => {
		const head = particle(8, 4);
		head.timeToLive = 3;
		AddFireworkToExplode(new ShellLoad("", ShellLoad.explodeAtEnd, head, new Load([new MarkerEffect("end")])));

		MakeLaunchedFireworks();
		head.timeToLive = 2;
		MakeLaunchedFireworks();
		expect(state.made).not.toHaveBeenCalled();

		head.timeToLive = 1;
		MakeLaunchedFireworks();
		expect(state.made).toHaveBeenCalledWith("end", 4);
	});

	it("still bursts a shell saved in the air when the game ran ahead of the plugin after loading", () => {
		// Saved by an older version: a countdown to the particle's last tick, from when it had 10 ticks to live
		const head = particle(8, 4);
		head.timeToLive = 8;
		state.loads.set("main", new Load([new MarkerEffect("late")], "main"));
		const saved = [{ loadName: "main", timeTillExplode: 9, particleId: head.id }];
		restorePlayersFromSnapshot({ ticks: 0, fireworkEffectsActive: true, interruptWhenTooManyParticles: true, players: [], pendingExplosions: saved });

		for (let ttl = 8; ttl > 1; ttl--) {
			head.timeToLive = ttl;
			MakeLaunchedFireworks();
		}
		expect(state.made).not.toHaveBeenCalled();
		head.timeToLive = 1;
		MakeLaunchedFireworks();
		expect(state.made).toHaveBeenCalledWith("late", 4);
	});

	it("saves the inline load of a shell in flight and bursts it after a reload", () => {
		const head = particle(8, 4);
		head.timeToLive = 10;
		AddFireworkToExplode(new ShellLoad("", 3, head, new Load([new MarkerEffect("inline")])));

		const saved = JSON.parse(JSON.stringify(getExplosionsSnapshot()));
		expect(saved[0].runtimeLoad.effects).toHaveLength(1);

		restorePlayersFromSnapshot({ ticks: 0, fireworkEffectsActive: true, interruptWhenTooManyParticles: true, players: [], pendingExplosions: saved });
		const restored = getExplosionsSnapshot();
		expect(restored).toHaveLength(1);
		expect(restored[0].runtimeLoad.effects).toHaveLength(1);
		expect(restored[0].timeTillExplode).toBe(3);
	});

	it("restores what it can from playback data with broken entries", () => {
		const broken: any = {
			ticks: 0,
			fireworkEffectsActive: true,
			interruptWhenTooManyParticles: true,
			players: [null, { fireworksToBeShot: "nonsense" }, { fireworksToBeShot: [{ itemName: "real", itemType: SequenceItemType.Shell }] }],
			pendingExplosions: [null, { loadName: "main", timeTillExplode: 2, particleId: particle(9).id }],
			pendingEmitters: "nonsense"
		};

		expect(() => restorePlayersFromSnapshot(broken)).not.toThrow();
		expect(getPlayersSnapshot()).toHaveLength(1);
		expect(getExplosionsSnapshot()).toHaveLength(1);
	});
});
