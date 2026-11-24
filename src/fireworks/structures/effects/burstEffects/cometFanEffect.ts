import { Colour } from "openrct2-flexui";
import { LoadColours, ShellColours } from "../../ColourStructures";
import { EffectType } from "../../Effect";
import { Firework, Shell, ShotHeadType } from "../../Firework";
import { ShellLoad } from "../../ShellLoad";
import { Load } from "../../Load";
import { FanEffect, FanSettings, parseFanSettings } from "../sequenceEffects/fanEffect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";

export class CometFanEffect extends FanEffect {
	override readonly className: string = "CometFanEffect";

	constructor(colours: LoadColours, extraLongevity: number, timeTillStall: number, public trailDensity: number = 0.5, public trailWidth: number = 3, public trailLength: number = 40, settings?: FanSettings) {
		super(EffectType.CometFan, colours, extraLongevity, timeTillStall, settings ?? parseFanSettings(undefined));
	}

	static fromParkData(effect: any): CometFanEffect {
		const fan = new CometFanEffect(LoadColours.fromParkData(effect?.colours), effect?.extraLongevity ?? 0, effect?.timeTillStall ?? 0, effect?.trailDensity ?? 0.5, effect?.trailWidth ?? 3, effect?.trailLength ?? 40, parseFanSettings(effect, effect?.numberComets));
		fan.launchSite = effect?.launchSite;
		return fan;
	}

	protected override get shotDuration(): number {
		// Flight time of the longest-lived comet, plus a margin for its fading trail
		return this.extraLongevity + this.longestStall * 1.5 + 20;
	}

	protected override createShot(index: number, shotCount: number, position: string | CoordsXYZ, offset: CoordsXYZ | undefined, azimuth: number, tilt: number, timeTillStall: number): Firework | undefined {
		const shell = Shell.fromGround("", new ShellLoad("", ShellLoad.explodeAtEnd, undefined, new Load([])), [], ShotHeadType.Big, true, this.trailDensity, this.trailWidth, position, this.coloursForShot(index, shotCount), timeTillStall, this.extraLongevity + timeTillStall * 1.5, azimuth, tilt, 0, 0, 0, false, this.trailLength);
		shell.positionOffset = offset;
		shell.isComet = true;
		return shell;
	}

	private coloursForShot(i: number, count: number): ShellColours {
		const list = this.colours.getColourList();
		const fromList = (): Colour => list[Math.min(Math.round(list.length / count * i), list.length - 1)];
		switch (this.colours.pattern) {
			case "2-col-alternating":
				return i % 2 == 0
					? new ShellColours(this.colours.getColour("headA"), this.colours.getColour("trail1A"), this.colours.getColour("trail2A"))
					: new ShellColours(this.colours.getColour("headB"), this.colours.getColour("trail1B"), this.colours.getColour("trail2B"));
			case "colour-sequence-trail": {
				const col = fromList();
				return new ShellColours(this.colours.getColour("head"), col, col);
			}
			case "colour-sequence-head":
				return new ShellColours(fromList(), this.colours.getColour("trail1"), this.colours.getColour("trail2"));
			case "colour-sequence": {
				const col = fromList();
				return new ShellColours(col, col, col);
			}
			case "solid":
			default:
				return new ShellColours(this.colours.getColour("head"), this.colours.getColour("trail1"), this.colours.getColour("trail2"));
		}
	}

	override GetSpriteString(): string {
		switch (this.colours.pattern) {
			case "solid":
			default:
				return sprite(GetColouredEffectSprite("effectCometFan", this.colours.getColour("trail1")));
			case "2-col-alternating":
				return sprite(GetColouredEffectSprite("effectCometFan", this.colours.getColour("trail1A")));
			case "colour-sequence-trail":
			case "colour-sequence-head":
			case "colour-sequence":
				return sprite(GetColouredEffectSprite("effectCometFan", this.colours.getColourList()[0]));
		}
	}
}
