import { ColourOverridable, LoadColours, ShellColours } from "../../ColourStructures";
import { counterGravity1sec, DegreeToRad, SlerpTiltAzimuth } from "../../../helpers";
import { SpawnLight } from "../../../particleSpawner";
import { Colour } from "openrct2-flexui";
import { MicroBurstEffect } from "../burstEffects/microBurstEffect";
import { ColourOverrideResolver, EmitterEffect, Effect, EffectType } from "../../Effect";
import { Shell, ShotHeadType } from "../../Firework";
import { ShellLoad } from "../../ShellLoad";
import { Load } from "../../Load";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import type { ValidationContext, ValidationIssue } from "../../../usageChecker";
import { fireworkAudio } from "../../../../audio/fireworkAudio";
export class FountainEffectPhase{
	public colour1: ColourOverridable;
	public colour2: ColourOverridable;
	public colour3: ColourOverridable;
	public crackleColour: ColourOverridable;

	constructor (
		public density: number,
		public maxHeight: number,
		colour1: Colour | ColourOverridable,
		colour2: Colour | ColourOverridable,
		colour3: Colour | ColourOverridable,
		crackleColour: Colour | ColourOverridable,
		public crackle: boolean,
		public angularSize: number,
		public tilt: number,
		public azimuth: number,
		public duration: number
	) {
		this.colour1 = ColourOverridable.fromParkData(colour1);
		this.colour2 = ColourOverridable.fromParkData(colour2);
		this.colour3 = ColourOverridable.fromParkData(colour3);
		this.crackleColour = ColourOverridable.fromParkData(crackleColour);
	}
}

export class FountainEffect extends EmitterEffect {
	override readonly className: string = "FountainEffect";

	/** Ticks between plays of the fountain's looping sound: half a second, so the one second plays overlap. */
	static readonly SOUND_INTERVAL = 20;

	/** Ticks until the fountain's sound is played again. */
	public ticksUntilSound: number = 0;

	constructor(public phases: FountainEffectPhase[] = [], timeLeft: number, position: string | CoordsXYZ, public currentPhaseIndex: number = -1) {
		super(EffectType.Fountain, phases[0]?.duration ?? 0, timeLeft,  0 as unknown as LoadColours, position);
	}

	protected override getDirtyCheckExcludedFields(): readonly string[] {
		return ["position", "ticksUntilSound"];
	}

	override isValid(ctx: ValidationContext, issues: ValidationIssue[], path: string): boolean {
		let valid = super.isValid(ctx, issues, path);
		if (this.phases.length === 0) {
			issues.push({ path, problem: "Fountain has no phases" });
			valid = false;
		}
		return valid;
	}

	override applyColourOverride(resolve: ColourOverrideResolver): void {
		for (const phase of this.phases) {
			phase.colour1 = resolve(phase.colour1);
			phase.colour2 = resolve(phase.colour2);
			phase.colour3 = resolve(phase.colour3);
			phase.crackleColour = resolve(phase.crackleColour);
		}
	}

	override cloneNestedState(clone: Effect): void {
		(clone as FountainEffect).phases = this.phases.map(phase => new FountainEffectPhase(
			phase.density, phase.maxHeight, ColourOverridable.fromParkData(phase.colour1),
			ColourOverridable.fromParkData(phase.colour2), ColourOverridable.fromParkData(phase.colour3),
			ColourOverridable.fromParkData(phase.crackleColour), phase.crackle, phase.angularSize,
			phase.tilt, phase.azimuth, phase.duration
		));
	}

	static fromParkData(effect: any): FountainEffect {
		// v1.0 saves stored a single tilt/azimuth for the whole effect instead of per-phase - apply it to every phase.
		const legacyTilt = effect?.tilt ?? 0;
		const legacyAzimuth = effect?.azimuth ?? 0;
		const phases = (Array.isArray(effect?.phases) ? effect.phases : []).map((phase: any) => new FountainEffectPhase(phase.density, phase.maxHeight, phase.colour1, phase.colour2, phase.colour3, phase.crackleColour, phase.crackle, phase.angularSize, phase.tilt ?? legacyTilt, phase.azimuth ?? legacyAzimuth, phase.duration));
		const fe = new FountainEffect(phases, effect?.timeLeft, effect?.position, effect?.currentPhaseIndex ?? -1);
		if (fe.currentPhaseIndex >= 0 && fe.currentPhaseIndex < fe.phases.length) {
			fe.duration = fe.phases[fe.currentPhaseIndex].duration;
		}
		return fe;
	}

	override getDuration(): number {
		// Effect walks through each phase then a final 1-tick wind-down phase.
		return this.phases.reduce((sum, phase) => sum + phase.duration, 0) + 1;
	}

	InterpolateFountainEffectPhase(phase1: FountainEffectPhase, phase2: FountainEffectPhase, t: number): FountainEffectPhase {
		const density = phase1.density + (phase2.density - phase1.density) * t;
		// Clamp at 0 so interpolating into the 0-height wind-down phase never produces a
		// negative maxHeight (which would give spawned particles a negative lifetime).
		const maxHeight = Math.max(0, phase1.maxHeight + (phase2.maxHeight - phase1.maxHeight) * t);
		const ran = Math.random();
		let colour1 = phase1.colour1;
		let colour2 = phase1.colour2;
		let colour3 = phase1.colour3;		
		let crackleColour = phase1.crackleColour;
		if (t > ran) {
			colour1 = phase2.colour1;
			colour2 = phase2.colour2;
			colour3 = phase2.colour3;
			crackleColour = phase2.crackleColour;
		}
		const crackle = t >= 0.5 ? phase2.crackle : phase1.crackle;
		const angularSize = phase1.angularSize + (phase2.angularSize - phase1.angularSize) * t;
		const { tilt, azimuth } = SlerpTiltAzimuth(phase1.azimuth, phase1.tilt, phase2.azimuth, phase2.tilt, t);
		return new FountainEffectPhase(density, maxHeight, colour1, colour2, colour3, crackleColour, crackle, angularSize, tilt, azimuth, 0);
	}

	override Make(_posOri: CoordsXYZ, _velocity: CoordsXYZ): EmitterEffect | undefined {
		// A fountain without phases has nothing to emit
		if (this.phases.length === 0) {
			this.timeLeft = 0;
			return undefined;
		}
		if (this.currentPhaseIndex == -1){
			this.currentPhaseIndex = 0;
			this.timeLeft = this.phases[0].duration;
			this.duration = this.phases[0].duration;
			//Add a final phase to wind down effect.
			const lastPhase = this.phases[this.phases.length - 1];
			this.phases = [...this.phases, new FountainEffectPhase(0, 0, lastPhase.colour1,
				lastPhase.colour2, lastPhase.colour3, lastPhase.crackleColour, false, 0, lastPhase.tilt, lastPhase.azimuth, 1)];
			this.LoadColoursFromSequence();
		}
		let ratio = 1 - this.timeLeft / this.duration;
		if (this.currentPhaseIndex + 1 <= this.phases.length - 1) {		
			const nextPhase = this.phases[this.currentPhaseIndex + 1];
			const currentPhase = this.phases[this.currentPhaseIndex];
			const interpolatedPhase = this.InterpolateFountainEffectPhase(currentPhase, nextPhase, ratio);
		
			let colour = interpolatedPhase.colour1.colour;
				if (interpolatedPhase.colour2.colour != Colour.Invisible && Math.random() < 0.5)
					colour = interpolatedPhase.colour2.colour;
				else if (interpolatedPhase.colour3.colour != Colour.Invisible && Math.random() < 0.33)
					colour = interpolatedPhase.colour3.colour;

			// Pre-compute rotation terms once per tick, outside the per-particle loop
			const spreadRad = DegreeToRad(interpolatedPhase.angularSize / 2);
			const tiltRad = DegreeToRad(interpolatedPhase.tilt + 3);
			const azimuthRad = DegreeToRad(interpolatedPhase.azimuth);
			const sinTilt = Math.sin(tiltRad);
			const cosTilt = Math.cos(tiltRad);
			const sinAz = Math.sin(azimuthRad);
			const cosAz = Math.cos(azimuthRad);
			const speed = interpolatedPhase.maxHeight / 20 * counterGravity1sec;

			if (this.ticksUntilSound <= 0) {
				if (interpolatedPhase.density > 0) fireworkAudio.playFountain(interpolatedPhase.maxHeight, _posOri);
				this.ticksUntilSound = FountainEffect.SOUND_INTERVAL;
			}
			this.ticksUntilSound--;

			for (let i = 0; i < interpolatedPhase.density; i++) {
				// Sample a random deviation within the cone in local frame (+Z = spray axis)
				const devTilt = Math.random() * spreadRad;
				const devAz = Math.random() * 2 * Math.PI;
				const lx = Math.sin(devTilt) * Math.cos(devAz);
				const ly = Math.sin(devTilt) * Math.sin(devAz);
				const lz = Math.cos(devTilt);

				// Rotate local direction into world space via R = Rz(90°-azimuth) * Ry(tilt)
				const dx = sinAz * cosTilt * lx - cosAz * ly + sinAz * sinTilt * lz;
				const dy = cosAz * cosTilt * lx + sinAz * ly + cosAz * sinTilt * lz;
				const dz = -sinTilt * lx + cosTilt * lz;

				let vx = dx * speed;
				let vy = dy * speed;
				let vz = dz * speed;
				
				SpawnLight(_posOri, { x: vx, y: vy, z: vz }, colour, colour, interpolatedPhase.maxHeight + Math.random() * 30);

				if (interpolatedPhase.crackle && Math.random() < 0.2) {
					const loadColours = new LoadColours([interpolatedPhase.crackleColour, interpolatedPhase.crackleColour, interpolatedPhase.crackleColour], "", false, "");
					const pop = new MicroBurstEffect(loadColours, 3);
					pop.crackleSound = true;
					const load = new ShellLoad("", ShellLoad.explodeAtEnd, undefined, new Load([pop]));
					// Floor and clamp at 1 — the engine stores timeToLive as an int and only despawns at
					// exactly 0, so a fractional value here would leave an immortal particle behind.
					const crackleLife = Math.max(1, Math.floor((interpolatedPhase.maxHeight + Math.random() * 30) * (Math.random() * 0.75 + 0.25)));
					const shot = Shell.fromBurst("", load, [], ShotHeadType.Small, false, 0, 0, _posOri, new ShellColours(colour, Colour.Invisible, Colour.Invisible), { x: vx, y: vy, z: vz }, crackleLife);
					shot.Light();
				}
			}
		}

		this.timeLeft--;
		if (this.timeLeft <= 0) {
			this.currentPhaseIndex++;
			if (this.currentPhaseIndex < this.phases.length) {
				this.timeLeft = this.phases[this.currentPhaseIndex].duration;
				this.duration = this.phases[this.currentPhaseIndex].duration;
			}
		}

		return undefined;
	}
	override GetSpriteString(): string {
		return sprite(GetColouredEffectSprite("effectFountain", this.phases[0]?.colour1.colour ?? Colour.Invisible));
	}
}


