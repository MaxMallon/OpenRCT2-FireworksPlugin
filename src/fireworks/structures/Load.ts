import type { ValidationContext, ValidationIssue } from "./Validation";
import { Effect, EffectType } from "./Effect";
import { PersistentDataObject } from "./PersistentDataObject";
import type { Reference } from "./Reference";
import { readName } from "../naming";

/** How the first of `effects` that uses the reference uses it. */
export function usedByEffectsDescription(effects: Effect[], ref: Reference): string | undefined {
	const user = effects.filter(effect => effect.uses(ref))[0];
	return user ? user.describeUse(ref) : undefined;
}

export class Load extends PersistentDataObject {
	readonly className: string = "Load";

	/** The size of a load whose effects have no size of their own: the M preset. */
	static readonly defaultSize = 2.5;
	/** The size of a micro burst, which has no Size setting: one pops like the smallest burst, five together sound like S to M. */
	static readonly microBurstSize = 0.67;
	/** The share of its size each effect after the biggest adds to the load's: two L bursts together sound bigger than one. */
	static readonly stackedSizeShare = 0.5;

	constructor(public effects: Effect[] = [], public name: string = "") {
		super();
	}

	isValid(ctx: ValidationContext, issues: ValidationIssue[], path: string): boolean {
		
		let valid = true;
		for (let i = 0; i < this.effects.length; i++) {
			if (!this.effects[i].isValid(ctx, issues, `${path} > Effect ${i + 1}`)) {
				valid = false;
			}
		}
		return valid;
	}

	/** Names of the loads this load's effects burst by name, such as Shell of Shells sub-loads. */
	referencedLoadNames(): string[] {
		const names: string[] = [];
		for (const effect of this.effects) {
			for (const name of effect.referencedLoadNames()) {
				if (names.indexOf(name) < 0) names.push(name);
			}
		}
		return names;
	}

	uses(ref: Reference): boolean {
		return this.effects.some(effect => effect.uses(ref));
	}

	mentions(ref: Reference): boolean {
		return this.effects.some(effect => effect.mentions(ref));
	}

	describeUse(ref: Reference): string | undefined {
		return usedByEffectsDescription(this.effects, ref);
	}

	/** Effects that are lost without the reference are dropped; the load itself is kept. */
	removeReference(ref: Reference): boolean {
		this.effects = this.effects.filter(effect => !effect.removeReference(ref));
		return false;
	}

	/**
	 * How big the load bursts, on the scale of the effects' Size setting (about 1 to 6): its biggest bursting effect, plus
	 * half the size of each other one, as effects bursting together sound bigger. Crackles have a sound of their own and
	 * only count in a load of nothing else. The M preset when no effect has a size.
	 */
	getSize(): number {
		const bursting: number[] = [];
		const crackles: number[] = [];
		for (const effect of this.effects) {
			const size = effect.type === EffectType.MicroBurst ? Load.microBurstSize : effect.getSize();
			if (size === undefined) continue;
			(effect.type === EffectType.Crackle ? crackles : bursting).push(size);
		}
		if (bursting.length > 0) {
			bursting.sort((a, b) => b - a);
			let size = bursting[0];
			for (let i = 1; i < bursting.length; i++) size += Load.stackedSizeShare * bursting[i];
			return size;
		}
		return crackles.length > 0 ? Math.max(...crackles) : Load.defaultSize;
	}

	/** Whether the load bursts with a bang: not when it is empty, like a comet's, or holds only crackles. */
	hasBurst(): boolean {
		return this.effects.some(effect => effect.type !== EffectType.Crackle);
	}

	/** Estimated number of ticks until every effect in this load has finished. */
	getDuration(): number {
		let max = 0;
		for (const effect of this.effects) {
			max = Math.max(max, effect.getDuration());
		}
		return max;
	}

	override toParkData(): any {
		return {
			...super.toParkData(),
			effects: this.effects.map(effect => effect.toParkData())
		};
	}

	static fromParkData(load: any, decodeEffect: (effect: any) => Effect): Load {
		return new Load((load?.effects ?? []).map((effect: any) => decodeEffect(effect)), readName(load?.name));
	}
	
	GetSpriteString(): string {
		let spriteString = "";
        for (const effect of this.effects.slice(0, 4)) {
            spriteString += effect?.GetSpriteString();
        }
        return spriteString;
	}
}