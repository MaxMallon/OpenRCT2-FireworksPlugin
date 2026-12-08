import { LoadColours } from "../../ColourStructures";
import { counterGravity1sec, DegreeToRad, tilePerSecond, zScaleOffset } from "../../../helpers";
import { SpawnLight } from "../../../particleSpawner";
import { BurstEffect, EffectType } from "../../Effect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";

export class StarEffect extends BurstEffect {
	override readonly className: string = "StarEffect";

	constructor(size: number, physicalSize: number, extraLongevity: number, colours: LoadColours, public spikeLength: number, azimuth: number = 0, tilt: number = 0, randomAngle: boolean = false) {
		super(EffectType.Star, size, physicalSize, extraLongevity, colours, azimuth, tilt, randomAngle);
	}

	static fromParkData(effect: any): StarEffect {
		return new StarEffect(effect?.size ?? 0, effect?.physicalSize ?? 0, effect?.extraLongevity ?? 0, LoadColours.fromParkData(effect?.colours), effect?.spikeLength ?? 0, effect?.azimuth ?? 0, effect?.tilt ?? 0, effect?.randomAngle ?? false);
	}

	override getDuration(): number {
		// Longest-lived particle: the innermost of each spike
		return this.extraLongevity + this.physicalSize * 18 + 15 + 5 * Math.max(0, this.spikeLength);
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): BurstEffect | undefined {
		this.LoadColoursFromSequence();
		let distance = 40;
		let maxCircumference = this.size * Math.PI * 2;
		const radiusRatio = this.physicalSize / this.size;
		let rows = maxCircumference / 2 / distance;
		let c1, c2;
		if (this.colours.pattern == "one-pair") {
			c1 = this.colours.getColour("colour1");
			c2 = this.colours.getColour("colour2");
		}

		// Roll the per-burst angles into locals. Make() must never write to the
		// blueprint: burst effects are fired straight off the stored definition.
		const azimuthDeg = this.randomAngle ? Math.random() * 360 : this.azimuth;
		const tiltDeg = this.randomAngle ? Math.random() * 360 : this.tilt;
		const azimuthRad = DegreeToRad(azimuthDeg);
		const tiltRad = DegreeToRad(tiltDeg);

		for (let i = 0; i < rows; i++) {
			let angle = (Math.PI / rows) * i;
			let radius = this.size * Math.sin(angle);
			let circumferance = radius * Math.PI * 2;
			let adjustedZRadius = this.physicalSize;
			let baseZ = adjustedZRadius * Math.cos(angle);
			let stepsAtHeight = Math.ceil(circumferance / distance);
			switch (this.colours.pattern) {
				case "2-halves":
					if (i < rows / 2) {
						c1 = this.colours.getColour("colour1A");
						c2 = this.colours.getColour("colour2A");
					}
					else {
						c1 = this.colours.getColour("colour1B");
						c2 = this.colours.getColour("colour2B");
					}
					break;
				case "colour-sequence-layered":
					c1 = c2 = this.colours.getColourList()[Math.floor(this.colours.colourList.length / rows * i)];
					break;
			}
			if (baseZ > 0)
				baseZ *= 1.05;

			for (let j = 0; j < stepsAtHeight; j++) {
				let a = j * Math.PI * 2 / stepsAtHeight;
				let rawX = radiusRatio * radius * Math.cos(a);
				let rawY = radiusRatio * radius * Math.sin(a);
				if (rawX > 0)
					rawX *= 1.4;
				if (rawY > 0)
					rawY *= 1.4

				// tilt around the X axis, then rotate around the vertical (Z) axis, so azimuth only changes the tilt direction
				const yTilted = rawY * Math.cos(tiltRad) - baseZ * Math.sin(tiltRad);
				const zTilted = rawY * Math.sin(tiltRad) + baseZ * Math.cos(tiltRad);
				let x = rawX * Math.cos(azimuthRad) - yTilted * Math.sin(azimuthRad);
				let y = rawX * Math.sin(azimuthRad) + yTilted * Math.cos(azimuthRad);
				// stretch the height only after turning, so a tilted burst keeps its shape
				let z = zTilted * zScaleOffset;


				switch (this.colours.pattern) {
					case "2-mixed":
						if (j % 2 == 0) {
							c1 = this.colours.getColour("colour1A");
							c2 = this.colours.getColour("colour2A");
						}
						else {
							c1 = this.colours.getColour("colour1B");
							c2 = this.colours.getColour("colour2B");
						}
						break;
					case "3-mixed":
						if (j % 3 == 0) {
							c1 = this.colours.getColour("colour1A");
							c2 = this.colours.getColour("colour2A");
						}
						else if (j % 3 == 1) {
							c1 = this.colours.getColour("colour1B");
							c2 = this.colours.getColour("colour2B");
						}
						else {
							c1 = this.colours.getColour("colour1C");
							c2 = this.colours.getColour("colour2C");
						}
						break;
					case "random": { //colours are used in pairs, an odd one out is paired with itself
						const pair = this.colours.getRandomColourPair();
						c1 = pair?.first;
						c2 = pair?.second;
						break;
					}

				}
				for (let k = 0; k < this.spikeLength; k++) {
					let velo = (5 + k) / 15;
					switch (this.colours.pattern) {
						case "2-layer-gumball":
							if (k < 5) {
								c1 = this.colours.getColour("colour1A");
								c2 = this.colours.getColour("colour2A");
							}
							else {
								c1 = this.colours.getColour("colour1B");
								c2 = this.colours.getColour("colour2B");
							}
							break;
						case "3-layer-gumball":
							if (k > 7) {
								c1 = this.colours.getColour("colour1A");
								c2 = this.colours.getColour("colour2A");
							}
							else if (k > 3) {
								c1 = this.colours.getColour("colour1B");
								c2 = this.colours.getColour("colour2B");
							}
							else {
								c1 = this.colours.getColour("colour1C");
								c2 = this.colours.getColour("colour2C");
							}
							break;
						case "colour-sequence-gumball":
							c1 = c2 = this.colours.getColourList()[Math.floor(this.colours.colourList.length / this.spikeLength * k)];
							break;
					}
					// SpawnLight leaves out a particle whose colours are both invisible
					if (c1 !== undefined && c2 !== undefined)
						SpawnLight(posOri, { x: tilePerSecond * x * velo, y: tilePerSecond * y * velo, z: 1.5 * counterGravity1sec + tilePerSecond * z * velo },
							c1, c2, this.extraLongevity + this.physicalSize * 18 + Math.random() * 15 + Math.random() * 5 * (this.spikeLength - k));
				}

			}
		}
		return undefined;
	}
	override GetSpriteString(): string {
		switch (this.colours.pattern) {
			case "one-pair":
				return sprite(GetColouredEffectSprite("effectStar", this.colours.getColour("colour1")));
			case "colour-sequence-layered":
			case "random":
			case "colour-sequence-gumball":
			case "colour-sequence":
				return sprite(GetColouredEffectSprite("effectStar", this.colours.getColourList()[0]));
			default:
				return sprite(GetColouredEffectSprite("effectStar", this.colours.getColour("colour1A")));

		}
	}
}