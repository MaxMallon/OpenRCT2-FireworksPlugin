import { Colour } from "openrct2-flexui";
import { LoadColours, ShellColours } from "../../ColourStructures";
import { DegreeToRad } from "../../../helpers";
import { EffectType, SequenceProducingEffect } from "../../Effect";
import { Firework, GroundEffect, Shell, ShotHeadType } from "../../Firework";
import { Load } from "../../Load";
import { Sequence, SequenceEntry, SequenceItemType } from "../../Sequence";
import { ShellLoad } from "../../ShellLoad";
import { CrackleEffect } from "../EmitterEffects/crackleEffect";
import { RocketEffect, ScreamerEffect } from "../EmitterEffects/rocketEffect";
import { GetColouredEffectSprite, sprite } from "../../../../img/images";

export enum BatteryProjectile {
	Comet = "comet",
	Rocket = "rocket",
	Screamer = "screamer"
}

export enum BatteryFireOrder {
	RowByRow = "row-by-row",
	ColumnByColumn = "column-by-column",
	RowByRowAlternating = "row-by-row-alternating",
	ColumnByColumnAlternating = "column-by-column-alternating",
	SpiralOutLeft = "spiral-out-left",
	SpiralOutRight = "spiral-out-right",
	SpiralInLeft = "spiral-in-left",
	SpiralInRight = "spiral-in-right",
	Random = "random"
}

export class BatteryEffect extends SequenceProducingEffect {
	override readonly className: string = "BatteryEffect";

	static readonly CRACKLE_DURATION = 40;

	constructor(
		colours: LoadColours,
		public rows: number = 4,
		public columns: number = 4,
		public spacing: number = 4, // world units between neighbouring launch tubes
		public interval: number = 5, // ticks between consecutive launches
		public projectile: BatteryProjectile = BatteryProjectile.Comet,
		public spreadAngle: number = 5, // degrees, total cone of trajectories at 0 randomness
		public randomness: number = 0,
		public tilt: number = 0, // base tilt of the whole battery
		public azimuth: number = 0, // base azimuth of the whole battery
		public crackle: boolean = false,
		public trailDensity: number = 0.5,
		public trailWidth: number = 3,
		public trailLength: number = 40,
		public timeTillStall: number = 50, // comet flight
		public extraLongevity: number = 0, // comet flight
		public thrustBuildTime: number = 10, // rocket flight
		public burnTime: number = 60, // rocket flight
		public coastTime: number = 40, // rocket flight
		public fireOrder: BatteryFireOrder = BatteryFireOrder.RowByRowAlternating,
		public screamerThrustBuildTime: number = 3, // screamer flight
		public screamerBurnTime: number = 20, // screamer flight
		public screamerCoastTime: number = 10 // screamer flight
	) {
		super(EffectType.Battery, colours);
	}

	static fromParkData(effect: any): BatteryEffect {
		const battery = BatteryEffect.fromParkDataFields(effect);
		battery.launchSite = effect?.launchSite;
		return battery;
	}

	private static fromParkDataFields(effect: any): BatteryEffect {
		return new BatteryEffect(
			LoadColours.fromParkData(effect?.colours),
			effect?.rows ?? 4,
			effect?.columns ?? 4,
			effect?.spacing ?? 4,
			effect?.interval ?? 5,
			BatteryEffect.parseProjectile(effect?.projectile),
			effect?.spreadAngle ?? 5,
			effect?.randomness ?? 0,
			effect?.tilt ?? 0,
			effect?.azimuth ?? 0,
			effect?.crackle ?? false,
			effect?.trailDensity ?? 0.5,
			effect?.trailWidth ?? 3,
			effect?.trailLength ?? 40,
			effect?.timeTillStall ?? 50,
			effect?.extraLongevity ?? 0,
			effect?.thrustBuildTime ?? 10,
			effect?.burnTime ?? 60,
			effect?.coastTime ?? 40,
			BatteryEffect.parseFireOrder(effect?.fireOrder),
			effect?.screamerThrustBuildTime ?? 3,
			effect?.screamerBurnTime ?? 20,
			effect?.screamerCoastTime ?? 10
		);
	}

	static parseProjectile(value: any): BatteryProjectile {
		return value === BatteryProjectile.Rocket || value === BatteryProjectile.Screamer ? value : BatteryProjectile.Comet;
	}

	/** Whether the projectiles can end in a crackle; a screamer burns out without one. */
	get hasCrackle(): boolean {
		return this.crackle && this.projectile !== BatteryProjectile.Screamer;
	}

	static parseFireOrder(value: any): BatteryFireOrder {
		return (BatteryFireOrder as any)[Object.keys(BatteryFireOrder).filter(k => (BatteryFireOrder as any)[k] === value)[0]] ?? BatteryFireOrder.RowByRowAlternating;
	}

	private get shotCount(): number {
		return Math.max(1, Math.floor(this.rows)) * Math.max(1, Math.floor(this.columns));
	}

	private get shotDuration(): number {
		const flight = this.projectile === BatteryProjectile.Comet ? this.extraLongevity + this.timeTillStall * 1.5 + 20
			: this.projectile === BatteryProjectile.Screamer ? this.screamerBurnTime + this.screamerCoastTime
			: this.burnTime + this.coastTime;
		return flight + (this.hasCrackle ? BatteryEffect.CRACKLE_DURATION : 0);
	}

	override getDuration(): number {
		return (this.shotCount - 1) * this.interval + this.shotDuration;
	}

	override produceSequence(origin: CoordsXYZ): Sequence {
		this.LoadColoursFromSequence(); // ensure colours are up to date
		const items: SequenceEntry[] = [];
		const order = this.getFireOrder();
		for (let i = 0; i < order.length; i++) {
			const item = this.buildRuntimeItem(order[i], origin, i);
			if (!item) continue;
			const entry = new SequenceEntry(
				"",
				item instanceof Shell ? SequenceItemType.Shell : SequenceItemType.GroundEffect,
				items.length === 0 ? 0 : this.interval,
				0,
				true,
				item
			);
			entry.runtimeRebuild = { effect: this.toParkData(), index: order[i], shot: i, origin: { x: origin.x, y: origin.y, z: origin.z } };
			items.push(entry);
		}
		return new Sequence("", items);
	}

	/** Cell indices (row * columns + column) in the order they are fired. */
	getFireOrder(): number[] {
		const rows = Math.max(1, Math.floor(this.rows));
		const columns = Math.max(1, Math.floor(this.columns));
		const cell = (r: number, c: number): number => r * columns + c;
		const order: number[] = [];
		switch (this.fireOrder) {
			case BatteryFireOrder.ColumnByColumn:
				for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) order.push(cell(r, c));
				break;
			case BatteryFireOrder.RowByRowAlternating:
				for (let r = 0; r < rows; r++) for (let k = 0; k < columns; k++) order.push(cell(r, r % 2 == 0 ? k : columns - 1 - k));
				break;
			case BatteryFireOrder.ColumnByColumnAlternating:
				for (let c = 0; c < columns; c++) for (let k = 0; k < rows; k++) order.push(cell(c % 2 == 0 ? k : rows - 1 - k, c));
				break;
			case BatteryFireOrder.SpiralInLeft:
				return BatteryEffect.spiralIn(rows, columns, true);
			case BatteryFireOrder.SpiralInRight:
				return BatteryEffect.spiralIn(rows, columns, false);
			case BatteryFireOrder.SpiralOutLeft:
				return BatteryEffect.spiralIn(rows, columns, false).reverse();
			case BatteryFireOrder.SpiralOutRight:
				return BatteryEffect.spiralIn(rows, columns, true).reverse();
			case BatteryFireOrder.Random:
				for (let i = 0; i < rows * columns; i++) order.push(i);
				for (let i = order.length - 1; i > 0; i--) {
					const j = Math.floor(Math.random() * (i + 1));
					const t = order[i]; order[i] = order[j]; order[j] = t;
				}
				break;
			case BatteryFireOrder.RowByRow:
			default:
				for (let i = 0; i < rows * columns; i++) order.push(i);
		}
		return order;
	}

	/** Walks inwards from the first corner; left turns counter-clockwise (along columns first, increasing Y then X), right clockwise. */
	private static spiralIn(rows: number, columns: number, left: boolean): number[] {
		const steps = left ? [[0, 1], [1, 0], [0, -1], [-1, 0]] : [[1, 0], [0, 1], [-1, 0], [0, -1]];
		const visited: boolean[] = [];
		const order: number[] = [];
		let r = 0, c = 0, d = 0;
		while (order.length < rows * columns) {
			visited[r * columns + c] = true;
			order.push(r * columns + c);
			if (order.length >= rows * columns) break;
			for (let turn = 0; turn < 4; turn++) {
				const nr = r + steps[d][0], nc = c + steps[d][1];
				if (nr >= 0 && nr < rows && nc >= 0 && nc < columns && !visited[nr * columns + nc]) { r = nr; c = nc; break; }
				d = (d + 1) % 4;
			}
		}
		return order;
	}

	override buildRuntimeItem(index: number, origin: CoordsXYZ, shot: number = index): Firework | undefined {
		const rows = Math.max(1, Math.floor(this.rows));
		const columns = Math.max(1, Math.floor(this.columns));
		if (index < 0 || index >= rows * columns) return undefined;

		// Grid is centred on the launch site, filled row by row
		const u = index % columns - (columns - 1) / 2;
		const v = Math.floor(index / columns) - (rows - 1) / 2;
		const maxRadius = Math.sqrt(Math.pow((columns - 1) / 2, 2) + Math.pow((rows - 1) / 2, 2));

		// Trajectory leans away from the centre, the outermost shots sitting on the edge of the cone
		const radius = Math.sqrt(u * u + v * v);
		const deflection = maxRadius > 0 ? DegreeToRad(this.spreadAngle / 2 * radius / maxRadius) : 0;
		const heading = Math.atan2(u, v);
		const direction = this.orient(Math.sin(deflection) * Math.sin(heading), Math.sin(deflection) * Math.cos(heading), Math.cos(deflection));
		const tilt = Math.acos(Math.max(-1, Math.min(1, direction.z))) * 180 / Math.PI;
		const azimuth = Math.atan2(direction.x, direction.y) * 180 / Math.PI;

		const offset = this.orient(u * this.spacing, v * this.spacing, 0);
		const position = this.launchSite ?? origin;
		const shotColours = this.coloursForShot(shot);

		if (this.projectile !== BatteryProjectile.Comet) {
			const rocketColours = new LoadColours([], "", false, "solid", {
				head: shotColours.headColour,
				trail1: shotColours.trail1Colour,
				trail2: shotColours.trail2Colour
			});
			const payload = this.hasCrackle ? this.makeCrackle(shotColours.headColour.colour) : undefined;
			const rocket = this.projectile === BatteryProjectile.Screamer
				? new ScreamerEffect(rocketColours, this.screamerThrustBuildTime, this.screamerBurnTime, this.screamerCoastTime, this.trailDensity, this.trailWidth, this.trailLength, azimuth, tilt, this.randomness)
				: new RocketEffect(rocketColours, this.thrustBuildTime, this.burnTime, this.coastTime, payload, this.trailDensity, this.trailWidth, this.trailLength, azimuth, tilt, this.randomness);
			return typeof position === "string" ? new GroundEffect([rocket], "", position, undefined, offset) : new GroundEffect([rocket], "", "", position, offset);
		}

		const load = new Load(this.hasCrackle ? [this.makeCrackle(shotColours.headColour.colour)] : []);
		const shell = Shell.fromGround("", new ShellLoad("", ShellLoad.explodeAtEnd, undefined, load), [], ShotHeadType.Big, true, this.trailDensity, this.trailWidth, position, shotColours, this.timeTillStall, this.extraLongevity + this.timeTillStall * 1.5, azimuth, tilt, this.randomness, 0, 0, false, this.trailLength);
		shell.positionOffset = offset;
		shell.isComet = true;
		return shell;
	}

	private makeCrackle(colour: Colour): CrackleEffect {
		return new CrackleEffect(40, 2.5, 1, 1, colour, 20);
	}

	/** Applies the battery's base tilt (about the X axis) and then its azimuth (about the Z axis) to a local vector. */
	private orient(x: number, y: number, z: number): CoordsXYZ {
		const tilt = DegreeToRad(this.tilt);
		const azimuth = DegreeToRad(this.azimuth);
		const tiltedY = y * Math.cos(tilt) + z * Math.sin(tilt);
		const tiltedZ = -y * Math.sin(tilt) + z * Math.cos(tilt);
		return {
			x: x * Math.cos(azimuth) + tiltedY * Math.sin(azimuth),
			y: -x * Math.sin(azimuth) + tiltedY * Math.cos(azimuth),
			z: tiltedZ
		};
	}

	private coloursForShot(i: number): ShellColours {
		const list = this.colours.getColourList();
		const fromList = (): Colour => list[Math.min(Math.round(list.length / this.shotCount * i), list.length - 1)];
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
		const spriteName = "effectBattery";
		switch (this.colours.pattern) {
			case "2-col-alternating":
				return sprite(GetColouredEffectSprite(spriteName, this.colours.getColour("trail1A")));
			case "colour-sequence-trail":
			case "colour-sequence-head":
			case "colour-sequence":
				return sprite(GetColouredEffectSprite(spriteName, this.colours.getColourList()[0]));
			case "solid":
			default:
				return sprite(GetColouredEffectSprite(spriteName, this.colours.getColour("trail1")));
		}
	}
}
