import { Colour } from "openrct2-flexui";
import { counterGravity1sec, DegreeToRad, tilePerSecond } from "../../../helpers";
import { SpawnLight } from "../../../particleSpawner";
import { ColourOverridable, LoadColours, ShellColours } from "../../ColourStructures";
import { ColourOverrideResolver, Effect, EffectCloneLoad, EffectType } from "../../Effect";
import { Shell, ShotHeadType } from "../../Firework";
import { Load } from "../../Load";
import { ShellLoad } from "../../ShellLoad";
import { CrackleEffect } from "../EmitterEffects/crackleEffect";
import { SprayEffectFromAir } from "./sprayEffect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import { getLoad } from "../../lookups";
import type { ValidationContext, ValidationIssue } from "../../Validation";
import { Reference, ReferenceKind, refersTo } from "../../Reference";
import { readName } from "../../../naming";

export type PrecisionBurstItemType = "Spray" | "Comet" | "Load";

export interface PrecisionBurstItem {
	type: PrecisionBurstItemType;
	colour: ColourOverridable;
	azimuth: number;
	tilt: number;
	lifetime: number;
	speed: number;
	particleCount: number;
	diameterAngle: number;
	longitudinalSpread: number;
	bigHead: boolean;
	trail: boolean;
	trailLength: number;
	burst: boolean;
	crackle: boolean;
	trailColour: ColourOverridable;
	crackleColour: ColourOverridable;
	loadName: string;
	loadAzimuth: number;
	loadTilt: number;
	loadRandomAngle: boolean;
	runtimeLoad?: Load; // Not persisted; an overridden copy of the load to launch instead of the stored one
}

export function createPrecisionBurstItem(type: PrecisionBurstItemType): PrecisionBurstItem {
	return {
		type,
		colour: new ColourOverridable(Colour.BrightYellow),
		azimuth: 0,
		tilt: 0,
		lifetime: 60,
		speed: 8,
		particleCount: 12,
		diameterAngle: 15,
		longitudinalSpread: 0.7,
		bigHead: true,
		trail: true,
		trailLength: 40,
		burst: false,
		crackle: false,
		trailColour: new ColourOverridable(Colour.BrightYellow),
		crackleColour: new ColourOverridable(Colour.BrightYellow),
		loadName: "",
		loadAzimuth: 0,
		loadTilt: 0,
		loadRandomAngle: false
	};
}

export function precisionBurstItemSprite(item: PrecisionBurstItem): string {
	if (item.type === "Load") {
		const load = getLoad(item.loadName);
		return load ? load.GetSpriteString() : sprite(GetColouredEffectSprite("effectCometMine", item.colour.colour));
	}
	const icon = item.type === "Spray" ? "effectSprayMine" : "effectCometMine";
	return sprite(GetColouredEffectSprite(icon, item.colour.colour));
}

class PrecisionBurstEndpointEffect extends Effect {
	constructor(private colour: Colour) {
		super(EffectType.PrecisionBurst, new LoadColours([], "", false, "", {}));
	}

	override Make(posOri: CoordsXYZ, velocity: CoordsXYZ): Effect | undefined {
		for (let index = 0; index < 12; index++) {
			const angle = Math.PI * 2 * index / 12;
			SpawnLight(posOri, {
				x: velocity.x + Math.cos(angle) * tilePerSecond,
				y: velocity.y + Math.sin(angle) * tilePerSecond,
				z: velocity.z
			}, this.colour, this.colour, 30);
		}
		return undefined;
	}
}

export class PrecisionBurstEffect extends Effect {
	override readonly className: string = "PrecisionBurstEffect";

	constructor(public items: PrecisionBurstItem[] = []) {
		super(EffectType.PrecisionBurst, new LoadColours([], "", false, "", {}));
	}

	override applyColourOverride(resolve: ColourOverrideResolver): void {
		for (const item of this.items) {
			item.colour = resolve(item.colour);
			item.trailColour = resolve(item.trailColour);
			item.crackleColour = resolve(item.crackleColour);
		}
	}

	override cloneNestedState(clone: Effect, cloneLoad: EffectCloneLoad): void {
		(clone as PrecisionBurstEffect).items = this.items.map(item => {
			const copy: PrecisionBurstItem = {
				...item,
				colour: ColourOverridable.fromParkData(item.colour),
				trailColour: ColourOverridable.fromParkData(item.trailColour),
				crackleColour: ColourOverridable.fromParkData(item.crackleColour)
			};
			if (item.runtimeLoad) copy.runtimeLoad = cloneLoad(item.runtimeLoad);
			return copy;
		});
	}

	override applyNestedLoadOverrides(resolveLoad: (name: string) => Load | undefined, applyLoad: (load: Load) => Load): void {
		for (const item of this.items) {
			if (item.type !== "Load") continue;
			const sourceLoad = item.runtimeLoad ?? resolveLoad(item.loadName);
			if (sourceLoad) item.runtimeLoad = applyLoad(sourceLoad);
		}
	}

	override toParkData(): any {
		return {
			...super.toParkData(),
			items: this.items.map(PrecisionBurstEffect.withoutRuntimeLoad)
		};
	}

	private static withoutRuntimeLoad(item: PrecisionBurstItem): PrecisionBurstItem {
		const persisted = { ...item };
		delete persisted.runtimeLoad;
		return persisted;
	}

	static fromParkData(effect: any): PrecisionBurstEffect {
		const items = Array.isArray(effect?.items) ? effect.items.map((item: any) => {
			const type: PrecisionBurstItemType = item?.type === "Spray" ? "Spray" : item?.type === "Load" ? "Load" : "Comet";
			const legacySingleParticle = item?.type === "Single Particle";
			return PrecisionBurstEffect.withoutRuntimeLoad({
				...createPrecisionBurstItem(type),
				...item,
				type,
				loadName: readName(item?.loadName),
				colour: ColourOverridable.fromParkData(item?.colour),
				trailColour: ColourOverridable.fromParkData(item?.trailColour),
				crackleColour: ColourOverridable.fromParkData(item?.crackleColour),
				bigHead: legacySingleParticle ? false : item?.bigHead ?? true,
				trail: legacySingleParticle ? false : item?.trail ?? true,
				trailLength: item?.trailLength ?? 40,
				particleCount: item?.particleCount ?? 12
			});
		}) : [];
		return new PrecisionBurstEffect(items);
	}

	/**
	 * Sized between how fast and how much it shoots out, as a sphere is: a sphere's particles fly at its Size in tiles per
	 * second, the unit of an item's Speed, and its presets S to XL have about 50 to 800 particles, about the square of
	 * 5.7 times their Size. So the size is the geometric mean of the average speed of what it shoots out and the square
	 * root of how much, divided by 5.7. A spray counts its particles, a comet 1 or 5 with a big head, a load 1 as it
	 * bursts with its own sound. At most 6, like the other effects.
	 */
	override getSize(): number | undefined {
		if (this.items.length === 0) return undefined;
		let count = 0;
		let speedSum = 0;
		for (const item of this.items) {
			const itemCount = item.type === "Spray" ? item.particleCount : item.type === "Comet" && item.bigHead ? 5 : 1;
			count += itemCount;
			speedSum += itemCount * item.speed;
		}
		return Math.min(6, Math.sqrt(speedSum / count * Math.sqrt(count) / 5.7));
	}

	override getDuration(): number {
		return this.items.reduce((duration, item) => {
			if (item.type === "Load") {
				return Math.max(duration, item.lifetime + ((item.runtimeLoad ?? getLoad(item.loadName))?.getDuration() ?? 0));
			}
			// Spray particles live up to 30 ticks beyond the configured lifetime
			if (item.type === "Spray") {
				return Math.max(duration, item.lifetime + 30);
			}
			return Math.max(duration, item.lifetime + (item.burst || item.crackle ? 40 : 0));
		}, 0);
	}

	override referencedLoadNames(): string[] {
		return this.items
			.filter(item => item.type === "Load")
			.map(item => item.loadName)
			.filter(name => name.length > 0);
	}

	override describeUse(ref: Reference): string | undefined {
		return ref.kind === ReferenceKind.Load && this.uses(ref) ? "Precision Burst load" : super.describeUse(ref);
	}

	/** A load item of a deleted load keeps its slot, with no load selected. */
	override removeReference(ref: Reference): boolean {
		if (ref.kind === ReferenceKind.Load) {
			this.items = this.items.map(item => item.type === "Load" && refersTo(item.loadName, ref) ? { ...item, loadName: "" } : item);
		}
		return super.removeReference(ref);
	}

	override isValid(ctx: ValidationContext, issues: ValidationIssue[], path: string): boolean {
		let valid = super.isValid(ctx, issues, path);
		for (let i = 0; i < this.items.length; i++) {
			const item = this.items[i];
			if (item.type !== "Load") {
				continue;
			}
			const loadName = item.loadName;
			if (!loadName) {
				issues.push({ path, problem: `Precision Burst item ${i + 1} has no load selected` });
				valid = false;
				continue;
			}
			const load = ctx.loadMap.get(loadName);
			if (!load) {
				issues.push({ path, problem: `Precision Burst load "${loadName}" not found` });
				valid = false;
			} else if (!load.isValid(ctx, issues, `${path} > Load "${loadName}"`)) {
				valid = false;
			}
		}
		return valid;
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): Effect | undefined {
		for (const item of this.items) {
			const velocity = this.velocityFor(item.azimuth, item.tilt, item.speed);
			if (item.type === "Spray") {
				this.makeSpray(posOri, item, velocity);
				continue;
			}
			// Comets/Loads use the same upward compensation as other launched firework particles.
			velocity.z += 1.5 * counterGravity1sec;
			if (item.type === "Load") {
				this.makeLoad(posOri, item, velocity);
				continue;
			}
			this.makeComet(posOri, item, velocity);
		}
		return undefined;
	}

	override GetSpriteString(): string {
		const colour = this.items[0]?.colour.colour ?? Colour.BrightYellow;
		return sprite(GetColouredEffectSprite("effectPrecisionBurst", colour));
	}

	private velocityFor(azimuth: number, tilt: number, speed: number): CoordsXYZ {
		const tiltRad = DegreeToRad(tilt);
		const azimuthRad = DegreeToRad(azimuth);
		const velocity = speed * tilePerSecond;
		return {
			x: Math.sin(azimuthRad) * Math.sin(tiltRad) * velocity,
			y: Math.cos(azimuthRad) * Math.sin(tiltRad) * velocity,
			z: Math.cos(tiltRad) * velocity
		};
	}

	private makeSpray(posOri: CoordsXYZ, item: PrecisionBurstItem, velocity: CoordsXYZ): void {
		const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y + velocity.z * velocity.z);
		const direction = speed > 0
			? { x: velocity.x / speed, y: velocity.y / speed, z: velocity.z / speed }
			: { x: 0, y: 0, z: 1 };
		new SprayEffectFromAir(
			item.particleCount,
			direction,
			item.lifetime,
			speed,
			item.diameterAngle,
			item.longitudinalSpread,
			item.colour.colour
		).Make(posOri, velocity);
	}

	private makeComet(posOri: CoordsXYZ, item: PrecisionBurstItem, velocity: CoordsXYZ): void {
		const terminalEffects: Effect[] = [];
		if (item.burst) {
			terminalEffects.push(new PrecisionBurstEndpointEffect(item.colour.colour));
		}
		if (item.crackle) {
			terminalEffects.push(new CrackleEffect(20, 3, 3, 1, item.crackleColour.colour, 0));
		}
		const comet = Shell.fromBurst(
			"",
			new ShellLoad("", ShellLoad.explodeAtEnd, undefined, new Load(terminalEffects)),
			[],
			item.bigHead ? ShotHeadType.Big : ShotHeadType.Small,
			item.trail,
			0.5,
			3,
			posOri,
			new ShellColours(item.colour, item.trailColour, item.trailColour),
			velocity,
			item.lifetime,
			0,
			0,
			false,
			item.trailLength
		);
		comet.Light();
	}

	private makeLoad(posOri: CoordsXYZ, item: PrecisionBurstItem, velocity: CoordsXYZ): void {
		const shellLoad = new ShellLoad(item.loadName, ShellLoad.explodeAtEnd, undefined, item.runtimeLoad);
		const comet = Shell.fromBurst(
			"",
			shellLoad,
			[],
			item.bigHead ? ShotHeadType.Big : ShotHeadType.Small,
			item.trail,
			0.5,
			3,
			posOri,
			new ShellColours(item.colour, item.trailColour, item.trailColour),
			velocity,
			item.lifetime,
			item.loadAzimuth,
			item.loadTilt,
			item.loadRandomAngle,
			item.trailLength
		);
		comet.Light();
	}
}