import { Colour } from "openrct2-flexui";
import { LoadColours } from "../../ColourStructures";
import { counterGravity1sec, DegreeToRad, tilePerSecond } from "../../../helpers";
import { SpawnLight } from "../../../particleSpawner";
import { SingularFishEffect } from "../EmitterEffects/singularFishEffect";
import { BurstEffect, EffectType, emitterRuntime } from "../../Effect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";

export class FlyingFishEffect extends BurstEffect {
	override readonly className: string = "FlyingFishEffect";

	constructor(size: number, physicalSize: number, extraLongevity: number, colours: LoadColours, azimuth: number = 0, tilt: number = 0, randomAngle: boolean = false) {
		super(EffectType.FlyingFish, size, physicalSize, extraLongevity, colours, azimuth, tilt, randomAngle);
	}

	static fromParkData(effect: any): FlyingFishEffect {
		return new FlyingFishEffect(effect?.size ?? 0, effect?.physicalSize ?? 0, effect?.extraLongevity ?? 0, LoadColours.fromParkData(effect?.colours), effect?.azimuth ?? 0, effect?.tilt ?? 0, effect?.randomAngle ?? false);
	}

	override getDuration(): number {
		return this.extraLongevity + this.physicalSize * 35;
	}

	/** The fish fly at half to all of the Size's speed, so the burst sounds three quarters of its Size. */
	override getSize(): number {
		return 0.75 * this.physicalSize;
	}

	override Make(posOri: CoordsXYZ, _velocity: CoordsXYZ): BurstEffect | undefined {
		this.LoadColoursFromSequence();
		let colour = Colour.Invisible;
		const hs = 2; // half-spacing for the 2x2x2 cluster
		const clusterOffsets = [
			{ x: -hs, y: -hs, z: -hs }, { x: -hs, y: -hs, z: hs },
			{ x: -hs, y:  hs, z: -hs }, { x: -hs, y:  hs, z: hs },
			{ x:  hs, y: -hs, z: -hs }, { x:  hs, y: -hs, z: hs },
			{ x:  hs, y:  hs, z: -hs }, { x:  hs, y:  hs, z: hs },
		];

		// Roll the per-burst angles into locals. Make() must never write to the
		// blueprint: burst effects are fired straight off the stored definition.
		const azimuthDeg = this.randomAngle ? Math.random() * 360 : this.azimuth;
		const tiltDeg = this.randomAngle ? Math.random() * 360 : this.tilt;
		const azimuthRad = DegreeToRad(azimuthDeg);
		const tiltRad = DegreeToRad(tiltDeg);

		for (let i = 0; i < this.size; i++) {{
			switch (this.colours.pattern) {
				case "one-colour":
					colour = this.colours.getColour("colour1");
					break;
				case "two-colours":
					if (i % 2 == 0) {
						colour = this.colours.getColour("colour1");
					}
					else {
						colour = this.colours.getColour("colour2");
					}
					break;
				case "three-colours":
					if (i % 3 == 0) {
						colour = this.colours.getColour("colour1");
					}
					else if (i % 3 == 1) {
						colour = this.colours.getColour("colour2");
					}
					else {
						colour = this.colours.getColour("colour3");
					}
					break;
					case "colour-sequence":
					colour = this.colours.getColourList()[Math.min(Math.round(this.colours.colourList.length / this.size * i), this.colours.colourList.length - 1)];
					break;				
			}
			const angle1 = Math.random() * Math.PI * 2;
			const angle2 = Math.random() * Math.PI * 2;
			let xDir = Math.cos(angle1) * Math.sin(angle2);
			let yDir = Math.sin(angle1) * Math.sin(angle2);
			let zDir = Math.cos(angle2);

			// tilt around the X axis, then rotate around the vertical (Z) axis, so azimuth only changes the tilt direction
			const yTilted = yDir * Math.cos(tiltRad) - zDir * Math.sin(tiltRad);
			const zTilted = yDir * Math.sin(tiltRad) + zDir * Math.cos(tiltRad);
			const xRotated = xDir * Math.cos(azimuthRad) - yTilted * Math.sin(azimuthRad);
			const yRotated = xDir * Math.sin(azimuthRad) + yTilted * Math.cos(azimuthRad);
			xDir = xRotated;
			yDir = yRotated;
			zDir = zTilted;

			const speed = tilePerSecond * this.physicalSize * (Math.random() * 0.5 + 0.5);
			const longevity = this.extraLongevity + this.physicalSize * 15 + Math.random() * 15 * this.physicalSize;
			const vel = { x: speed * xDir, y: speed * yDir, z: 1.5 * counterGravity1sec + speed * zDir };
			const horizLen = Math.sqrt(xDir * xDir + yDir * yDir);
			const perpSign = Math.random() < 0.5 ? 1 : -1;
			const perpX = horizLen > 0.001 ? perpSign * yDir / horizLen : perpSign;
			const perpY = horizLen > 0.001 ? perpSign * -xDir / horizLen : 0;
			const swimDelay = Math.floor(longevity * 0.35);
			const accLength = Math.floor(longevity * 0.5);
			let firstInCluster = true;
			for (const offset of clusterOffsets) {
				const spawnPos = { x: posOri.x + offset.x, y: posOri.y + offset.y, z: posOri.z + offset.z };
				const particle = SpawnLight(spawnPos, vel, colour, colour, longevity, true, 0);
				if (particle) {
					particle.colours = { body: Colour.Invisible, trim: Colour.Invisible };
					if (firstInCluster) {
						const trailColour = this.colours.getColour("trailColour");
						emitterRuntime().addTrail(Math.floor(longevity), 2, 0.15, trailColour, trailColour, particle);
						firstInCluster = false;
					}
					emitterRuntime().addEmitter(new SingularFishEffect(
						Math.floor(longevity), swimDelay, colour,
						{ x: perpX, y: perpY, z: 0 },
						accLength, accLength,
						speed * 0.05,
						particle
					));
				}
			}
			}
		}
		return undefined;
	}

	override GetSpriteString(): string {
		if (this.colours.pattern == "colour-sequence" && this.colours.colourList.length > 0) {
			return sprite(GetColouredEffectSprite("effectFlyingFish", this.colours.getColourList()[0]));
		}
		return sprite(GetColouredEffectSprite("effectFlyingFish", this.colours.getColour("colour1")));
	}
}