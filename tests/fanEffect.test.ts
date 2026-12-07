import { describe, expect, it, vi } from "vitest";
import { LoadColours } from "../src/fireworks/structures/ColourStructures";
import { CometFanEffect } from "../src/fireworks/structures/effects/burstEffects/cometFanEffect";
import { SprayFanEffect } from "../src/fireworks/structures/effects/burstEffects/sprayFanEffect";
import { DEFAULT_FAN_SETTINGS, FanFireOrder, FanLaunchMode, FanProfile, FanSettings } from "../src/fireworks/structures/effects/sequenceEffects/fanEffect";
import { GroundEffect, Shell } from "../src/fireworks/structures/Firework";

vi.mock("../src/fireworks/persistent", () => ({
	GetConfiguredColourSequence: () => undefined,
	loadMap: new Map()
}));

const colours = () => new LoadColours([], "", false, "solid", { head: 1, trail1: 2, trail2: 3, colour1: 4 });
const comet = (settings: Partial<FanSettings>) => new CometFanEffect(colours(), 0, 50, 0.5, 3, 40, { ...DEFAULT_FAN_SETTINGS, ...settings });
const origin = { x: 100, y: 100, z: 0 };

describe("fan fire order", () => {
	const groups = (order: FanFireOrder, n: number) => comet({ numberShots: n, fireOrder: order }).getFireGroups();
	it("fires left to right and right to left", () => {
		expect(groups(FanFireOrder.LeftToRight, 4)).toEqual([[0], [1], [2], [3]]);
		expect(groups(FanFireOrder.RightToLeft, 3)).toEqual([[2], [1], [0]]);
	});
	it("fires pairs from the middle out, the middle alone when odd", () => {
		expect(groups(FanFireOrder.MiddleOut, 5)).toEqual([[2], [1, 3], [0, 4]]);
		expect(groups(FanFireOrder.MiddleOut, 4)).toEqual([[1, 2], [0, 3]]);
		expect(groups(FanFireOrder.OutsideIn, 5)).toEqual([[0, 4], [1, 3], [2]]);
		expect(groups(FanFireOrder.OutsideIn, 4)).toEqual([[0, 3], [1, 2]]);
	});
	it("fires everything once in random order", () => {
		const flat = groups(FanFireOrder.Random, 6).map(g => g[0]).sort((a, b) => a - b);
		expect(flat).toEqual([0, 1, 2, 3, 4, 5]);
	});
});

describe("fan effect", () => {
	it("fires everything at once without delay and spaces groups with it", () => {
		const instant = comet({ numberShots: 5 }).produceSequence(origin);
		expect(instant.items.map(i => i.cumulativeTimeTillLight)).toEqual([0, 0, 0, 0, 0]);
		const timed = comet({ numberShots: 5, delay: 4, fireOrder: FanFireOrder.MiddleOut }).produceSequence(origin);
		expect(timed.items.map(i => i.cumulativeTimeTillLight)).toEqual([0, 4, 4, 8, 8]);
	});

	it("gives parallel shots with a fan angle of 0 pointed by azimuth and tilt, whatever the orientation", () => {
		for (const fanOrientation of [0, 37, 90, 200]) {
			const shells = comet({ launchMode: FanLaunchMode.Offsets, siteCount: 3, fanAngle: 0, tilt: 20, azimuth: 110, fanOrientation }).produceSequence(origin).items.map(i => i.runtimeItem as Shell);
			for (const s of shells) {
				expect(s.tilt).toBeCloseTo(20, 5);
				expect(s.azimuth).toBeCloseTo(110, 5);
			}
		}
	});

	it("inverts the fan so the edge trajectories cross toward the centre", () => {
		const shells = comet({ numberShots: 3, fanAngle: 60, invert: true }).produceSequence(origin).items.map(i => i.runtimeItem as Shell);
		expect(shells[0].azimuth).toBeCloseTo(0, 5);
		expect(shells[2].azimuth).toBeCloseTo(180, 5);
	});

	const direction = (s: Shell) => {
		const t = s.tilt * Math.PI / 180, a = s.azimuth * Math.PI / 180;
		return { x: Math.sin(t) * Math.sin(a), y: Math.sin(t) * Math.cos(a), z: Math.cos(t) };
	};
	const angleBetween = (a: CoordsXYZ, b: CoordsXYZ) => Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))) * 180 / Math.PI;
	const fanDirections = (settings: Partial<FanSettings>) => comet({ numberShots: 5, fanAngle: 60, ...settings }).produceSequence(origin).items.map(i => direction(i.runtimeItem as Shell));

	it("lets the orientation behave as before when pointing straight up, whatever the azimuth", () => {
		const a = fanDirections({ tilt: 0, azimuth: 0, fanOrientation: 90 });
		const b = fanDirections({ tilt: 0, azimuth: 123, fanOrientation: 90 });
		for (let i = 0; i < a.length; i++) expect(angleBetween(a[i], b[i])).toBeCloseTo(0, 4);
		const shells = comet({ numberShots: 3, fanAngle: 60, fanOrientation: 90, azimuth: 55 }).produceSequence(origin).items.map(i => i.runtimeItem as Shell);
		expect(shells[0].azimuth).toBeCloseTo(-90, 5);
		expect(shells[2].azimuth).toBeCloseTo(90, 5);
	});

	it("rotates the fan plane around the axis made by azimuth and tilt", () => {
		const centre = direction(comet({ fanAngle: 10, tilt: 40, azimuth: 70 }).produceSequence(origin).items[2].runtimeItem as Shell);
		for (const fanOrientation of [0, 45, 90, 135, 180, 270]) {
			const dirs = fanDirections({ tilt: 40, azimuth: 70, fanOrientation });
			expect(angleBetween(dirs[2], centre)).toBeCloseTo(0, 4);
			expect(angleBetween(dirs[0], centre)).toBeCloseTo(30, 4);
			expect(angleBetween(dirs[4], centre)).toBeCloseTo(30, 4);
			expect(angleBetween(dirs[0], dirs[4])).toBeCloseTo(60, 4);
		}
	});

	it("moves smoothly when sweeping the orientation of a tilted fan", () => {
		let previous = fanDirections({ tilt: 60, azimuth: 20, fanOrientation: 0 });
		for (let orientation = 5; orientation <= 360; orientation += 5) {
			const current = fanDirections({ tilt: 60, azimuth: 20, fanOrientation: orientation });
			for (let i = 0; i < current.length; i++) expect(angleBetween(previous[i], current[i])).toBeLessThan(5.5);
			previous = current;
		}
	});

	it("keeps the launch speeds of an upright fan when the fan is tilted sideways", () => {
		const speeds = (tilt: number) => comet({ numberShots: 5, fanAngle: 90, tilt, azimuth: 40, fanOrientation: 0 })
			.produceSequence(origin).items.map(i => (i.runtimeItem as Shell).timeTillStall);
		const upright = speeds(0);
		for (const tilt of [30, 60, 90]) {
			const tilted = speeds(tilt);
			for (let i = 0; i < upright.length; i++) expect(tilted[i]).toBeCloseTo(upright[i], 5);
		}
		expect(Math.min(...speeds(90))).toBeGreaterThan(40);
	});

	it("sends the upper half of a sideways fan upwards", () => {
		const shells = comet({ numberShots: 5, fanAngle: 120, tilt: 90, azimuth: 0, fanOrientation: 0 })
			.produceSequence(origin).items.map(i => i.runtimeItem as Shell);
		expect(shells[2].tilt).toBeCloseTo(90, 5);
		expect([shells[0].tilt, shells[4].tilt].sort((a, b) => a - b)).toEqual([expect.closeTo(30, 5), expect.closeTo(150, 5)]);
	});

	it("enforces one-site and profile angle limits", () => {
		const oneSite = comet({ launchMode: FanLaunchMode.OneSite, fanAngle: 0 });
		expect(oneSite.fanAngle).toBe(10);
		const wideFlat = comet({ launchMode: FanLaunchMode.Offsets, siteCount: 3, fanAngle: 31, profile: FanProfile.Flat });
		expect(wideFlat.profile).toBe(FanProfile.Convex);
		const narrowFlat = comet({ launchMode: FanLaunchMode.Offsets, siteCount: 3, fanAngle: 30, profile: FanProfile.Flat });
		expect(narrowFlat.profile).toBe(FanProfile.Flat);
		const oneSiteConcave = comet({ launchMode: FanLaunchMode.OneSite, fanAngle: 25, profile: FanProfile.Concave });
		expect(oneSiteConcave.profile).toBe(FanProfile.Concave);
	});

	it("bounds speed compensation for very wide fans", () => {
		const shells = comet({ numberShots: 5, fanAngle: 150, profile: FanProfile.Convex, profileDepth: 90 })
			.produceSequence(origin).items.map(i => i.runtimeItem as Shell);
		expect(shells.every(shell => Number.isFinite(shell.timeTillStall))).toBe(true);
		expect(Math.max(...shells.map(shell => shell.timeTillStall))).toBeLessThanOrEqual(50);
		expect(shells[0].timeTillStall).toBeCloseTo(50 * Math.sqrt(0.1), 5);
		expect(shells[4].timeTillStall).toBeCloseTo(50 * Math.sqrt(0.1), 5);
	});

	it("spreads the fan along its orientation", () => {
		const shells = comet({ numberShots: 3, fanAngle: 60 }).produceSequence(origin).items.map(i => i.runtimeItem as Shell);
		expect(shells[0].tilt).toBeCloseTo(30, 5);
		expect(shells[0].azimuth).toBeCloseTo(180, 5);
		expect(shells[1].tilt).toBeCloseTo(0, 5);
		expect(shells[2].azimuth).toBeCloseTo(0, 5);
	});

	it("shapes the top of the fan with the profile", () => {
		const stalls = (profile: FanProfile) => comet({ launchMode: FanLaunchMode.Offsets, siteCount: 5, fanAngle: 10, profile, profileDepth: 50 }).produceSequence(origin).items.map(i => (i.runtimeItem as Shell).timeTillStall);
		const physicalHeights = (profile: FanProfile) => comet({ launchMode: FanLaunchMode.Offsets, siteCount: 5, fanAngle: 10, profile, profileDepth: 50 }).produceSequence(origin).items.map(i => {
			const shell = i.runtimeItem as Shell;
			return Math.pow(shell.timeTillStall * Math.cos((shell.tilt + 3) * Math.PI / 180), 2);
		});
		expect(new Set(stalls(FanProfile.Flat)).size).toBeGreaterThan(1);
		expect(Math.max(...physicalHeights(FanProfile.Flat)) - Math.min(...physicalHeights(FanProfile.Flat))).toBeLessThan(0.001);
		const convex = stalls(FanProfile.Convex);
		expect(convex[2]).toBeGreaterThan(convex[0]);
		expect(convex[0]).toBeCloseTo(convex[4], 5);
		const concave = stalls(FanProfile.Concave);
		expect(concave[0]).toBeGreaterThan(concave[2]);
		const left = stalls(FanProfile.DiagonalLeft);
		expect(left[0]).toBeLessThan(left[4]);
		expect(left[4]).toBeGreaterThan(50);
		const right = stalls(FanProfile.DiagonalRight);
		expect(right[0]).toBeGreaterThan(right[4]);
	});

	it("applies the same physical profile correction to spray fans", () => {
		const getHeights = (profile: FanProfile) => new SprayFanEffect(
			15,
			0,
			50,
			colours(),
			{ ...DEFAULT_FAN_SETTINGS, launchMode: FanLaunchMode.Offsets, siteCount: 5, fanAngle: 10, profile, profileDepth: 50 }
		).produceSequence(origin).items.map(item => {
			const spray = (item.runtimeItem as GroundEffect).effects[0] as { timeTillStall: number; tiltBase: number };
			return Math.pow(spray.timeTillStall * Math.cos((spray.tiltBase + 3) * Math.PI / 180), 2);
		});

		const flat = getHeights(FanProfile.Flat);
		expect(Math.max(...flat) - Math.min(...flat)).toBeLessThan(0.001);
		const concave = getHeights(FanProfile.Concave);
		expect(concave[0]).toBeGreaterThan(concave[2]);
		expect(concave[0]).toBeCloseTo(concave[4], 5);
	});

	it("spreads virtual sites around the launch site in offsets mode", () => {
		const fan = comet({ launchMode: FanLaunchMode.Offsets, siteCount: 3, siteSpacing: 4, fanOrientation: 90, fanAngle: 0 });
		fan.launchSite = "Site A";
		const shells = fan.produceSequence(origin).items.map(i => i.runtimeItem as Shell);
		expect(shells.length).toBe(3);
		expect(shells.every(s => s.position === "Site A")).toBe(true);
		expect(shells.map(s => Math.round(s.positionOffset!.x) + 0)).toEqual([-4, 0, 4]);
		expect(shells.every(s => Math.abs(s.positionOffset!.y) < 1e-9)).toBe(true);
	});

	it("uses the chosen sites in order in multi-site mode", () => {
		const fan = comet({ launchMode: FanLaunchMode.MultiSite, siteNames: ["B", "A", "C"] });
		const shells = fan.produceSequence(origin).items.map(i => i.runtimeItem as Shell);
		expect(shells.map(s => s.position)).toEqual(["B", "A", "C"]);
	});

	it("falls back to one site when no multi-site sites are chosen", () => {
		const fan = comet({ launchMode: FanLaunchMode.MultiSite, siteNames: [], numberShots: 4 });
		expect(fan.produceSequence(origin).items.length).toBe(4);
	});

	it("builds sprays as support effects and round trips through park data", () => {
		const spray = new SprayFanEffect(15, 0, 38, colours(), { ...DEFAULT_FAN_SETTINGS, numberShots: 3, fireOrder: FanFireOrder.OutsideIn, profile: FanProfile.Convex, launchMode: FanLaunchMode.MultiSite, siteNames: ["A", "B"] });
		const restored = SprayFanEffect.fromParkData(JSON.parse(JSON.stringify(spray.toParkData())));
		expect(restored.fireOrder).toBe(FanFireOrder.OutsideIn);
		expect(restored.profile).toBe(FanProfile.Convex);
		expect(restored.siteNames).toEqual(["A", "B"]);
		const items = restored.produceSequence(origin).items;
		expect(items.length).toBe(2);
		expect(items[0].runtimeItem).toBeInstanceOf(GroundEffect);
		expect((items[0].runtimeItem as GroundEffect).position).toBe("A");
		expect(restored.buildRuntimeItem(1, origin)).toBeInstanceOf(GroundEffect);
	});

	it("reads legacy fan saves", () => {
		const legacy = CometFanEffect.fromParkData({ numberComets: 7, fanAngle: 80, fanOrientation: 10 });
		expect(legacy.numberShots).toBe(7);
		expect(legacy.fanAngle).toBe(80);
		expect(legacy.launchMode).toBe(FanLaunchMode.OneSite);
		expect(SprayFanEffect.fromParkData({ numberSprays: 4 }).numberShots).toBe(4);
	});
});
