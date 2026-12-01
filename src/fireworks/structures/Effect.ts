import type { Colour } from "openrct2-flexui";
import { ColourOverridable, LoadColours } from "./ColourStructures";
import { getColourSequenceColours } from "./lookups";
import type { ValidationContext, ValidationIssue } from "./Validation";
import { GetColouredEffectSprite, sprite } from "../../img/images";
import { PersistentDataObject } from "./PersistentDataObject";
import type { Load } from "./Load";
import type { ShellLoad } from "./ShellLoad";
import type { Firework } from "./Firework";
import type { Sequence } from "./Sequence";
import { Reference, ReferenceKind, refersTo } from "./Reference";

export enum EffectType {
    Star = "Star",
    Palm = "Palm",
    SprayBurst = "Spray Burst",
    Sphere = "Sphere",
    Diabolo = "Diabolo",
    PrecisionBurst = "Precision Burst",
    Crackle = "Crackle",
    Pict = "Pict",
    Ring = "Ring",
    Spray = "Spray Mine",
    SprayFan = "Spray Fan",
    Comet = "Comet Mine",
    CometFan = "Comet Fan",
    ShellOfShells = "Shell of Shells",
    MicroBurst = "Micro Burst",
    Fountain = "Fountain",
    RomanCandle = "Roman Candle",
    Trail = "Trail",
    SingularFish = "Singular Fish",
    FlyingFish = "Flying Fish",
    TourbillionRisingWisp = "Tourbillion Rising Wisp",
    Rocket = "Rocket",
    Screamer = "Screamer",
    Battery = "Battery",
    Unknown = "Unknown"
}

export type ColourOverrideResolver = (value: ColourOverridable) => ColourOverridable;
export type EffectCloneLoad = (load: Load) => Load;
export type EffectCloneShellLoad = (load: ShellLoad) => ShellLoad;

export class Effect extends PersistentDataObject {
    readonly className: string = "Effect";

    constructor(
        public type: EffectType,
        public colours: LoadColours
    ) {        
        super();
		this.LoadColoursFromSequence();
     }

    Make(_posOri: CoordsXYZ, _velocity: CoordsXYZ): Effect | undefined {
        return undefined;
    }

    applyColourOverride(resolve: ColourOverrideResolver): void {
        if (!(this.colours instanceof LoadColours)) return;
        this.colours.colourList = this.colours.colourList.map(resolve);
        this.colours.namedColours = Object.keys(this.colours.namedColours).reduce((result: { [key: string]: ColourOverridable }, key) => {
            result[key] = resolve(this.colours.namedColours[key]);
            return result;
        }, {});
    }

    cloneNestedState(_clone: Effect, _cloneLoad: EffectCloneLoad, _cloneShellLoad: EffectCloneShellLoad): void {}

    applyNestedLoadOverrides(_resolveLoad: (name: string) => Load | undefined, _applyLoad: (load: Load) => Load): void {}
    LoadColoursFromSequence(sequenceName?: string): void {
        const resolvedSequenceName = sequenceName ?? this.colours?.sequenceName ?? "";
        if (!resolvedSequenceName) {
            return;
        }

        const sequenceColours = getColourSequenceColours(resolvedSequenceName, this.colours.reverseSequence);
        if (sequenceColours) {
            this.colours.setColourList(sequenceColours);
        }
    }

    /** How big this effect bursts, on the scale of its Size setting (about 1 to 6); undefined for an effect without one. */
    getSize(): number | undefined {
        return undefined;
    }

    /** Names of the loads this effect bursts by name, such as Shell of Shells sub-loads. */
    referencedLoadNames(): string[] {
        return [];
    }

    /** Whether this effect uses the referenced definition: its colour sequence, or a load it bursts. */
    uses(ref: Reference): boolean {
        if (ref.kind === ReferenceKind.ColourSequence) return refersTo(this.colours?.sequenceName, ref);
        if (ref.kind === ReferenceKind.Load) return this.referencedLoadNames().indexOf(ref.name) >= 0;
        return false;
    }

    /** Whether this effect names the reference anywhere, also where it is not in use. */
    mentions(ref: Reference): boolean {
        return this.uses(ref);
    }

    /** How this effect uses the reference, for the delete prompt. */
    describeUse(_ref: Reference): string | undefined {
        return undefined;
    }

    /**
     * Clears the reference from this effect. Returns whether the effect is lost without it, so the
     * load or support effect holding it drops it: an effect coloured by a deleted colour sequence.
     */
    removeReference(ref: Reference): boolean {
        if (ref.kind === ReferenceKind.ColourSequence && refersTo(this.colours?.sequenceName, ref)) {
            this.colours.sequenceName = "";
            return true;
        }
        return false;
    }

    isValid(ctx: ValidationContext, issues: ValidationIssue[], path: string): boolean {
        const seqName =  this.colours?.sequenceName ?? "";
        if (seqName && !ctx.colourSequences.some(cs => cs.name === seqName)) {
            issues.push({ path, problem: `Colour sequence "${seqName}" not found` });
            return false;
        }
        return true;
    }

    override toParkData(): any {
        return {
            ...super.toParkData(),
            colours: this.colours?.toParkData ? this.colours.toParkData() : this.colours
        };
    }

    protected getDirtyCheckExcludedFields(): readonly string[] {
        return [];
    }

    getDirtyCheckData(): any {
        const data = this.toParkData();
        for (const field of this.getDirtyCheckExcludedFields()) {
            delete data[field];
        }
        return data;
    }

    /** Returns the coloured sprites to represent the effect */
    GetSpriteString(): string {    
         return sprite(GetColouredEffectSprite("effectSphere", 7))
    }

    /** Estimated number of ticks this effect remains visible once fired. Used to preview effects with the real palette. */
    getDuration(): number {
        return 0;
    }
}

// Single burst of particles
export class BurstEffect extends Effect {
    constructor(
        type: EffectType,
        public size: number,
        public physicalSize: number,
        public extraLongevity: number,
        colours: LoadColours,
        public azimuth: number = 0,
        public tilt: number = 0,
        public randomAngle: boolean = false
    ) {
        super(type, colours);
    }

    override getSize(): number | undefined {
        return this.physicalSize;
    }
}

/** What the player does for effects that keep emitting: the player registers it, so the effects need not import it. */
export interface EmitterRuntime {
    /** Plays an emitter every tick until it is done. */
    addEmitter(effect: EmitterEffect): void;
    /** Follows a particle with a trail. */
    addTrail(timeLeft: number, width: number, density: number, colour1: Colour, colour2: Colour, particle: CrashedVehicleParticle, trailLength?: number): void;
}
let _emitterRuntime: EmitterRuntime | undefined;
export function setEmitterRuntime(runtime: EmitterRuntime): void {
    _emitterRuntime = runtime;
}
/** The player's handling of emitters and trails; an error before the player has registered it. */
export function emitterRuntime(): EmitterRuntime {
    if (!_emitterRuntime) {
        throw new Error("Fireworks: an effect started emitting before the player registered itself");
    }
    return _emitterRuntime;
}

type SequenceLauncherFn = (sequence: Sequence) => void;
let _sequenceLauncher: SequenceLauncherFn | undefined;
export function setSequenceLauncher(fn: SequenceLauncherFn): void {
    _sequenceLauncher = fn;
}

// Effect that, when made, generates a sequence of fireworks and hands it to the effect players
export class SequenceProducingEffect extends Effect {
    /** Runtime only: launch site name the generated shots keep following (e.g. one attached to a moving entity). */
    launchSite?: string;

    protected override getDirtyCheckExcludedFields(): readonly string[] {
        return ["launchSite"];
    }

    /** Builds the sequence to play, with times relative to the moment the effect is made. */
    produceSequence(_origin: CoordsXYZ): Sequence | undefined {
        return undefined;
    }

    /** Rebuilds the runtime item of one produced entry (used when restoring a saved, partly played sequence). */
    buildRuntimeItem(_index: number, _origin: CoordsXYZ, _shot?: number): Firework | undefined {
        return undefined;
    }

    override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): Effect | undefined {
        const sequence = this.produceSequence(posOri);
        if (sequence && _sequenceLauncher) _sequenceLauncher(sequence);
        return undefined;
    }
}

// Continuous emission of particles
export class EmitterEffect extends Effect {
    baseVelocity?: CoordsXYZ;
    constructor(type: EffectType, public duration: number, public timeLeft: number, colours: LoadColours, public position : string | CoordsXYZ) {
        super(type, colours);
    }

    override getDuration(): number {
        return this.duration;
    }
}
