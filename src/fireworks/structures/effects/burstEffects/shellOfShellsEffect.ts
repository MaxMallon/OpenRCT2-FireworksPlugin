
import { LoadColours, ShellColours } from "../../ColourStructures";
import { counterGravity1sec, tilePerSecond } from "../../../helpers";
import { BurstEffect, Effect, EffectCloneLoad, EffectCloneShellLoad, EffectType } from "../../Effect";
import { Shell, ShotHeadType } from "../../Firework";
import { Load } from "../../Load";
import { ShellLoad } from "../../ShellLoad";
import type { ValidationContext, ValidationIssue } from "../../Validation";
import { Reference, ReferenceKind, refersTo } from "../../Reference";
import { SphereEffect } from "./sphereEffect";
import { StarEffect } from "./starEffect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import { getLoad } from "../../lookups";
import { Colour } from "openrct2-flexui";

export class ShellOfShellsEffect extends BurstEffect {
	override readonly className: string = "ShellOfShellsEffect";

	/** How far the ticks the sub shells fly before they pop may differ from averageDelay, either way. */
	static readonly delaySpread = 10;

	constructor(public subSize: number, public subPhysicalSize: number, physicalSize: number, public numberSubShots: number, extraLongevity: number, colours: LoadColours, public subLoads: ShellLoad[] = [], public averageDelay: number = 110) {
		super(EffectType.ShellOfShells, 0, physicalSize, extraLongevity, colours);
		// Rebuild colourList from the named colours (excluding "heads") every time so
		// edits to the colours in the editor are always reflected in random selection.
		const namedColourValues: LoadColours["colourList"] = [];
		for (const key in colours.namedColours) {
			if (Object.prototype.hasOwnProperty.call(colours.namedColours, key) && key !== "heads") {
				const value = colours.namedColours[key];
				if (value.colour != Colour.Invisible)
					namedColourValues.push(value);
			}
		}
		if (namedColourValues.length > 0) {
			colours.setColourList(namedColourValues);
		}
	}

	override toParkData(): any {
		return {
			...super.toParkData(),
			subLoads: this.subLoads.map(sl => sl.toParkData())
		};
	}

	override referencedLoadNames(): string[] {
		return this.subLoads.map(sl => sl.loadName).filter(name => name.length > 0);
	}

	override describeUse(ref: Reference): string | undefined {
		return ref.kind === ReferenceKind.Load && this.uses(ref) ? "Shell of Shells sub-load" : super.describeUse(ref);
	}

	/** A deleted load is dropped from the sub-loads. */
	override removeReference(ref: Reference): boolean {
		if (ref.kind === ReferenceKind.Load) this.subLoads = this.subLoads.filter(sl => !refersTo(sl.loadName, ref));
		return super.removeReference(ref);
	}

	override isValid(ctx: ValidationContext, issues: ValidationIssue[], path: string): boolean {
		let valid = super.isValid(ctx, issues, path);
		if (this.colours.pattern === "custom-load" && this.subLoads.length === 0) {
			issues.push({ path, problem: "Shell of Shells uses custom loads but has no load selected" });
			valid = false;
		}
		for (let i = 0; i < this.subLoads.length; i++) {
			const sl = this.subLoads[i];
			const subLoadName = sl.loadName;
			if (subLoadName) {
				const load = ctx.loadMap.get(subLoadName);
				if (!load) {
					issues.push({ path, problem: `Shell of Shells sub-load "${subLoadName}" not found` });
					valid = false;
				} else if (!load.isValid(ctx, issues, `${path} > Sub-load "${subLoadName}"`)) {
					valid = false;
				}
			}
		}
		return valid;
	}

	static fromParkData(effect: any, _decodeEffect: (effect: any) => Effect): ShellOfShellsEffect {
		return new ShellOfShellsEffect(
			effect?.subSize ?? 0,
			effect?.subPhysicalSize ?? 0,
			effect?.physicalSize ?? 0,
			effect?.numberSubShots ?? 0,
			effect?.extraLongevity ?? 0,
			LoadColours.fromParkData(effect?.colours),
			(effect?.subLoads ?? []).map((entry: any) => ShellLoad.fromParkData(entry)),
			effect?.averageDelay ?? 110
		);
	}

	override cloneNestedState(clone: Effect, _cloneLoad: EffectCloneLoad, cloneShellLoad: EffectCloneShellLoad): void {
		(clone as ShellOfShellsEffect).subLoads = this.subLoads.map(cloneShellLoad);
	}

	override applyNestedLoadOverrides(resolveLoad: (name: string) => Load | undefined, applyLoad: (load: Load) => Load): void {
		for (const subLoad of this.subLoads) {
			const sourceLoad = subLoad.runtimeLoad ?? resolveLoad(subLoad.loadName);
			if (sourceLoad) subLoad.runtimeLoad = applyLoad(sourceLoad);
		}
	}

	/** Its Size (3 to 10) is how far the sub shells spread, not a burst: the break sounds like 1.8 to 6, the sub shells pop on their own. */
	override getSize(): number {
		return 0.6 * this.physicalSize;
	}

	override getDuration(): number {
		// The last sub shell pops at the longest delay; the extra longevity goes to their bursts.
		const subShotDelay = this.averageDelay + ShellOfShellsEffect.delaySpread;

		let effectDuration = this.extraLongevity + this.subPhysicalSize * 35;
		if (this.colours.pattern === "mono-colour-stars" || this.colours.pattern === "duo-colour-stars") {
			effectDuration = new StarEffect(this.subSize, this.subPhysicalSize, this.extraLongevity, new LoadColours(), 5).getDuration();
		}
		if (this.colours.pattern === "custom-load") {
			for (const sl of this.subLoads) {
				const subLoad = sl.runtimeLoad ?? getLoad(sl.loadName);
				effectDuration = Math.max(effectDuration, subLoad?.getDuration() ?? 0);
			}
		}

		return subShotDelay + effectDuration;
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): BurstEffect | undefined {
		// Without any custom load there is nothing for the sub shells to carry
		if (this.colours.pattern == "custom-load" && this.subLoads.length === 0) return undefined;
		for (let i = 0; i < this.numberSubShots; i++) {
			let x = Math.random() * this.physicalSize - this.physicalSize / 2;
			let y = Math.random() * this.physicalSize - this.physicalSize / 2;
			let z = Math.random() * this.physicalSize - this.physicalSize / 2;
			if (x > 0)
				x *= 1.4;
			if (y > 0)
				y *= 1.4

			let load: ShellLoad;
			let effect: BurstEffect;
			switch (this.colours.pattern) {
				default:
				case "mono-colour-spheres": {
					let c = this.colours.getColourList()[Math.floor(Math.random() * this.colours.colourList.length)];
						effect = new SphereEffect(this.subSize, this.subPhysicalSize, this.extraLongevity, new LoadColours([], "", false, "one-pair", { "colour1": c, "colour2": c }));
				} break;
				case "mono-colour-stars": {
					let c = this.colours.getColourList()[Math.floor(Math.random() * this.colours.colourList.length)];
						effect = new StarEffect(this.subSize, this.subPhysicalSize, this.extraLongevity, new LoadColours([], "", false, "one-pair", { "colour1": c, "colour2": c }), 5);
				} break;
				case "duo-colour-spheres": {
					let c1 = this.colours.getColourList()[Math.floor(Math.random() * this.colours.colourList.length)];
					let c2 = this.colours.getColourList()[Math.floor(Math.random() * this.colours.colourList.length)];
						effect = new SphereEffect(this.subSize, this.subPhysicalSize, this.extraLongevity, new LoadColours([], "", false, "2-mixed", { "colour1A": c1, "colour2A": c1, "colour1B": c2, "colour2B": c2 }));
				} break;
				case "duo-colour-stars": {
					let c1 = this.colours.getColourList()[Math.floor(Math.random() * this.colours.colourList.length)];
					let c2 = this.colours.getColourList()[Math.floor(Math.random() * this.colours.colourList.length)];
						effect = new StarEffect(this.subSize, this.subPhysicalSize, this.extraLongevity, new LoadColours([], "", false, "2-mixed", { "colour1A": c1, "colour2A": c1, "colour1B": c2, "colour2B": c2 }), 5);
				} break;
			}
			if (this.colours.pattern == "custom-load"){
				const subLoad = this.subLoads[Math.floor(Math.random() * this.subLoads.length)];
				load = new ShellLoad(subLoad.loadName, ShellLoad.explodeAtEnd, undefined, subLoad.runtimeLoad);
			}
			else
				load = new ShellLoad("", ShellLoad.explodeAtEnd, undefined, new Load([effect]));

			const shell = Shell.fromBurst("", load, [], ShotHeadType.Small, false, 0, 0, posOri, new ShellColours(this.colours.getColour("heads")), 
			{ x: tilePerSecond * x, y: tilePerSecond * y, z: 1.5 * counterGravity1sec + tilePerSecond * z }, 
				this.averageDelay + ShellOfShellsEffect.delaySpread * (2 * Math.random() - 1));
			shell.Light();
		}
		return undefined;
	}

	override GetSpriteString(): string {
		if (this.colours.pattern == "custom-load" && this.subLoads.length > 0) {
			const subLoad = this.subLoads[0];
			const load = subLoad.runtimeLoad ?? getLoad(subLoad.loadName);
			return sprite(GetColouredEffectSprite("effectShellOfShells", Colour.Yellow)) + (load?.GetSpriteString() ?? "");
		}
		return sprite(GetColouredEffectSprite("effectShellOfShells", this.colours.getColourList()[0]));
	}
}