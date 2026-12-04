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
	static readonly defaultVerticalSpread = 0.8;

	/** verticalSpread is that of every spray: see SprayEffectFromGround. */
	constructor(public amount: number, extraLongevity: number, timeTillStall: number, colours: LoadColours, settings?: FanSettings, public verticalSpread: number = SprayFanEffect.defaultVerticalSpread)
	{
		super(EffectType.SprayFan, colours, extraLongevity, timeTillStall, settings ?? parseFanSettings(undefined));
	}

	static fromParkData(effect: any): SprayFanEffect
	{
		const fan = new SprayFanEffect(effect?.amount ?? 0, effect?.extraLongevity ?? 0, effect?.timeTillStall ?? 0, LoadColours.fromParkData(effect?.colours), parseFanSettings(effect, effect?.numberSprays), effect?.verticalSpread);
		fan.launchSite = effect?.launchSite;
		return fan;
	}

	protected override get shotDuration(): number
	{
		return this.extraLongevity + this.longestStall + 30;
	}

	protected override createShot(index: number, shotCount: number, position: string | CoordsXYZ, offset: CoordsXYZ | undefined, azimuth: number, tilt: number, timeTillStall: number): Firework | undefined
	{
		const effects: Effect[] = [];
		if (this.colours.pattern == "colour-sequence-layered") {
			const list = this.colours.getColourList();
			// Layers sit 4 ticks of stall apart, closer together when the list is long, so the lowest keeps at least half the stall time
			const layerSpacing = SprayFanEffect.layerSpacing(timeTillStall, list.length);
			for (let j = 0; j < list.length; j++) {
				effects.push(new SprayEffectFromGround(Math.ceil(this.amount / list.length), azimuth, tilt, timeTillStall - layerSpacing * (list.length - j), this.verticalSpread, this.extraLongevity, list[list.length - 1 - j]));
			}
		}
		else {
			effects.push(new SprayEffectFromGround(this.amount, azimuth, tilt, timeTillStall, this.verticalSpread, this.extraLongevity, this.colourForShot(index, shotCount)));
		}
		return FanEffect.groundEffectAt(effects, position, offset);
	}

	/** Stall time between neighbouring layers of a layered colour sequence. */
	static layerSpacing(timeTillStall: number, layerCount: number): number
	{
		if (layerCount <= 0) return 0;
		return Math.min(4, Math.max(0, timeTillStall) / (2 * layerCount));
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
