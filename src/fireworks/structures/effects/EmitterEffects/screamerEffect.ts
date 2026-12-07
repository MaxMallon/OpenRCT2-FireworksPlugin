import { LoadColours } from "../../ColourStructures";
import { EffectType } from "../../Effect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import { fireworkAudio } from "../../../../audio/fireworkAudio";
import { RocketEffect } from "./rocketEffect";

/** Burn and coast ticks of a screamer per tick of shell height, fitted so a screamer climbs as high as a shell of that height. */
const screamerBurnPerHeight = 0.38;
const screamerCoastPerHeight = 1.35;

/**
 * A small rocket that whistles as it shoots up and burns out without a payload. It has one setting for its flight, its
 * height, on the scale of a shell's Time Till Stall: it climbs about as high as a shell of that height, up to 85.
 */
export class ScreamerEffect extends RocketEffect
{
	static readonly SCREAMER_PEAK_THRUST = 6; // in multiples of gravity
	static readonly MIN_HEIGHT = 10;
	static readonly MAX_HEIGHT = 85;
	static readonly DEFAULT_HEIGHT = 55;

	override readonly className: string = "ScreamerEffect";

	/** The thrust build, burn and coast ticks that take a screamer to the height. */
	static flightFor(height: number): { thrustBuildTime: number; burnTime: number; coastTime: number } {
		const clamped = Math.min(ScreamerEffect.MAX_HEIGHT, Math.max(ScreamerEffect.MIN_HEIGHT, height));
		const burnTime = Math.max(1, Math.round(screamerBurnPerHeight * clamped));
		return {
			thrustBuildTime: Math.max(1, Math.round(burnTime / 10)),
			burnTime,
			coastTime: Math.round(screamerCoastPerHeight * clamped)
		};
	}

	constructor(
		colours: LoadColours,
		public height: number = ScreamerEffect.DEFAULT_HEIGHT,
		trailDensity: number = 0.6,
		trailWidth: number = 1,
		trailLength: number = 15,
		azimuth: number = 0,
		tilt: number = 0,
		randomness: number = 0,
		particle: CrashedVehicleParticle | null = null,
		timeLeft?: number,
		position: string | CoordsXYZ = { x: 0, y: 0, z: 0 }
	) {
		const flight = ScreamerEffect.flightFor(height);
		super(colours, flight.thrustBuildTime, flight.burnTime, flight.coastTime, undefined, trailDensity, trailWidth, trailLength, azimuth, tilt, randomness, particle, timeLeft ?? flight.burnTime + flight.coastTime, position);
		this.type = EffectType.Screamer;
	}

	static override fromParkData(effect: any): ScreamerEffect
	{
		const screamer = new ScreamerEffect(
			LoadColours.fromParkData(effect?.colours),
			effect?.height ?? ScreamerEffect.DEFAULT_HEIGHT,
			effect?.trailDensity ?? 0.6,
			effect?.trailWidth ?? 1,
			effect?.trailLength ?? 15,
			effect?.azimuth ?? 0,
			effect?.tilt ?? 0,
			effect?.randomness ?? 0,
			null,
			effect?.timeLeft ?? 0,
			effect?.position ?? { x: 0, y: 0, z: 0 }
		);
		RocketEffect.restoreFlight(screamer, effect);
		return screamer;
	}

	protected override peakThrust(): number {
		return ScreamerEffect.SCREAMER_PEAK_THRUST;
	}

	protected override playLaunchSound(position: CoordsXYZ): void {
		fireworkAudio.playScreamer(position);
	}

	override GetSpriteString(): string {
		return sprite(GetColouredEffectSprite("effectScreamer", this.colours.getColour("trail1")));
	}
}
