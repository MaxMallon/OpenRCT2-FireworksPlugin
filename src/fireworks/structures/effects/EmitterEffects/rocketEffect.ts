import { Colour } from "openrct2-flexui";
import { LoadColours } from "../../ColourStructures";
import { SpawnLight } from "../../../particleSpawner";
import { ColourOverrideResolver, Effect, EffectCloneLoad, EffectCloneShellLoad, EffectType, EmitterEffect } from "../../Effect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import { counterGravity1sec, DegreeToRad, TICKS_PER_SECOND, UNITS_PER_WORLD_UNIT } from "../../../helpers";
import { cloneEffect } from "../../../cloneHelpers";
import { AddFireworkToEmit } from "../../../fireworksEffectsPlayer";
import type { ValidationContext, ValidationIssue } from "../../../usageChecker";
import type { Reference } from "../../Reference";
import { fireworkAudio } from "../../../../audio/fireworkAudio";
import { Load } from "../../Load";

export const ROCKET_PAYLOAD_TYPES: EffectType[] = [
	EffectType.Sphere, EffectType.Star, EffectType.Ring, EffectType.Diabolo,
	EffectType.MicroBurst, EffectType.FlyingFish, EffectType.Palm, EffectType.SprayBurst, EffectType.Crackle
];

export class RocketEffect extends EmitterEffect
{
	public posX: number = 0;
	public posY: number = 0;
	public posZ: number = 0;
	public velX: number = 0;
	public velY: number = 0;
	public velZ: number = 0;
	public age: number = 0;
	public burnActual: number = 0; // rolled per launch: burn time after randomness
	public devTilt: number = 0; // rolled per launch: how far the thrust direction swings off-course by burnout
	public devAzimuth: number = 0;

	// Units per tickÂ², from CrashedVehicleParticle::Update (AccelerationZ -= 5041 each tick)
	static readonly GRAVITY = counterGravity1sec / TICKS_PER_SECOND / UNITS_PER_WORLD_UNIT;
	static readonly PEAK_THRUST = 3; // in multiples of gravity
	static readonly TIMING_RANDOMNESS = 0.05; // burn and coast vary by this fraction at 100% randomness
	static readonly COAST_TRAIL_SCALE = 0.5; // trail width and length while coasting, relative to the burn
	static readonly MAX_DEVIATION = 90; // degrees the thrust swings off-course at 100% randomness

	override readonly className: string = "RocketEffect";

	constructor(
		colours: LoadColours,
		public thrustBuildTime: number = 10, // ticks for thrust to climb linearly from 0 to peak
		public burnTime: number = 40, // ticks of thrust in total (including the build-up)
		public coastTime: number = 40, // ticks of unpowered climb before the payload bursts
		public payload: Effect | undefined = undefined,
		public trailDensity: number = 0.5,
		public trailWidth: number = 3,
		public trailLength: number = 40,
		public azimuth: number = 0,
		public tilt: number = 0,
		public randomness: number = 0,
		public particle: CrashedVehicleParticle | null = null,
		timeLeft: number = burnTime + coastTime,
		position: string | CoordsXYZ = { x: 0, y: 0, z: 0 }
	) {
		super(EffectType.Rocket, burnTime + coastTime, timeLeft, colours, position);
	}

	override cloneNestedState(clone: Effect, _cloneLoad: EffectCloneLoad, _cloneShellLoad: EffectCloneShellLoad): void {
		// The payload gets its own colours and nested state, so overrides applied to the clone stay off the stored definition
		if (this.payload) (clone as RocketEffect).payload = cloneEffect(this.payload);
	}

	override uses(ref: Reference): boolean {
		return super.uses(ref) || (this.payload?.uses(ref) ?? false);
	}

	override mentions(ref: Reference): boolean {
		return super.mentions(ref) || (this.payload?.mentions(ref) ?? false);
	}

	override describeUse(ref: Reference): string | undefined {
		return super.describeUse(ref) ?? this.payload?.describeUse(ref);
	}

	/** The payload keeps its place with the reference cleared, even when it would be lost on its own. */
	override removeReference(ref: Reference): boolean {
		this.payload?.removeReference(ref);
		return super.removeReference(ref);
	}

	override isValid(ctx: ValidationContext, issues: ValidationIssue[], path: string): boolean {
		let valid = super.isValid(ctx, issues, path);
		if (this.payload && !this.payload.isValid(ctx, issues, `${path} > Payload`)) {
			valid = false;
		}
		return valid;
	}

	override applyColourOverride(resolve: ColourOverrideResolver): void {
		super.applyColourOverride(resolve);
		this.payload?.applyColourOverride(resolve);
	}

	override toParkData(): any
	{
		return {
			...super.toParkData(),
			particle: undefined,
			particleId: this.particle?.id ?? -1,
			payload: this.payload?.toParkData()
		};
	}

	protected override getDirtyCheckExcludedFields(): readonly string[] {
		return [
			"particle",
			"particleId",
			"position",
			"timeLeft",
			"posX",
			"posY",
			"posZ",
			"velX",
			"velY",
			"velZ",
			"age",
			"burnActual",
			"devTilt",
			"devAzimuth"
		];
	}

	override getDirtyCheckData(): any {
		const data = super.getDirtyCheckData();
		data.payload = this.payload?.getDirtyCheckData();
		return data;
	}

	static fromParkData(effect: any, decodeEffect: (effect: any) => Effect): RocketEffect
	{
		const rocket = new RocketEffect(
			LoadColours.fromParkData(effect?.colours),
			effect?.thrustBuildTime ?? 10,
			effect?.burnTime ?? 40,
			effect?.coastTime ?? 40,
			effect?.payload ? decodeEffect(effect.payload) : undefined,
			effect?.trailDensity ?? 0.5,
			effect?.trailWidth ?? 3,
			effect?.trailLength ?? 40,
			effect?.azimuth ?? 0,
			effect?.tilt ?? 0,
			effect?.randomness ?? 0,
			null,
			effect?.timeLeft ?? 0,
			effect?.position ?? { x: 0, y: 0, z: 0 }
		);
		RocketEffect.restoreFlight(rocket, effect);
		return rocket;
	}

	/** Puts back the state of a flight that was saved while going. */
	protected static restoreFlight(rocket: RocketEffect, effect: any): void
	{
		rocket.duration = effect?.duration ?? rocket.burnTime + rocket.coastTime;
		rocket.posX = effect?.posX ?? 0;
		rocket.posY = effect?.posY ?? 0;
		rocket.posZ = effect?.posZ ?? 0;
		rocket.velX = effect?.velX ?? 0;
		rocket.velY = effect?.velY ?? 0;
		rocket.velZ = effect?.velZ ?? 0;
		rocket.age = effect?.age ?? 0;
		rocket.burnActual = effect?.burnActual ?? rocket.burnTime;
		rocket.devTilt = effect?.devTilt ?? 0;
		rocket.devAzimuth = effect?.devAzimuth ?? 0;
	}

	/** Peak thrust in multiples of gravity. */
	protected peakThrust(): number {
		return RocketEffect.PEAK_THRUST;
	}


	protected playLaunchSound(position: CoordsXYZ): void {
		fireworkAudio.playRocketLaunch(position);
	}

	override getDuration(): number {
		return this.burnTime + this.coastTime + (this.payload?.getDuration() ?? 0);
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): EmitterEffect | undefined
	{
		this.age++;

		if (this.age === 1)
		{
			let burn = this.burnTime;
			let coast = this.coastTime;
			this.devTilt = 0;
			this.devAzimuth = 0;
			if (this.randomness > 0)
			{
				const r = this.randomness / 100;
				burn *= 1 + (Math.random() * 2 - 1) * RocketEffect.TIMING_RANDOMNESS * r;
				coast *= 1 + (Math.random() * 2 - 1) * RocketEffect.TIMING_RANDOMNESS * r;
				// The thrust swings off-course in a random direction, always starting from the set direction
				const swing = Math.random() * r * RocketEffect.MAX_DEVIATION;
				const heading = Math.random() * 2 * Math.PI;
				this.devTilt = swing * Math.cos(heading);
				this.devAzimuth = swing * Math.sin(heading);
			}
			this.burnActual = Math.max(1, Math.round(burn));
			const flight = this.burnActual + Math.max(0, Math.round(coast));
			this.duration = flight;
			this.timeLeft = flight;

			const head = this.colours.getColour("head");
			const particle = SpawnLight(posOri, { x: 0, y: 0, z: 0 }, head, head, flight + 1, true);
			if (particle) this.particle = particle;
			if (!this.particle) { this.timeLeft = 0; return undefined; }
			this.posX = posOri.x;
			this.posY = posOri.y;
			this.posZ = posOri.z;
			this.velX = 0;
			this.velY = 0;
			this.velZ = 0;
			return undefined;
		}

		this.timeLeft--;
		if (!this.particle) { this.timeLeft = 0; return undefined; }

		// Burn: we steer the position with thrust and gravity, trail on; vertical speed never goes below 0 so it can't sink into the pad.
		// Coast: no thrust, the game's own gravity and drag take over from the speed at burnout.
		const scale = UNITS_PER_WORLD_UNIT;
		const g = RocketEffect.GRAVITY;
		const tau = this.age - 2; // ticks since launch
		const steered = tau < this.burnActual;
		if (steered)
		{
			const progress = tau / this.burnActual;
			const tiltRad = DegreeToRad(this.tilt + this.devTilt * progress);
			const azimuthRad = DegreeToRad(this.azimuth + this.devAzimuth * progress);
			const build = Math.max(1, this.thrustBuildTime);
			const level = Math.min(1, (tau + 1) / build);
			const thrust = level * this.peakThrust() * g;
			const wasStill = this.velX === 0 && this.velY === 0 && this.velZ === 0;
			this.velX += Math.sin(azimuthRad) * Math.sin(tiltRad) * thrust;
			this.velY += Math.cos(azimuthRad) * Math.sin(tiltRad) * thrust;
			this.velZ += Math.cos(tiltRad) * thrust - g;
			this.velX -= this.velX / 256; // same air resistance as the game
			this.velY -= this.velY / 256;
			this.velZ -= this.velZ / 256;
			this.velZ = Math.max(0, this.velZ);
			// The launch sound goes off as the rocket starts to move, once its thrust has overcome gravity
			if (wasStill && (this.velX !== 0 || this.velY !== 0 || this.velZ !== 0)) {
				this.playLaunchSound({ x: this.posX, y: this.posY, z: this.posZ });
			}
			this.posX += this.velX;
			this.posY += this.velY;
			this.posZ += this.velZ;
			this.particle.x = this.posX;
			this.particle.y = this.posY;
			this.particle.z = this.posZ;
			// While steered, the game's own velocity keeps accumulating gravity unseen, so wipe it every tick.
			this.particle.velocity = { x: 0, y: 0, z: 0 };
			this.particle.acceleration = { x: 0, y: 0, z: 0 };
			if (tau === this.burnActual - 1)
			{
				// Burnout: hand the steered speed to the game's physics, which take it from here.
				this.particle.acceleration = { x: Math.round(this.velX * scale), y: Math.round(this.velY * scale), z: Math.round(this.velZ * scale) };
			}
			else
			{
				this.emitTrail(level);
			}
		}
		else
		{
			this.posX = this.particle.x;
			this.posY = this.particle.y;
			this.posZ = this.particle.z;
			this.emitTrail(1, RocketEffect.COAST_TRAIL_SCALE);
		}
		if (this.timeLeft <= 0)
		{
			// While steered the particle's own velocity is zeroed, so pass on the steered one instead.
			const v = steered
				? { x: Math.round(this.velX * scale), y: Math.round(this.velY * scale), z: Math.round(this.velZ * scale) }
				: this.particle.acceleration;
			const burstPosition = { x: this.posX, y: this.posY, z: this.posZ };
			// Sounds like a shell's load holding just the payload
			const payloadLoad = new Load(this.payload ? [this.payload] : []);
			if (payloadLoad.hasBurst()) fireworkAudio.playShellBurst(payloadLoad.getSize(), burstPosition);
			if (this.payload instanceof EmitterEffect) {
				const emitter = cloneEffect(this.payload) as EmitterEffect;
				emitter.position = burstPosition;
				emitter.baseVelocity = { x: v.x, y: v.y, z: v.z };
				AddFireworkToEmit(emitter);
			}
			else {
				this.payload?.Make(burstPosition, { x: v.x, y: v.y, z: v.z });
			}
		}
		return undefined;
	}
	private emitTrail(strength: number = 1, scale: number = 1): void
	{
		const colour1: Colour = this.colours.getColour("trail1");
		const colour2: Colour = this.colours.getColour("trail2");
		const s = this.trailWidth * scale;
		const r = Math.random() * this.trailDensity * strength;
		for (let j = 0; j < 1; j += 0.2)
		{
			if (r > j)
				SpawnLight(
					{ x: this.posX + Math.random() * 2 * s - s, y: this.posY + Math.random() * 2 * s - s, z: this.posZ + Math.random() * 2 * s - s },
					{ x: 0, y: 0, z: counterGravity1sec },
					colour1, colour2,
					(this.trailLength * 0.2 + Math.random() * this.trailLength) * scale
				);
		}
	}

	override GetSpriteString(): string {
		return sprite(GetColouredEffectSprite("effectRocket", this.colours.getColour("trail1")))
			+ (this.payload?.GetSpriteString() ?? "");
	}
}

// Kept in this file so it is defined right after RocketEffect, which other modules reach through import cycles.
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
