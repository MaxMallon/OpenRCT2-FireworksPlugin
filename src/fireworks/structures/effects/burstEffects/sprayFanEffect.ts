import { Colour } from "openrct2-flexui";
import { SprayEffectFromGround } from "./sprayEffect";
import { LoadColours } from "../../ColourStructures";
import { Effect, EffectType } from "../../Effect";
import { Firework } from "../../Firework";
import { FanEffect, FanSettings, parseFanSettings } from "../sequenceEffects/fanEffect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";

export class SprayFanEffect extends FanEffect
{
	override readonly className: string = "SprayFanEffect";

	constructor(public amount: number, extraLongevity: number, timeTillStall: number, colours: LoadColours, settings?: FanSettings)
	{
		super(EffectType.SprayFan, colours, extraLongevity, timeTillStall, settings ?? parseFanSettings(undefined));
	}

	static fromParkData(effect: any): SprayFanEffect
	{
		const fan = new SprayFanEffect(effect?.amount ?? 0, effect?.extraLongevity ?? 0, effect?.timeTillStall ?? 0, LoadColours.fromParkData(effect?.colours), parseFanSettings(effect, effect?.numberSprays));
		fan.launchSite = effect?.launchSite;
		return fan;
	}

	protected override get shotDuration(): number
	{
		return this.extraLongevity + this.timeTillStall + 30;
	}

	protected override createShot(index: number, shotCount: number, position: string | CoordsXYZ, offset: CoordsXYZ | undefined, azimuth: number, tilt: number, timeTillStall: number): Firework | undefined
	{
		const effects: Effect[] = [];
		if (this.colours.pattern == "colour-sequence-layered") {
			const list = this.colours.getColourList();
			for (let j = 0; j < list.length; j++) {
				effects.push(new SprayEffectFromGround(Math.ceil(this.amount / list.length), azimuth, tilt, timeTillStall + 4 * j - (4 * list.length), 0.9, this.extraLongevity, list[list.length - 1 - j]));
			}
		}
		else {
			effects.push(new SprayEffectFromGround(this.amount, azimuth, tilt, timeTillStall, 0.8, this.extraLongevity, this.colourForShot(index, shotCount)));
		}
		return FanEffect.groundEffectAt(effects, position, offset);
	}

	private colourForShot(i: number, count: number): Colour
	{
		switch (this.colours.pattern) {
			case "2-col-alternating":
				return this.colours.getColour(i % 2 == 0 ? "colour1" : "colour2");
			case "colour-sequence": {
				const list = this.colours.getColourList();
				return list[Math.min(Math.round(list.length / count * i), list.length - 1)];
			}
			case "solid":
				return this.colours.getColour("colour1");
			default:
				return Colour.Invisible;
		}
	}

	override GetSpriteString(): string {
		if (this.colours.pattern == "solid" || this.colours.pattern == "2-col-alternating")
			return sprite(GetColouredEffectSprite("effectSprayFan", this.colours.getColour("colour1")));
		else
			return sprite(GetColouredEffectSprite("effectSprayFan", this.colours.getColourList()[0]));
	}
}
