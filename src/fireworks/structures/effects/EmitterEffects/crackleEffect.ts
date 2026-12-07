import { Colour } from "openrct2-flexui";
import { ColourOverridable, LoadColours } from "../../ColourStructures";
import { counterGravity1sec, tileSize, zScaleOffset } from "../../../helpers";
import { SpawnLight } from "../../../particleSpawner";
import { ColourOverrideResolver, EmitterEffect, EffectType } from "../../Effect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import { fireworkAudio } from "../../../../audio/fireworkAudio";

export class CrackleEffect extends EmitterEffect
{
	override readonly className: string = "CrackleEffect";

	/** Overridable by sequence entries when the crackle is an effect of its own; a plain colour when another effect makes it. */
	public colour: ColourOverridable;

	constructor(public size: number, public physicalSize: number, public delay: number, public fullDelay: number = delay, colour: Colour | ColourOverridable, public extraLongevity: number, duration: number = extraLongevity + 8 * physicalSize,  timeLeft: number = duration, public posOri: CoordsXYZ = { x: 0, y: 0, z: 0 })
	{
		super(EffectType.Crackle, duration, timeLeft,  0 as unknown as LoadColours, posOri);
		this.colour = ColourOverridable.fromParkData(colour);
	}

	override applyColourOverride(resolve: ColourOverrideResolver): void
	{
		this.colour = resolve(this.colour);
	}

	static fromParkData(effect: any): CrackleEffect
	{
		const crackle = new CrackleEffect(effect?.size ?? 0, effect?.physicalSize ?? 0, effect?.delay ?? 0, effect?.fullDelay ?? 0, effect?.colour ?? Colour.Invisible, effect?.extraLongevity ?? 0, effect?.duration, effect?.timeLeft, effect?.posOri ?? { x: 0, y: 0, z: 0 });
		// The position is where the crackle is anchored; posOri only follows it once the start delay has passed
		const position = effect?.position;
		if (typeof position === "string") {
			crackle.position = position;
		}
		else if (position && typeof position.x === "number" && typeof position.y === "number" && typeof position.z === "number") {
			crackle.position = { x: position.x, y: position.y, z: position.z };
		}
		return crackle;
	}

	override getSize(): number | undefined
	{
		return this.physicalSize;
	}

	override getDuration(): number
	{
		// Start delay, the crackling itself, and the life of the last particles
		return this.delay + this.duration + 5;
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): EmitterEffect | undefined
	{
		if (this.delay > 0)
			this.delay--;
		else {
			// The first particles appear now
			if (this.timeLeft === this.duration && this.physicalSize > 0)
				fireworkAudio.playCrackle(this.physicalSize, posOri);
			this.timeLeft--;
			this.posOri = posOri;
			for (let j = 0; j < 2 * this.physicalSize; j++){
				var	theta = Math.random() * 2 * Math.PI;
				var	phi = Math.acos(2 * Math.random() - 1);	

				let x3 = Math.sin(phi) * Math.cos(theta);
				let y3 = Math.sin(phi) * Math.sin(theta);
				let z3 = Math.cos(phi);

				let x = posOri.x + x3 * tileSize* this.physicalSize*0.8 * (((this.duration - this.timeLeft) + this.fullDelay) / (this.fullDelay + this.duration));		
				let y = posOri.y + y3 * tileSize* this.physicalSize*0.8 * (((this.duration - this.timeLeft) + this.fullDelay) / (this.fullDelay + this.duration));	
				let z = posOri.z + z3 * tileSize* this.physicalSize*0.8 * (((this.duration - this.timeLeft) + this.fullDelay) / (this.fullDelay + this.duration)) * zScaleOffset;
				x-= 0.5 * ((this.duration - this.timeLeft) + this.fullDelay);
				y-= 0.5 * ((this.duration - this.timeLeft) + this.fullDelay);
				z += this.fullDelay * 2.5;
				SpawnLight({x, y, z}, { x: 0, y: 0, z: counterGravity1sec}, this.colour.colour, this.colour.colour, 5);
			}
			
		}		
		return undefined;
	}

	override GetSpriteString(): string {
		return sprite(GetColouredEffectSprite("effectCrackle", this.colour.colour));
	}
}