import { GetColouredEffectSprite, sprite } from "../../../../img/images";
import { LoadColours, ShellColours } from "../../ColourStructures";
import { BurstEffect, EffectType } from "../../Effect";
import { Shell, ShotHeadType } from "../../Firework";
import { Load } from "../../Load";
import { ShellLoad } from "../../ShellLoad";

export class CometEffect extends BurstEffect {
	override readonly className: string = "CometEffect";

	constructor(extraLongevity: number, colours: LoadColours, public timeTillStall: number, public trailDensity: number = 0.5, public trailWidth: number = 3, tilt: number, azimuth: number, public trailLength: number = 40) {
		super(EffectType.Comet, 0, 0, extraLongevity, colours, azimuth, tilt);
	}

	static fromParkData(effect: any): CometEffect {
		return new CometEffect(effect?.extraLongevity ?? 0, LoadColours.fromParkData(effect?.colours), effect?.timeTillStall ?? 0, effect?.trailDensity ?? 0.5, effect?.trailWidth ?? 3, effect?.tilt ?? 0, effect?.azimuth ?? 0, effect?.trailLength ?? 40);
	}

	override getDuration(): number {
		// Flight time of the comet, plus a margin for its fading trail
		return this.extraLongevity + this.timeTillStall * 1.5 + 20;
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): BurstEffect | undefined {

		let shotColours = new ShellColours(this.colours.getColour("head"), this.colours.getColour("trail1"), this.colours.getColour("trail2"));
		const shot = Shell.fromGround("", new ShellLoad("", ShellLoad.explodeAtEnd, undefined, new Load([])), [], ShotHeadType.Big, true, this.trailDensity, this.trailWidth, posOri, shotColours, this.timeTillStall, this.extraLongevity + this.timeTillStall * 1.5, this.azimuth, this.tilt, 0, 0, 0, false, this.trailLength);
		shot.isComet = true;
		shot.Light();
		return undefined;
	}
	
	override GetSpriteString(): string {
		return sprite(GetColouredEffectSprite("effectCometMine", this.colours.getColour("trail1")));
	}
}