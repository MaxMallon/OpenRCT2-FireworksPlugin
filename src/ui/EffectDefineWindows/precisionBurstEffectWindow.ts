import { checkbox, compute, dropdown, flexible, groupbox, label, LayoutDirection, listview, store } from "openrct2-flexui";
import { Colour } from "openrct2-flexui";
import { createPrecisionBurstItem, PrecisionBurstEffect, PrecisionBurstItem, PrecisionBurstItemType, precisionBurstItemSprite } from "../../fireworks/structures/effects/burstEffects/precisionBurstEffect";
import { Effect } from "../../fireworks/structures/Effect";
import { colouredButton } from "../ColouredButton";
import { createColourPickerRow, createNumberRow, ExplanationParagraph, openEffectWindow } from "./effectWindowTemplate";
import { openPrecisionBurstLoadSelectionWindow } from "./shellOfShellsSelectionWindow";
import { cloneLoad } from "../../fireworks/cloneHelpers";
import { getEditLoad, getLoadList } from "../../fireworks/persistent";
import { ColourOverridable } from "../../fireworks/structures/ColourStructures";

const explanation: ExplanationParagraph[] = [
	{ text: "Build a burst from individually aimed sprays, comets and loads.\n", height: 40 },
	{ term: "Add Item", description: "Adds a new item directly to the burst", height: 14 },
	{ term: "Colour", description: "Colour of the spray, comet or load's head", height: 14 },
    { term: "Azimuth", description: "Orientation of the effect in the horizontal plane", height: 14 },
	{ term: "Tilt", description: "Orientation of the effect in the vertical plane", height: 14 },
	{ term: "Lifetime", description: "Number of ticks the item lasts", height: 14 },
	{ term: "Speed", description: "How fast the item travels", height: 14 },
	
    { term: "Particle Count", description: "Number of particles in the spray", height: 14 },
    { term: "Diameter Angle", description: "Spread angle of the spray", height: 14 },
    { term: "Longitudinal Spread", description: "Forward spread of the spray", height: 14 },
	
    { term: "Big Head", description: "Whether the comet/load has a large head", height: 14 },
    { term: "Trail", description: "Whether the comet/load leaves a trail", height: 14 },
	{ term: "Trail Length", description: "Lifetime of comet/load trail particles (5-40 ticks)", height: 14 },
    { term: "Burst", description: "Whether the comet has a terminal burst", height: 14 },
    { term: "Crackle", description: "Whether the comet has a terminal crackle", height: 14 },
    { term: "Select Load", description: "Chooses the saved load that explodes at\nthe end of the item's flight. You cannot select\nthe load being edited, or one that leads back to it.", height: 42 },
];

const addItemLabels = ["Add Item", "Spray", "Comet", "Load"];
const addItemTypes: PrecisionBurstItemType[] = ["Spray", "Comet", "Load"];

/** A number for the item list, without the floating-point noise of repeated steps (such as 0.30000000000000004). */
export function formatListNumber(value: number): string {
	return `${Math.round(value * 1000) / 1000}`;
}

interface PrecisionBurstPreset {
	label: string;
	items: PrecisionBurstItem[];
}

type PrecisionBurstItemOverrides = Omit<Partial<PrecisionBurstItem>, "colour" | "trailColour" | "crackleColour"> & {
	colour?: Colour | ColourOverridable;
	trailColour?: Colour | ColourOverridable;
	crackleColour?: Colour | ColourOverridable;
};

type PrecisionBurstItemInput = Omit<PrecisionBurstItem, "colour" | "trailColour" | "crackleColour"> & {
	colour: Colour | ColourOverridable;
	trailColour: Colour | ColourOverridable;
	crackleColour: Colour | ColourOverridable;
};

function normalizeItemColours(item: PrecisionBurstItemInput): PrecisionBurstItem {
	return {
		...item,
		colour: ColourOverridable.fromParkData(item.colour),
		trailColour: ColourOverridable.fromParkData(item.trailColour),
		crackleColour: ColourOverridable.fromParkData(item.crackleColour)
	};
}

function comet(overrides: PrecisionBurstItemOverrides): PrecisionBurstItem {
	return normalizeItemColours({ ...createPrecisionBurstItem("Comet"), trail: false, burst: false, crackle: false, ...overrides });
}

function spray(overrides: PrecisionBurstItemOverrides): PrecisionBurstItem {
	return normalizeItemColours({ ...createPrecisionBurstItem("Spray"), ...overrides });
}

function direction(x: number, y: number, z: number = 0): { azimuth: number; tilt: number; distance: number } {
	const distance = Math.sqrt(x * x + y * y + z * z) || 1;
	return {
		azimuth: Math.atan2(x, y) * 180 / Math.PI,
		tilt: Math.acos(z / distance) * 180 / Math.PI,
		distance
	};
}

function ringItems(colour: Colour, count: number = 24, speed: number = 4): PrecisionBurstItem[] {
	return Array.from({ length: count }, (_, index) => {
		const angle = index * Math.PI * 2 / count;
		const aimed = direction(Math.sin(angle), Math.cos(angle));
		return comet({ colour, azimuth: aimed.azimuth, tilt: 90, speed });
	});
}

function heartItems(): PrecisionBurstItem[] {
	const items: PrecisionBurstItem[] = [];
	for (let index = 0; index < 28; index++) {
		const angle = index * Math.PI * 2 / 28;
		const x = 16 * Math.sin(angle) ** 3;
		const y = 13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
		const aimed = direction(x, y);
		items.push(comet({ colour: Colour.BrightPink, azimuth: aimed.azimuth, tilt: 90, speed: 0.5 + aimed.distance * 0.42 }));
	}
	return items;
}

function cubeItems(): PrecisionBurstItem[] {
	const items: PrecisionBurstItem[] = [];
	const edges: Array<[[number, number, number], [number, number, number]]> = [];
	for (let axis = 0; axis < 3; axis++) {
		for (const first of [-1, 1]) {
			for (const second of [-1, 1]) {
				const start = [0, 0, 0];
				const end = [0, 0, 0];
				const varyingAxis = (axis + 1) % 3;
				const fixedAxis = (axis + 2) % 3;
				start[axis] = -1;
				end[axis] = 1;
				start[varyingAxis] = first;
				end[varyingAxis] = first;
				start[fixedAxis] = second;
				end[fixedAxis] = second;
				edges.push([start as [number, number, number], end as [number, number, number]]);
			}
		}
	}
	for (const [start, end] of edges) {
		for (let step = 0; step <= 4; step++) {
			const fraction = step / 4;
			const point = start.map((value, index) => value + (end[index] - value) * fraction);
			const aimed = direction(point[0], point[1], point[2]);
			items.push(comet({ colour: Colour.LightBlue, azimuth: aimed.azimuth, tilt: aimed.tilt, speed: 3 + aimed.distance * 1 }));
		}
	}
	return items;
}

function axisItems(): PrecisionBurstItem[] {
	return [
		[-1, 0, 0, Colour.BrightRed], [1, 0, 0, Colour.BordeauxRed],
		[0, -1, 0, Colour.BrightGreen], [0, 1, 0, Colour.MossGreen],
		[0, 0, -1, Colour.LightBlue], [0, 0, 1, Colour.DarkBlue]
	].map(([x, y, z, colour]) => {
		const aimed = direction(x as number, y as number, z as number);
		return comet({ colour: colour as Colour, azimuth: aimed.azimuth, tilt: aimed.tilt, speed: 8, trail: true, trailColour: colour as Colour });
	});
}

const precisionBurstPresets: PrecisionBurstPreset[] = [
	{ label: "Heart", items: heartItems() },
	{ label: "Smiley", items: [
		...ringItems(Colour.BrightYellow),
		comet({ colour: Colour.LightBlue, azimuth: -45, tilt: 90, speed: 1.5 }),
		comet({ colour: Colour.LightBlue, azimuth: 45, tilt: 90, speed: 1.5 }),
		...[140, 156, 172, 188, 204, 220].map(azimuth => comet({ colour: Colour.BrightRed, azimuth, tilt: 90, speed: 2.5 }))
	] },
	{ label: "Cube", items: cubeItems() },
	{ label: "Axis", items: axisItems() },
	{ label: "Quasar", items: [
		spray({ colour: Colour.White, azimuth: 0, tilt: 0, particleCount: 100, diameterAngle: 40, longitudinalSpread: 0.06, speed: 7 }),
		spray({ colour: Colour.White, azimuth: 0, tilt: 180, particleCount: 100, diameterAngle: 40, longitudinalSpread: 0.06, speed: 7 }),
		spray({ colour: Colour.LightBlue, azimuth: 0, tilt: 0, particleCount: 120, diameterAngle: 20, longitudinalSpread: 0.04, speed: 9 }),
		spray({ colour: Colour.LightBlue, azimuth: 0, tilt: 180, particleCount: 120, diameterAngle: 20, longitudinalSpread: 0.04, speed: 9 }),
		...ringItems(Colour.OrangeLight, 24, 7)
	] }
];

export function openPrecisionBurstEffectWindow(effect: PrecisionBurstEffect | undefined, onSave: (effect: Effect) => void, isEditing: boolean = effect !== undefined, onClose?: () => void): void {
	const items = store<PrecisionBurstItem[]>((effect?.items ?? []).map(item => ({ ...item })));
	const selectedItemIndex = store<number | undefined>(items.get().length > 0 ? 0 : undefined);
	const addItemIndex = store(0);
	const selectedPreset = store(0);
	const isItemDeleteMode = store(false);
	const currentLoadName = (getEditLoad()?.name ?? "").trim();
	let handle: { close: () => void } | undefined;
	let isReopening = false;

	const openEditor = (): void => {
		const selectedIndex = selectedItemIndex.get();
		const selectedItem = typeof selectedIndex === "number" ? items.get()[selectedIndex] : undefined;
		const type = selectedItem?.type;
		const colour = store(selectedItem?.colour ?? new ColourOverridable(Colour.BrightYellow));
		const azimuth = store(selectedItem?.azimuth ?? 0);
		const tilt = store(selectedItem?.tilt ?? 0);
		const lifetime = store(selectedItem?.lifetime ?? 60);
		const speed = store(selectedItem?.speed ?? 8);
		const particleCount = store(selectedItem?.particleCount ?? 12);
		const diameterAngle = store(selectedItem?.diameterAngle ?? 15);
		const longitudinalSpread = store(selectedItem?.longitudinalSpread ?? 0.7);
		const bigHead = store(selectedItem?.bigHead ?? true);
		const trail = store(selectedItem?.trail ?? true);
		const trailLength = store(selectedItem?.trailLength ?? 40);
		const burst = store(selectedItem?.burst ?? false);
		const crackle = store(selectedItem?.crackle ?? false);
		const trailColour = store(selectedItem?.trailColour ?? new ColourOverridable(Colour.BrightYellow));
		const crackleColour = store(selectedItem?.crackleColour ?? new ColourOverridable(Colour.BrightYellow));
		const loadName = store(selectedItem?.loadName ?? "");
		const loadAzimuth = store(selectedItem?.loadAzimuth ?? 0);
		const loadTilt = store(selectedItem?.loadTilt ?? 0);
		const loadRandomAngle = store(selectedItem?.loadRandomAngle ?? false);

		const commitSelectedItem = (): void => {
			const index = selectedItemIndex.get();
			if (typeof index !== "number" || !items.get()[index]) {
				return;
			}
			const nextItems = [...items.get()];
			nextItems[index] = {
				...nextItems[index],
				colour: colour.get(),
				azimuth: azimuth.get(),
				tilt: tilt.get(),
				lifetime: lifetime.get(),
				speed: speed.get(),
				particleCount: particleCount.get(),
				diameterAngle: diameterAngle.get(),
				longitudinalSpread: longitudinalSpread.get(),
				bigHead: bigHead.get(),
				trail: trail.get(),
				trailLength: trailLength.get(),
				burst: burst.get(),
				crackle: crackle.get(),
				trailColour: trailColour.get(),
				crackleColour: crackleColour.get(),
				loadName: loadName.get(),
				loadAzimuth: loadAzimuth.get(),
				loadTilt: loadTilt.get(),
				loadRandomAngle: loadRandomAngle.get()
			};
			items.set(nextItems);
		};

		[
			colour, azimuth, tilt, lifetime, speed, trailLength, particleCount, diameterAngle,
			longitudinalSpread, bigHead, trail, burst, crackle, trailColour, crackleColour, loadName,
			loadAzimuth, loadTilt, loadRandomAngle
		].forEach(field => field.subscribe(commitSelectedItem));

		const reopen = (): void => {
			isReopening = true;
			handle?.close();
			openEditor();
		};

		const addItem = (index: number): void => {
			if (index === 0) {
				return;
			}
			commitSelectedItem();
			const itemType = addItemTypes[index - 1];
			if (!itemType) {
				return;
			}
			const nextItems = [...items.get(), createPrecisionBurstItem(itemType)];
			items.set(nextItems);
			selectedItemIndex.set(nextItems.length - 1);
			addItemIndex.set(0);
			reopen();
		};

		const applyPreset = (index: number): void => {
			if (index === 0) {
				return;
			}
			const preset = precisionBurstPresets[index - 1];
			if (!preset) {
				return;
			}
			items.set(preset.items.map(item => ({ ...item })));
			selectedItemIndex.set(undefined);
			selectedPreset.set(index);
			reopen();
		};

		const cloneSelectedItem = (): void => {
			const index = selectedItemIndex.get();
			if (typeof index !== "number" || !items.get()[index]) {
				return;
			}
			commitSelectedItem();
			const nextItems = [...items.get()];
			nextItems.splice(index + 1, 0, { ...nextItems[index] });
			items.set(nextItems);
			selectedItemIndex.set(index + 1);
			reopen();
		};

		const selectLoad = (): void => {
			openPrecisionBurstLoadSelectionWindow(getLoadList().map(cloneLoad), currentLoadName, load => {
				loadName.set(load.name);
			});
		};

		const commonControls = [
			createColourPickerRow("Colour", colour),
			createNumberRow("Azimuth", azimuth, -360, 360, 1),
			createNumberRow("Tilt", tilt, 0, 180, 1),
			createNumberRow("Lifetime", lifetime, 1, 1000, 1),
			createNumberRow("Speed", speed, 0, 20, 0.1)
		];
		const headAndTrailControls = [
			checkbox({ text: "Big Head", isChecked: bigHead, onChange: value => bigHead.set(value) }),
			checkbox({ text: "Trail", isChecked: trail, onChange: value => trail.set(value) }),
			createNumberRow("Trail Length", trailLength, 5, 40, 1),
			createColourPickerRow("Trail Colour", trailColour)
		];
		const loadSelectionControl = flexible({
			direction: LayoutDirection.Horizontal,
			height: 22,
			content: [
				colouredButton({
					text: "Select Load",
					width: 90,
					height: 22,
					colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
					onClick: selectLoad
				}),
				label({ text: compute(loadName, name => name || "No load selected"), width: "1w", height: 22 })
			]
		});
		const typeSpecificControls = type === "Spray"
			? [
				createNumberRow("Particle Count", particleCount, 1, 300, 1),
				createNumberRow("Diameter Angle", diameterAngle, 0, 180, 1),
				createNumberRow("Longitudinal Spread", longitudinalSpread, 0, 1, 0.02)
			]
			: type === "Load"
				? [
					...headAndTrailControls,
					createNumberRow("Load Tilt", loadTilt, 0, 360, 2),
					createNumberRow("Load Azimuth", loadAzimuth, -360, 360, 2),
					checkbox({ text: "Randomise Load Orientation", isChecked: loadRandomAngle, onChange: value => loadRandomAngle.set(value) }),
					loadSelectionControl
				]
				: [
					...headAndTrailControls,
					checkbox({ text: "Burst", isChecked: burst, onChange: value => burst.set(value) }),
					checkbox({ text: "Crackle", isChecked: crackle, onChange: value => crackle.set(value) }),
					createColourPickerRow("Crackle Colour", crackleColour)
				];

		handle = openEffectWindow({
			title: "Precision Burst Effect",
			width: 620,
			height: 540,
			saveText: isEditing ? "Update Effect" : "Add Effect",
			explanation,
			onClose: () => {
				if (isReopening) {
					isReopening = false;
					return;
				}
				onClose?.();
			},
			content: [
				groupbox({
					text: "Burst Items",
					height: 220,
					width: '1w',
					content: [
						flexible({
							direction: LayoutDirection.Horizontal,
							height: 18,
							content: [
								label({ text: "Add Item", width: 80, height: 18 }),
								dropdown({ items: addItemLabels, selectedIndex: addItemIndex, onChange: addItem, width: 180, height: 18 }),
								label({ text: "Preset", width: 80, height: 18 }),
								dropdown({ items: ["Select preset", ...precisionBurstPresets.map(preset => preset.label)], selectedIndex: selectedPreset, onChange: applyPreset, width: 150, height: 18 }),
							]
						}),
						listview({
							items: compute(items, isItemDeleteMode, (entries, deleteMode) => entries.map(item => {
								const values = [item.type, precisionBurstItemSprite(item), formatListNumber(item.azimuth), formatListNumber(item.tilt), formatListNumber(item.speed), `${item.lifetime}`];
								return deleteMode ? values.map(value => `{RED}${value}`) : values;
							})),
							columns: [
								{ header: "Type", width: "2w" },
								{ header: "Icon", width: "1w" },
								{ header: "Azimuth", width: "1w" },
								{ header: "Tilt", width: "1w" },
								{ header: "Speed", width: "1w" },
								{ header: "Lifetime", width: "1w" }
							],
							width: 520,
							height: 125,
							canSelect: true,
							selectedCell: compute(selectedItemIndex, index => index === undefined ? null : { row: index, column: 0 }),
							onClick: row => {
								if (!items.get()[row]) {
									return;
								}
								if (isItemDeleteMode.get()) {
									const nextItems = items.get().filter((_, itemIndex) => itemIndex !== row);
									items.set(nextItems);
									selectedItemIndex.set(nextItems.length === 0 ? undefined : Math.min(row, nextItems.length - 1));
									reopen();
									return;
								}
								commitSelectedItem();
								selectedItemIndex.set(row);
								reopen();
							}
						}),
						flexible({
							direction: LayoutDirection.Horizontal,
							height: 22,
							content: [
								colouredButton({
									text: compute(isItemDeleteMode, enabled => enabled ? "Delete Mode: {RED}ON" : "Delete Mode: OFF"),
									width: 115,
									height: 22,
									colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
									pressed: isItemDeleteMode,
									onClick: () => isItemDeleteMode.set(!isItemDeleteMode.get())
								}),
								colouredButton({
									text: "Clone",
									width: 65,
									height: 22,
									colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
									onClick: cloneSelectedItem
								})
							]
						})
					]
				}),
				groupbox({
					text: selectedItem ? `${type} Parameters` : "Select an item to edit",
					height: selectedItem ? (type === "Load" ? 209 : 154) : 40,
					width: '1w',
					content: selectedItem ? [
						flexible({
							direction: LayoutDirection.Horizontal,
							height: type === "Comet" ? 159 : type === "Load" ? 214 : 105,
							content: [
								flexible({
									direction: LayoutDirection.Vertical,
									width: "1w",
									content: [
											...commonControls
									]
								}),
								flexible({
									direction: LayoutDirection.Vertical,
									width: "1w",
									content: typeSpecificControls
								})
							]
						}),
					] : []
				})
			],
			onSave: () => {
				commitSelectedItem();
				onSave(new PrecisionBurstEffect(items.get()));
			}
		});
	};

	openEditor();
}