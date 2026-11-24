import { Colour } from "openrct2-flexui";
import { counterGravity1sec, DegreeToRad, zScaleOffset } from "../../../helpers";
import { ColourOverridable, LoadColours } from "../../ColourStructures";
import { SpawnLight } from "../../../particleSpawner";
import { BurstEffect, ColourOverrideResolver, EffectType, Effect } from "../../Effect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import { fireworkAudio } from "../../../../audio/fireworkAudio";

export class SprayEffect extends BurstEffect {
	constructor(public amount: number, extraLongevity: number) {
		super(EffectType.Spray, 0, 0, extraLongevity, 0 as unknown as LoadColours);
	}
}


export class SprayEffectFromGround extends SprayEffect {
	override readonly className: string = "SprayEffectFromGround";

	/** Overridable by sequence entries when the spray is an effect of its own; a plain colour when a spray fan makes it. */
	public colour: ColourOverridable;

	constructor(amount: number, public azimuthBase: number, public tiltBase: number, public timeTillStall: number, public verticalSpread: number, extraLongevity: number, colour: Colour | ColourOverridable) {
		super(amount, extraLongevity);
		this.colour = ColourOverridable.fromParkData(colour);
	}

	override applyColourOverride(resolve: ColourOverrideResolver): void {
		this.colour = resolve(this.colour);
	}

	static fromParkData(effect: any): SprayEffectFromGround {
		return new SprayEffectFromGround(effect?.amount ?? 0, effect?.azimuthBase ?? effect?.angleXBase ?? 0, effect?.tiltBase ?? effect?.angleYBase ?? 0, effect?.timeTillStall ?? 0, effect?.verticalSpread ?? 0, effect?.extraLongevity ?? 0, effect?.colour ?? Colour.Invisible);
	}

	override getDuration(): number {
		return this.extraLongevity + this.timeTillStall + 30;
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): Effect | undefined {
		const angularSize = 10;
		const spreadRad = DegreeToRad(angularSize / 2);
		const tiltRad = DegreeToRad(this.tiltBase + 3);
		const azimuthRad = DegreeToRad(this.azimuthBase);
		const sinTilt = Math.sin(tiltRad);
		const cosTilt = Math.cos(tiltRad);
		const sinAz = Math.sin(azimuthRad);
		const cosAz = Math.cos(azimuthRad);

		if (this.amount > 0) fireworkAudio.playSmallLaunch(this.timeTillStall, posOri);
		for (let i = 0; i < this.amount; i++) {
			// Sample a random deviation within a cone around the spray axis in local space.
			const devTilt = Math.random() * spreadRad;
			const devAz = Math.random() * 2 * Math.PI;
			const lx = Math.sin(devTilt) * Math.cos(devAz);
			const ly = Math.sin(devTilt) * Math.sin(devAz);
			const lz = Math.cos(devTilt);
			const speed = (this.timeTillStall / 20 * counterGravity1sec) * (this.verticalSpread + Math.random() * (1 - this.verticalSpread));

			// Rotate local direction into world space
			const dx = sinAz * cosTilt * lx - cosAz * ly + sinAz * sinTilt * lz;
			const dy = cosAz * cosTilt * lx + sinAz * ly + cosAz * sinTilt * lz;
			const dz = -sinTilt * lx + cosTilt * lz;

			const vx = dx * speed;
			const vy = dy * speed;
			const vz = dz * speed;
			SpawnLight(posOri, { x: vx, y: vy, z: vz }, this.colour.colour, this.colour.colour, this.extraLongevity + this.timeTillStall + Math.random() * 30);
		}
		return undefined;
	}
	override GetSpriteString(): string {
		return sprite(GetColouredEffectSprite("effectSprayMine", this.colour.colour));
	}
}

export class SprayEffectFromAir extends SprayEffect {
	override readonly className: string = "SprayEffectFromAir";

	constructor(amount: number, public baseDir: CoordsXYZ, public lifeTime: number, public speed: number, public spread: number, public thicknessSpread: number, public colour: Colour) {
		super(amount, lifeTime);
	}

	static fromParkData(effect: any): SprayEffectFromAir {
		return new SprayEffectFromAir(effect?.amount ?? 0, effect?.baseDir ?? { x: 0, y: 0, z: 0 }, effect?.lifeTime ?? 0, effect?.speed ?? 0, effect?.spread ?? 0, effect?.thicknessSpread ?? 0, effect?.colour ?? Colour.Invisible);
	}

	override getDuration(): number {
		// Particles live up to 30 ticks beyond the configured life time
		return this.lifeTime + 30;
	}


	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): Effect | undefined {
		// Sample a cone in local space (+Z is the spray axis), then rotate it to baseDir.
		// Use the configured diameter as the visible cone deviation limit. This keeps
		// small nonzero angles distinguishable while spread=0 remains a line.
		const spreadRad = DegreeToRad(this.spread);
		const magnitude = Math.sqrt(this.baseDir.x * this.baseDir.x + this.baseDir.y * this.baseDir.y + this.baseDir.z * this.baseDir.z) || 1;
		const bx = this.baseDir.x / magnitude;
		const by = this.baseDir.y / magnitude;
		const bz = this.baseDir.z / magnitude;
		const tilt = Math.acos(bz);
		const azimuth = Math.atan2(bx, by);
		const sinTilt = Math.sin(tilt);
		const cosTilt = Math.cos(tilt);
		const sinAzimuth = Math.sin(azimuth);
		const cosAzimuth = Math.cos(azimuth);

		for (let i = 0; i < this.amount; i++) {
			const devTilt = Math.random() * spreadRad;
			const devAzimuth = Math.random() * Math.PI * 2;
			const localX = Math.sin(devTilt) * Math.cos(devAzimuth);
			const localY = Math.sin(devTilt) * Math.sin(devAzimuth);
			const localZ = Math.cos(devTilt);
			const directionX = sinAzimuth * cosTilt * localX - cosAzimuth * localY + sinAzimuth * sinTilt * localZ;
			const directionY = cosAzimuth * cosTilt * localX + sinAzimuth * localY + cosAzimuth * sinTilt * localZ;
			const directionZ = -sinTilt * localX + cosTilt * localZ;
			const speedFactor = this.thicknessSpread + Math.random() * (1 - this.thicknessSpread);
			const vx = directionX * this.speed * speedFactor;
			const vy = directionY * this.speed * speedFactor;
			const vz = (directionZ * this.speed * speedFactor + 1.5 * counterGravity1sec) * zScaleOffset;
			SpawnLight(posOri, { x: vx, y: vy, z: vz }, this.colour, this.colour, this.lifeTime + Math.random() * 30);
		}

		return undefined;
	}
	override GetSpriteString(): string {
		return sprite(GetColouredEffectSprite("effectSprayMine", this.colour));
	}
}
