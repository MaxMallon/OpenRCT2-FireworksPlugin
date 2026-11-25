import { Colour } from "openrct2-flexui";
import { LoadColours } from "../../ColourStructures";
import { counterGravity1sec, DegreeToRad } from "../../../helpers";
import { SpawnLightCluster } from "../../../particleSpawner";
import { EmitterEffect, EffectType } from "../../Effect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import { fireworkAudio } from "../../../../audio/fireworkAudio";

export class RomanCandleEffect extends EmitterEffect {
	override readonly className: string = "RomanCandleEffect";

	constructor(
		public shotCount: number,
		public interval: number,
		public tilt: number,
		public azimuth: number,
		public timeTillStall: number,
		public extraLongevity: number,
		colours: LoadColours,
		public shotsFired: number = 0,
		public ticksUntilNextShot: number = 0,
		duration: number = shotCount * interval + extraLongevity + timeTillStall + 30,
		timeLeft: number = duration,
		position: string | CoordsXYZ = ""
	) {
		super(EffectType.RomanCandle, duration, timeLeft, colours, position);
	}

	static fromParkData(effect: any): RomanCandleEffect {
		return new RomanCandleEffect(
			effect?.shotCount ?? 10,
			effect?.interval ?? 10,
			effect?.tilt ?? 0,
			effect?.azimuth ?? 0,
			effect?.timeTillStall ?? 45,
			effect?.extraLongevity ?? 0,
			LoadColours.fromParkData(effect?.colours),
			effect?.shotsFired ?? 0,
			effect?.ticksUntilNextShot ?? 0,
			effect?.duration,
			effect?.timeLeft,
			effect?.position ?? ""
		);
	}

	protected override getDirtyCheckExcludedFields(): readonly string[] {
		return ["shotsFired", "ticksUntilNextShot", "timeLeft", "position"];
	}

	private getShotColour(): Colour {
		const sequenceColours = this.colours.getColourList();
		if (this.colours.pattern === "colour-sequence" && sequenceColours.length > 0 && this.shotCount > 0) {
			// Map shots fired across the whole sequence, so an N-shot candle with an N-long
			// sequence fires exactly one colour per shot.
			const index = Math.min(Math.floor(sequenceColours.length / this.shotCount * this.shotsFired), sequenceColours.length - 1);
			return sequenceColours[index] ?? this.colours.getColour("colour1");
		}
		return this.colours.getColour("colour1");
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): EmitterEffect | undefined {
		this.timeLeft--;

		if (this.shotsFired < this.shotCount) {
			// The first shot fires on the first tick, every following one `interval` ticks after the previous
			this.ticksUntilNextShot--;
			if (this.ticksUntilNextShot <= 0) {
				// The colours are taken from the sequence once, when the candle is lit
				if (this.shotsFired === 0) this.LoadColoursFromSequence();
				const colour = this.getShotColour();
				const angularSize = 6;
				const spreadRad = DegreeToRad(angularSize / 2);
				const tiltRad = DegreeToRad(this.tilt + 3);
				const azimuthRad = DegreeToRad(this.azimuth);
				const sinTilt = Math.sin(tiltRad);
				const cosTilt = Math.cos(tiltRad);
				const sinAz = Math.sin(azimuthRad);
				const cosAz = Math.cos(azimuthRad);

				const devTilt = Math.random() * spreadRad;
				const devAz = Math.random() * 2 * Math.PI;
				const lx = Math.sin(devTilt) * Math.cos(devAz);
				const ly = Math.sin(devTilt) * Math.sin(devAz);
				const lz = Math.cos(devTilt);

				const dx = sinAz * cosTilt * lx - cosAz * ly + sinAz * sinTilt * lz;
				const dy = cosAz * cosTilt * lx + sinAz * ly + cosAz * sinTilt * lz;
				const dz = -sinTilt * lx + cosTilt * lz;

				const speed = this.timeTillStall / 20 * counterGravity1sec;
				const velocity = { x: dx * speed, y: dy * speed, z: dz * speed };

				SpawnLightCluster(posOri, velocity, colour, this.extraLongevity + this.timeTillStall + Math.random() * 20, 2);
				fireworkAudio.playTinyLaunch(posOri);

				this.shotsFired++;
				this.ticksUntilNextShot = this.interval;
			}
		}

		return undefined;
	}

	override GetSpriteString(): string {
		return sprite(GetColouredEffectSprite("effectRomanCandle", this.getShotColour()));
	}
}
