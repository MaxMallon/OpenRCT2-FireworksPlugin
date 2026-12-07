import { Colour } from "openrct2-flexui";
import { PersistentDataObject } from "./PersistentDataObject";
import { readName } from "../naming";

export class ColourOverridable
{
	constructor(
		public colour: Colour = Colour.Invisible,
		public overridable: boolean = false,
		public index: number = 1
	) {}

	static fromParkData(value: ColourOverridable | Colour | undefined): ColourOverridable
	{
		if (typeof value === "object" && value !== null && "colour" in value)
		{
			return new ColourOverridable(
				(value as ColourOverridable).colour,
				(value as ColourOverridable).overridable === true,
				Math.max(1, Math.min(10, Math.floor((value as ColourOverridable).index ?? 1)))
			);
		}

		return new ColourOverridable(value ?? Colour.Invisible);
	}
}

/** A manual sequence-override palette slot: adds an "enabled" toggle and a fixed, non-editable index. */
export class ColourOverrideSlot
{
	constructor(
		public colour: Colour = Colour.Invisible,
		public overridable: boolean = false,
		public enabled: boolean = false,
		public index: number = 1
	) {}

	// `index` selects which ancestor palette slot to pull from when overridable; defaultIndex only seeds brand-new slots.
	static fromParkData(value: ColourOverrideSlot | ColourOverridable | Colour | undefined, defaultIndex: number = 1): ColourOverrideSlot
	{
		const clampedDefault = Math.max(1, Math.min(10, Math.floor(defaultIndex)));
		if (typeof value === "object" && value !== null && "colour" in value)
		{
			const source = value as ColourOverrideSlot;
			const sourceIndex = typeof source.index === "number" && isFinite(source.index) ? source.index : clampedDefault;
			return new ColourOverrideSlot(
				source.colour,
				source.overridable === true,
				source.enabled === true,
				Math.max(1, Math.min(10, Math.floor(sourceIndex)))
			);
		}

		return new ColourOverrideSlot(value ?? Colour.Invisible, false, false, clampedDefault);
	}
}

export class LoadColours extends PersistentDataObject
{
	readonly className: string = "LoadColours";
	public colourList: ColourOverridable[];
	public namedColours: { [key: string]: ColourOverridable };

	constructor(
		colourList: (Colour | ColourOverridable)[] = [],
		public sequenceName: string = "",
		public reverseSequence: boolean = false,
		public pattern: string = "",
		namedColours: { [key: string]: Colour | ColourOverridable } = {}
	) {
		super();
		this.colourList = colourList.map(value => ColourOverridable.fromParkData(value));
		this.namedColours = Object.keys(namedColours).reduce((result: { [key: string]: ColourOverridable }, key) => {
			result[key] = ColourOverridable.fromParkData(namedColours[key]);
			return result;
		}, {});
	}

	private readNamedColour(name: string, index: number = 0): Colour
	{
		if (this.namedColours[name] !== undefined)
		{
			return this.namedColours[name].colour;
		}

		if (index < this.colourList.length && this.colourList[index] !== undefined)
		{
			return this.colourList[index].colour;
		}

		// console.log(`LoadColours: missing colour key '${name}', using Colour.Invisible.`);
		return Colour.Invisible;
	}

	private writeColour(value: ColourOverridable, index: number = 0): void
	{
		if (index >= this.colourList.length)
		{
			this.colourList.length = index + 1;
		}

		this.colourList[index] = value;
	}

	private writeNamedColour(name: string, value: ColourOverridable, index: number = 0): void
	{
		this.namedColours[name] = value;
		this.writeColour(value, index);
	}

	getColour(name: string): Colour
	{
		return this.readNamedColour(name);
	}

	getColourList(): Colour[]
	{
		return this.colourList.map(value => value.colour);
	}

	/** Picks a random pair from the colour list. Pairs are (0,1), (2,3), ...; a final unpaired colour forms a pair with itself. */
	getRandomColourPair(): { first: Colour; second: Colour } | undefined
	{
		const list = this.getColourList();
		if (list.length === 0)
		{
			return undefined;
		}

		const pair = Math.min(Math.floor(Math.random() * Math.ceil(list.length / 2)), Math.ceil(list.length / 2) - 1);
		const first = list[pair * 2];
		const second = pair * 2 + 1 < list.length ? list[pair * 2 + 1] : first;
		return { first, second };
	}

	setColour(name: string, value: Colour | ColourOverridable): void
	{
		this.writeNamedColour(name, ColourOverridable.fromParkData(value));
	}

	setColourList(values: (Colour | ColourOverridable)[]): void
	{
		const previous = this.colourList;
		this.colourList = values.map((value, index) => {
			if (typeof value !== "number") return ColourOverridable.fromParkData(value);
			const prior = previous[index];
			return new ColourOverridable(value, prior?.overridable ?? false, prior?.index ?? 1);
		});
	}

	override toParkData(): any
	{
		return {
			...super.toParkData(),
			colourList: [...this.colourList],
			namedColours: { ...this.namedColours }
		};
	}

	static fromParkData(colours: any): LoadColours
	{
		return new LoadColours(
			(colours?.overridableColourList ?? colours?.colourList ?? []).map((value: ColourOverridable | Colour) => ColourOverridable.fromParkData(value)),
			readName(colours?.sequenceName),
			colours?.reverseSequence ?? false,
			colours?.pattern ?? "",
			Object.keys(colours?.overridableNamedColours ?? colours?.namedColours ?? {}).reduce((result: { [key: string]: ColourOverridable }, key) => {
				const source = colours.overridableNamedColours?.[key] ?? colours.namedColours?.[key];
				result[key] = ColourOverridable.fromParkData(source);
				return result;
			}, {})
		);
	}
}

export class ShellColours extends PersistentDataObject
{
	readonly className: string = "ShellColours";
	public headColour: ColourOverridable;
	public trail1Colour: ColourOverridable;
	public trail2Colour: ColourOverridable;

	constructor(
		headColour: Colour | ColourOverridable = Colour.BrightYellow,
		trail1Colour: Colour | ColourOverridable = Colour.DarkOrange,
		trail2Colour: Colour | ColourOverridable = Colour.DarkOrange,
	) {
		super();
		this.headColour = ColourOverridable.fromParkData(headColour);
		this.trail1Colour = ColourOverridable.fromParkData(trail1Colour);
		this.trail2Colour = ColourOverridable.fromParkData(trail2Colour);
	}

	override toParkData(): any
	{
		return {
			...super.toParkData(),
			headColour: this.headColour,
			trail1Colour: this.trail1Colour,
			trail2Colour: this.trail2Colour
		};
	}

	static fromParkData(colours: any): ShellColours
	{
		return new ShellColours(
			colours?.headColour ?? Colour.BrightYellow,
			colours?.trail1Colour ?? Colour.DarkOrange,
			colours?.trail2Colour ?? Colour.DarkOrange
		);
	}
}

export class ColourSequence extends PersistentDataObject
{
	readonly className: string = "ColourSequence";

	constructor(
		public name: string,
		public colours: Colour[]
	) {
		super();
	}

	override toParkData(): any
	{
		return {
			...super.toParkData(),
			colours: [...this.colours]
		};
	}

	static fromParkData(sequence: any): ColourSequence
	{
		return new ColourSequence(readName(sequence?.name), [...(sequence?.colours ?? [])]);
	}
}

export const maxColourSequenceLength = 10;

