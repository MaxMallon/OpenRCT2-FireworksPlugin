import { LoadColours } from "../../ColourStructures";
import { EffectType } from "../../Effect";
import { SphereEffect } from "./sphereEffect";

export class DiaboloEffect extends SphereEffect {
	override readonly className: string = "DiaboloEffect";

	constructor(size: number, physicalSize: number, extraLongevity: number, colours: LoadColours, azimuth: number = 0, tilt: number = 0, randomAngle: boolean = false) {
		super(size, physicalSize, extraLongevity, colours, azimuth, tilt, randomAngle, EffectType.Diabolo);
	}

	static override fromParkData(effect: any): DiaboloEffect {
		return new DiaboloEffect(effect?.size ?? 0, effect?.physicalSize ?? 0, effect?.extraLongevity ?? 0, LoadColours.fromParkData(effect?.colours), effect?.azimuth ?? 0, effect?.tilt ?? 0, effect?.randomAngle ?? false);
	}

	protected override getBaseZ(adjustedZRadius: number, angle: number): number {
		const cosine = Math.cos(angle);
		const direction = cosine >= 0 ? 1 : -1;
		return direction * adjustedZRadius * (1 - Math.abs(cosine));
	}

	protected override getLayeredSequenceProgress(_row: number, _rows: number, baseZ: number, adjustedZRadius: number): number {
		return adjustedZRadius === 0 ? 0 : (1 - baseZ / adjustedZRadius) / 2;
	}

	protected override getSpriteName(): "effectDiabolo" {
		return "effectDiabolo";
	}
}