import { LoadColours } from "../../ColourStructures";
import { DegreeToRad } from "../../../helpers";
import { Effect, EffectType, SequenceProducingEffect } from "../../Effect";
import { Firework, GroundEffect, Shell } from "../../Firework";
import { Sequence, SequenceEntry, SequenceItemType } from "../../Sequence";
import type { ValidationContext, ValidationIssue } from "../../../usageChecker";
import { Reference, ReferenceKind, refersTo } from "../../Reference";
import { readName } from "../../../naming";

export enum FanLaunchMode {
	OneSite = "one-site",
	Offsets = "offsets",
	MultiSite = "multi-site"
}

export enum FanFireOrder {
	LeftToRight = "left-to-right",
	RightToLeft = "right-to-left",
	MiddleOut = "middle-to-outwards",
	OutsideIn = "outwards-to-middle",
	Random = "random"
}

export enum FanProfile {
	Flat = "flat-top",
	Concave = "concave-top",
	Convex = "convex-top",
	DiagonalLeft = "diagonal-left-top",
	DiagonalRight = "diagonal-right-top"
}

export interface FanSettings {
	numberShots: number; // shots in the fan when launching from one site
	fanAngle: number; // degrees, total width of the fan
	fanOrientation: number; // degrees, rotates the plane of the fan around its centre axis (also the line of the offset sites)
	azimuth: number; // degrees, horizontal direction the centre of the fan points towards
	tilt: number; // degrees from straight up the centre of the fan points towards
	invert: boolean; // reverse the fan so the edge trajectories point toward the centre
	launchMode: FanLaunchMode;
	siteSpacing: number; // offsets mode: world units between virtual sites
	siteCount: number; // offsets mode: number of virtual sites (= shots)
	siteNames: string[]; // multi-site mode: launch sites, in order from left to right
	fireOrder: FanFireOrder;
	delay: number; // ticks between consecutive firings, 0 fires everything at once
	profile: FanProfile;
	profileDepth: number; // percentage of the height lost by the lowest shots of the profile
}

export const DEFAULT_FAN_SETTINGS: FanSettings = {
	numberShots: 5,
	fanAngle: 45,
	fanOrientation: 0,
	azimuth: 0,
	tilt: 0,
	invert: false,
	launchMode: FanLaunchMode.OneSite,
	siteSpacing: 4,
	siteCount: 5,
	siteNames: [],
	fireOrder: FanFireOrder.LeftToRight,
	delay: 0,
	profile: FanProfile.Flat,
	profileDepth: 30
};

function parseEnum<T extends string>(enumObject: { [key: string]: T }, value: any, fallback: T): T {
	for (const key of Object.keys(enumObject)) {
		if (enumObject[key] === value) return enumObject[key];
	}
	return fallback;
}

/** Reads the shared fan settings from park data. `numberShots` falls back to the field name older saves used. */
export function parseFanSettings(effect: any, legacyNumberShots?: number): FanSettings {
	const d = DEFAULT_FAN_SETTINGS;
	return {
		numberShots: effect?.numberShots ?? legacyNumberShots ?? d.numberShots,
		fanAngle: effect?.fanAngle ?? d.fanAngle,
		fanOrientation: effect?.fanOrientation ?? d.fanOrientation,
		azimuth: effect?.azimuth ?? d.azimuth,
		tilt: effect?.tilt ?? d.tilt,
		invert: effect?.invert ?? d.invert,
		launchMode: parseEnum(FanLaunchMode, effect?.launchMode, d.launchMode),
		siteSpacing: effect?.siteSpacing ?? d.siteSpacing,
		siteCount: effect?.siteCount ?? d.siteCount,
		siteNames: Array.isArray(effect?.siteNames) ? effect.siteNames.map((name: unknown) => readName(name)) : [],
		fireOrder: parseEnum(FanFireOrder, effect?.fireOrder, d.fireOrder),
		delay: effect?.delay ?? d.delay,
		profile: parseEnum(FanProfile, effect?.profile, d.profile),
		profileDepth: effect?.profileDepth ?? d.profileDepth
	};
}

/** Above this fan angle, in degrees, only the convex profile can be used. */
export const FAN_FREE_PROFILE_MAX_ANGLE = 30;

function fanHasOneSite(settings: FanSettings): boolean {
	if (settings.launchMode === FanLaunchMode.Offsets) return Math.floor(settings.siteCount) <= 1;
	if (settings.launchMode === FanLaunchMode.MultiSite) return settings.siteNames.length <= 1;
	return true;
}

export function normalizeFanSettings(settings: FanSettings): FanSettings {
	const normalized = { ...settings, siteNames: settings.siteNames.slice() };
	if (fanHasOneSite(normalized)) normalized.fanAngle = Math.max(10, normalized.fanAngle);
	if (normalized.fanAngle > FAN_FREE_PROFILE_MAX_ANGLE && normalized.profile !== FanProfile.Convex) normalized.profile = FanProfile.Convex;
	return normalized;
}

function rotateZ(x: number, y: number, degrees: number): { x: number; y: number } {
	const a = DegreeToRad(degrees);
	return { x: x * Math.cos(a) + y * Math.sin(a), y: -x * Math.sin(a) + y * Math.cos(a) };
}

/** Rotates a vector around a unit axis (Rodrigues' formula). */
function rotateAround(v: CoordsXYZ, axis: CoordsXYZ, radians: number): CoordsXYZ {
	const c = Math.cos(radians);
	const s = Math.sin(radians);
	const d = axis.x * v.x + axis.y * v.y + axis.z * v.z;
	return {
		x: v.x * c + (axis.y * v.z - axis.z * v.y) * s + axis.x * d * (1 - c),
		y: v.y * c + (axis.z * v.x - axis.x * v.z) * s + axis.y * d * (1 - c),
		z: v.z * c + (axis.x * v.y - axis.y * v.x) * s + axis.z * d * (1 - c)
	};
}

/**
 * Shared behaviour of the fan effects: a row of shots spread over a fan, fired as a sequence.
 * Subclasses only decide what a single shot of the fan is.
 */
export abstract class FanEffect extends SequenceProducingEffect {
	public numberShots: number;
	public fanAngle: number;
	public fanOrientation: number;
	public azimuth: number;
	public tilt: number;
	public invert: boolean;
	public launchMode: FanLaunchMode;
	public siteSpacing: number;
	public siteCount: number;
	public siteNames: string[];
	public fireOrder: FanFireOrder;
	public delay: number;
	public profile: FanProfile;
	public profileDepth: number;

	constructor(type: EffectType, colours: LoadColours, public extraLongevity: number, public timeTillStall: number, settings: FanSettings) {
		super(type, colours);
		const normalized = normalizeFanSettings(settings);
		this.numberShots = normalized.numberShots;
		this.fanAngle = normalized.fanAngle;
		this.fanOrientation = normalized.fanOrientation;
		this.azimuth = normalized.azimuth;
		this.tilt = normalized.tilt;
		this.invert = normalized.invert;
		this.launchMode = normalized.launchMode;
		this.siteSpacing = normalized.siteSpacing;
		this.siteCount = normalized.siteCount;
		this.siteNames = normalized.siteNames;
		this.fireOrder = normalized.fireOrder;
		this.delay = normalized.delay;
		this.profile = normalized.profile;
		this.profileDepth = normalized.profileDepth;
	}

	/** Duration of a single shot from the moment it fires. */
	protected abstract get shotDuration(): number;

	/** Builds one shot of the fan. */
	protected abstract createShot(index: number, shotCount: number, position: string | CoordsXYZ, offset: CoordsXYZ | undefined, azimuth: number, tilt: number, timeTillStall: number): Firework | undefined;

	/** Multi-site without any site picked behaves as a single site. */
	private get effectiveMode(): FanLaunchMode {
		if (this.launchMode === FanLaunchMode.MultiSite) {
			return this.siteNames.length > 0 ? FanLaunchMode.MultiSite : FanLaunchMode.OneSite;
		}
		return this.launchMode === FanLaunchMode.Offsets ? FanLaunchMode.Offsets : FanLaunchMode.OneSite;
	}

	get shotCount(): number {
		switch (this.effectiveMode) {
			case FanLaunchMode.Offsets: return Math.max(1, Math.floor(this.siteCount));
			case FanLaunchMode.MultiSite: return this.siteNames.length;
			default: return Math.max(1, Math.floor(this.numberShots));
		}
	}

	/** A fan uses a launch site when it fires from it in multi-site mode. */
	override uses(ref: Reference): boolean {
		if (ref.kind === ReferenceKind.LaunchSite) {
			return this.launchMode === FanLaunchMode.MultiSite && this.siteNames.some(name => refersTo(name, ref));
		}
		return super.uses(ref);
	}

	/** The site list is kept when the fan switches away from multi-site mode, so it can name a site without using it. */
	override mentions(ref: Reference): boolean {
		return (ref.kind === ReferenceKind.LaunchSite && this.siteNames.some(name => refersTo(name, ref))) || super.mentions(ref);
	}

	override describeUse(ref: Reference): string | undefined {
		return ref.kind === ReferenceKind.LaunchSite && this.uses(ref) ? "fan effect launch site" : super.describeUse(ref);
	}

	/** A deleted launch site is dropped from the site list. */
	override removeReference(ref: Reference): boolean {
		if (ref.kind === ReferenceKind.LaunchSite) this.siteNames = this.siteNames.filter(name => !refersTo(name, ref));
		return super.removeReference(ref);
	}

	override isValid(ctx: ValidationContext, issues: ValidationIssue[], path: string): boolean {
		let valid = super.isValid(ctx, issues, path);
		if (this.launchMode === FanLaunchMode.MultiSite) {
			for (const name of this.siteNames) {
				if (!ctx.launchSites.some(s => s.name === name)) {
					issues.push({ path, problem: `Launch site "${name}" not found` });
					valid = false;
				}
			}
		}
		return valid;
	}

	override getDuration(): number {
		return (this.getFireGroups().length - 1) * this.delay + this.shotDuration;
	}

	override produceSequence(origin: CoordsXYZ): Sequence {
		this.LoadColoursFromSequence(); // ensure colours are up to date
		const items: SequenceEntry[] = [];
		const groups = this.getFireGroups();
		for (let g = 0; g < groups.length; g++) {
			for (let k = 0; k < groups[g].length; k++) {
				const index = groups[g][k];
				const item = this.buildRuntimeItem(index, origin);
				if (!item) continue;
				const entry = new SequenceEntry(
					"",
					item instanceof Shell ? SequenceItemType.Shell : SequenceItemType.GroundEffect,
					items.length === 0 || k > 0 ? 0 : this.delay,
					0,
					true,
					item
				);
				entry.runtimeRebuild = { effect: this.toParkData(), index, shot: index, origin: { x: origin.x, y: origin.y, z: origin.z } };
				items.push(entry);
			}
		}
		return new Sequence("", items);
	}

	override buildRuntimeItem(index: number, origin: CoordsXYZ, _shot: number = index): Firework | undefined {
		const count = this.shotCount;
		if (index < 0 || index >= count) return undefined;
		const site = this.siteFor(index, count, origin);
		const angles = this.anglesFor(index, count);
		return this.createShot(index, count, site.position, site.offset, angles.azimuth, angles.tilt, this.stallFor(index, count));
	}

	/** Time till stall of one shot, after the height profile and the correction for its trajectory angle. */
	private stallFor(index: number, count: number): number {
		return this.timeTillStall * Math.sqrt(this.profileHeightFactor(index, count)) * this.verticalSpeedCorrection(this.deflectionFor(index, count));
	}

	/** The longest time till stall any shot of the fan gets. */
	protected get longestStall(): number {
		const count = this.shotCount;
		let longest = 0;
		for (let index = 0; index < count; index++) {
			longest = Math.max(longest, this.stallFor(index, count));
		}
		return longest;
	}

	/** Groups of fan positions (0 = leftmost), fired together, in the order they fire. */
	getFireGroups(): number[][] {
		const n = this.shotCount;
		const singles = (indices: number[]): number[][] => indices.map(i => [i]);
		const ascending: number[] = [];
		for (let i = 0; i < n; i++) ascending.push(i);

		switch (this.fireOrder) {
			case FanFireOrder.RightToLeft:
				return singles(ascending.reverse());
			case FanFireOrder.MiddleOut:
				return this.middleOutGroups(n);
			case FanFireOrder.OutsideIn:
				return this.middleOutGroups(n).reverse();
			case FanFireOrder.Random:
				for (let i = n - 1; i > 0; i--) {
					const j = Math.floor(Math.random() * (i + 1));
					const t = ascending[i]; ascending[i] = ascending[j]; ascending[j] = t;
				}
				return singles(ascending);
			case FanFireOrder.LeftToRight:
			default:
				return singles(ascending);
		}
	}

	/** The middle shot alone when there is an odd number, then pairs mirrored around the middle. */
	private middleOutGroups(n: number): number[][] {
		const groups: number[][] = [];
		if (n % 2 === 1) {
			const middle = (n - 1) / 2;
			groups.push([middle]);
			for (let k = 1; k <= middle; k++) groups.push([middle - k, middle + k]);
		} else {
			const half = n / 2;
			for (let k = 0; k < half; k++) groups.push([half - 1 - k, half + k]);
		}
		return groups;
	}

	/** Position along the fan from -1 (leftmost) to 1 (rightmost). */
	private fanPosition(index: number, count: number): number {
		return count > 1 ? 2 * index / (count - 1) - 1 : 0;
	}

	/** Requested relative apex height, before correcting for the shot's trajectory angle. */
	private profileHeightFactor(index: number, count: number): number {
		if (count <= 1) return 1;
		const t = this.fanPosition(index, count);
		const depth = Math.max(0, Math.min(0.95, this.profileDepth / 100));
		switch (this.profile) {
			case FanProfile.Convex: return 1 - depth * t * t;
			case FanProfile.Concave: return 1 - depth * (1 - t * t);
			case FanProfile.DiagonalLeft: return 1 - depth * (1 - t) / 2;
			case FanProfile.DiagonalRight: return 1 - depth * (1 + t) / 2;
			case FanProfile.Flat:
			default: return 1;
		}
	}

	/**
	 * Launch speed is proportional to timeTillStall, while the achieved height is
	 * proportional to the square of its vertical speed. Without this correction,
	 * every non-zero fan angle makes the nominally flat top sag at the edges.
	 * It is based on how far the shot is deflected within the fan itself (the fan
	 * before it is tilted), so a tilted fan keeps the speeds of an upright fan
	 * instead of being slowed down relative to where the whole fan points.
	 * The +3 degrees is applied by both ground launch implementations. The
	 * correction is tapered out because the game has no separate horizontal-speed
	 * control; compensating near-horizontal shots makes them skim the ground.
	 */
	private verticalSpeedCorrection(deflectionDegrees: number): number {
		const distanceFromVertical = Math.abs(deflectionDegrees);
		const vertical = Math.cos(DegreeToRad(Math.min(177, distanceFromVertical + 3)));
		const centreVertical = Math.cos(DegreeToRad(3));
		if (vertical <= 0.001) return 1;

		const required = centreVertical / vertical;
		const correctionLimit = distanceFromVertical >= 45
			? 1
			: 1 + (45 - distanceFromVertical) / 45 * 0.25;
		return Math.min(required, correctionLimit);
	}

	/** Angle in degrees of a shot from the centre of the fan, within the fan plane. */
	private deflectionFor(index: number, count: number): number {
		return this.fanAngle / 2 * this.fanPosition(index, count) * (this.invert ? -1 : 1);
	}

	private siteFor(index: number, count: number, origin: CoordsXYZ): { position: string | CoordsXYZ; offset?: CoordsXYZ } {
		const home: string | CoordsXYZ = this.launchSite || origin;
		switch (this.effectiveMode) {
			case FanLaunchMode.MultiSite:
				return { position: this.siteNames[index] };
			case FanLaunchMode.Offsets: {
				const distance = (index - (count - 1) / 2) * this.siteSpacing;
				const along = rotateZ(0, distance, this.fanOrientation);
				return { position: home, offset: { x: along.x, y: along.y, z: 0 } };
			}
			default:
				return { position: home };
		}
	}

	/**
	 * Shot direction. The fan is first built pointing straight up, spreading along the
	 * fan orientation. The whole fan is then tilted as one rigid body towards the azimuth,
	 * so a fan of angle 0 is a single shot at (azimuth, tilt), and with tilt 0 the
	 * orientation behaves as it does for an upright fan, whatever the azimuth.
	 */
	private anglesFor(index: number, count: number): { azimuth: number; tilt: number } {
		const deflection = DegreeToRad(this.deflectionFor(index, count));
		const orientation = DegreeToRad(this.fanOrientation);
		const azimuth = DegreeToRad(this.azimuth);
		const upright = {
			x: Math.sin(deflection) * Math.sin(orientation),
			y: Math.sin(deflection) * Math.cos(orientation),
			z: Math.cos(deflection)
		};
		// Horizontal axis around which straight up swings towards the azimuth direction
		const tiltAxis = { x: -Math.cos(azimuth), y: Math.sin(azimuth), z: 0 };
		const world = rotateAround(upright, tiltAxis, DegreeToRad(this.tilt));

		return {
			azimuth: Math.atan2(world.x, world.y) * 180 / Math.PI,
			tilt: Math.acos(Math.max(-1, Math.min(1, world.z))) * 180 / Math.PI
		};
	}

	protected static groundEffectAt(effects: Effect[], position: string | CoordsXYZ, offset: CoordsXYZ | undefined): GroundEffect {
		return typeof position === "string"
			? new GroundEffect(effects, "", position, undefined, offset)
			: new GroundEffect(effects, "", "", position, offset);
	}
}
