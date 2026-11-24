import { button, checkbox, compute, dropdown, flexible, label, LayoutDirection, store } from "openrct2-flexui";
import { customImageFor, ImageStringNames } from "../../img/images";
import { BatteryEffect, BatteryFireOrder, BatteryProjectile } from "../../fireworks/structures/effects/sequenceEffects/batteryEffect";
import { openEffectWindow, applyLoadColoursEditor, createLoadColoursEditor, createNamedColourPickerRows, createNumberRow, createPatternDropdownRow, createSequenceDropdownRowWithReverse, ExplanationParagraph, normalizePatternSelection } from "./effectWindowTemplate";
import { Effect } from "../../fireworks/structures/Effect";
import { ScreamerEffect } from "../../fireworks/structures/effects/EmitterEffects/rocketEffect";

const explanation: ExplanationParagraph[] = [
	{ text: "A grid of comets, rockets or screamers launched\none by one from around a launch point.", height: 28 },
	{ term: "Rows / Columns", description: "Size of the grid of launch tubes", height: 14 },
	{ term: "Spacing", description: "Distance between neighbouring tubes", height: 14 },
	{ term: "Interval", description: "Ticks between each shot", height: 14 },
	{ term: "Fire Order", description: "Order the tubes fire in.",height: 14 },
	{ term: "Spreading Angle", description: "Total cone of trajectories without randomness.\nThe outermost tubes lean out to the cone's edge", height: 28 },
	{ term: "Base Tilt", description: "Tilts the whole battery. 0 = up", height: 14 },
	{ term: "Base Azimuth", description: "Rotates the whole battery on the ground", height: 14 },
	{ term: "Projectile", description: "Fire comets, rockets or screamers", height: 14 },
	{ term: "Randomness", description: "Comets 0-20, others 0-100: random\ndeviation of each launch, like in the shell tab", height: 28 },
	{ term: "Crackle", description: "Each comet or rocket ends with a crackle", height: 14 },
	{ term: "Time Till Stall", description: "Comets: ticks before reaching max height", height: 14 },
	{ term: "Extra Longevity", description: "Comets: additional persistence in ticks", height: 14 },
	{ term: "Thrust Build Time", description: "Rockets, screamers: ticks to build thrust", height: 14 },
	{ term: "Burn Time", description: "Rockets, screamers: ticks of thrust", height: 14 },
	{ term: "Coast Time", description: "Rockets, screamers: ticks of unpowered climb", height: 14 },
	{ term: "Trail Density", description: "Controls the density of the trails", height: 14 },
	{ term: "Trail Width", description: "Controls the width of the trails", height: 14 },
	{ term: "Trail Length", description: "Lifetime of trail particles (5-40 ticks)", height: 14 },
	{ term: "Colour pattern", description: "Determines the sequence and arrangement\nof colours", height: 28 },
	{ term: "   solid", description: "Everything is one colour", height: 14 },
	{ term: "   2-col-alternating", description: "Launches alternate in colour", height: 14 },
	{ term: "   colour-sequence-trail", description: "A colour sequence is used for the trails.\nHead colour set seperate", height: 28 },
	{ term: "   colour-sequence-head", description: "A colour sequence is used for the heads\nTrail colour set seperate", height: 28 },
	{ term: "   colour-sequence", description: "A colour sequence is used for the full \nprojectiles", height: 28 },
	{ term: "Head", description: "Colour of the projectiles' heads", height: 14 },
	{ term: "Trail 1-2", description: "Colours of the projectiles' trails", height: 14 },
];

const fireOrderOptions: string[] = Object.keys(BatteryFireOrder).map(k => (BatteryFireOrder as any)[k] as string);
/** The fire order picture buttons, in two rows: the straight orders and random, then the spirals. */
const fireOrderButtonRows: [BatteryFireOrder, ImageStringNames][][] = [
	[
		[BatteryFireOrder.RowByRow, "batteryRowByRow"],
		[BatteryFireOrder.RowByRowAlternating, "batteryRowByRowAlternating"],
		[BatteryFireOrder.ColumnByColumn, "batteryColumnByColumn"],
		[BatteryFireOrder.ColumnByColumnAlternating, "batteryColumnByColumnAlternating"],
		[BatteryFireOrder.Random, "batteryRandom"]
	],
	[
		[BatteryFireOrder.SpiralInLeft, "batterySpiralInLeft"],
		[BatteryFireOrder.SpiralInRight, "batterySpiralInRight"],
		[BatteryFireOrder.SpiralOutLeft, "batterySpiralOutLeft"],
		[BatteryFireOrder.SpiralOutRight, "batterySpiralOutRight"]
	]
];
const projectileOptions = ["Comets", "Rockets", "Screamers"];
const projectiles = [BatteryProjectile.Comet, BatteryProjectile.Rocket, BatteryProjectile.Screamer];

export function openBatteryEffectWindow(effect: BatteryEffect | undefined, onSave: (effect: Effect) => void, isEditing: boolean = effect !== undefined, onClose?: () => void): void
{
	const rows = store(effect?.rows ?? 4);
	const columns = store(effect?.columns ?? 4);
	const spacing = store(effect?.spacing ?? 4);
	const interval = store(effect?.interval ?? 5);
	const spreadAngle = store(effect?.spreadAngle ?? 20);
	const tilt = store(effect?.tilt ?? 0);
	const azimuth = store(effect?.azimuth ?? 0);
	const randomness = store(effect?.randomness ?? 0);
	const crackle = store(effect?.crackle ?? false);
	const trailDensity = store(effect?.trailDensity ?? 0.5);
	const trailWidth = store(effect?.trailWidth ?? 3);
	const trailLength = store(effect?.trailLength ?? 40);
	const timeTillStall = store(effect?.timeTillStall ?? 50);
	const extraLongevity = store(effect?.extraLongevity ?? 0);
	const thrustBuildTime = store(effect?.thrustBuildTime ?? 10);
	const burnTime = store(effect?.burnTime ?? 60);
	const coastTime = store(effect?.coastTime ?? 40);
	const screamerThrustBuildTime = store(effect?.screamerThrustBuildTime ?? 3);
	const screamerBurnTime = store(effect?.screamerBurnTime ?? 20);
	const screamerCoastTime = store(effect?.screamerCoastTime ?? 10);
	const fireOrderIndex = store(Math.max(0, fireOrderOptions.indexOf(effect?.fireOrder ?? BatteryFireOrder.RowByRow)));
	const projectile = effect?.projectile ?? BatteryProjectile.Comet;
	const projectileIndex = store(projectiles.indexOf(projectile));

	const colours = createLoadColoursEditor(effect?.colours, ["head", "trail1", "trail2", "headA", "trail1A", "trail2A", "headB", "trail1B", "trail2B"]);
	const patternOptions = ["solid", "2-col-alternating", "colour-sequence-trail", "colour-sequence-head", "colour-sequence"];
	const pattern = normalizePatternSelection(colours.pattern, patternOptions);
	const usesSequence = pattern === "colour-sequence-trail" || pattern === "colour-sequence-head" || pattern === "colour-sequence";
	const colourRows = createNamedColourPickerRows(pattern, colours, [
		{ key: "head", label: "Head", visibleOn: ["solid", "colour-sequence-trail"] },
		{ key: "trail1", label: "Trail 1", visibleOn: ["solid", "colour-sequence-head"] },
		{ key: "trail2", label: "Trail 2", visibleOn: ["solid", "colour-sequence-head"] },
		{ key: "headA", label: "Head A", visibleOn: ["2-col-alternating"] },
		{ key: "trail1A", label: "Trail 1A", visibleOn: ["2-col-alternating"] },
		{ key: "trail2A", label: "Trail 2A", visibleOn: ["2-col-alternating"] },
		{ key: "headB", label: "Head B", visibleOn: ["2-col-alternating"] },
		{ key: "trail1B", label: "Trail 1B", visibleOn: ["2-col-alternating"] },
		{ key: "trail2B", label: "Trail 2B", visibleOn: ["2-col-alternating"] }
	]);
	let handle: { close: () => void } | undefined;
	let isReopening = false;

	const build = (): BatteryEffect => new BatteryEffect(
		colours.colours, rows.get(), columns.get(), spacing.get(), interval.get(),
		projectiles[projectileIndex.get()],
		spreadAngle.get(), randomness.get(), tilt.get(), azimuth.get(), crackle.get(),
		trailDensity.get(), trailWidth.get(), trailLength.get(),
		timeTillStall.get(), extraLongevity.get(), thrustBuildTime.get(), burnTime.get(), coastTime.get(),
		fireOrderOptions[fireOrderIndex.get()] as BatteryFireOrder,
		screamerThrustBuildTime.get(), screamerBurnTime.get(), screamerCoastTime.get()
	);

	// Ranges differ per projectile, so the window is rebuilt with the new ranges and flight rows
	const reopen = (): void => {
		applyLoadColoursEditor(colours);
		const snapshot = build();
		snapshot.randomness = Math.min(snapshot.randomness, snapshot.projectile === BatteryProjectile.Comet ? 20 : 100);
		isReopening = true;
		handle?.close();
		openBatteryEffectWindow(snapshot, onSave, isEditing, onClose);
	};

	const flightRows = projectile === BatteryProjectile.Rocket
		? [
			createNumberRow("Thrust Build Time", thrustBuildTime, 1, 20),
			createNumberRow("Burn Time", burnTime, 40, 80),
			createNumberRow("Coast Time", coastTime, 0, 80),
			createNumberRow("Randomness", randomness, 0, 100)
		]
		: projectile === BatteryProjectile.Screamer
		? [
			createNumberRow("Thrust Build Time", screamerThrustBuildTime, 1, ScreamerEffect.MAX_THRUST_BUILD_TIME),
			createNumberRow("Burn Time", screamerBurnTime, ScreamerEffect.MIN_BURN_TIME, ScreamerEffect.MAX_BURN_TIME),
			createNumberRow("Coast Time", screamerCoastTime, 0, ScreamerEffect.MAX_COAST_TIME),
			createNumberRow("Randomness", randomness, 0, 100)
		]
		: [
			createNumberRow("Time Till Stall", timeTillStall, 0, 70),
			createNumberRow("Extra Longevity", extraLongevity, 0, 50),
			createNumberRow("Randomness", randomness, 0, 20)
		];

	handle = openEffectWindow({
		title: "Battery Effect",
		width: 340,
		height: 620,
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
			createNumberRow("Rows", rows, 1, 100),
			createNumberRow("Columns", columns, 1, 100),
			createNumberRow("Spacing", spacing, 0, 32, 1),
			createNumberRow("Interval", interval, 1, 20),
			label({ text: "Fire Order", height: 14 }),
			...fireOrderButtonRows.map(row => flexible({
				direction: LayoutDirection.Horizontal,
				height: 50,
				content: row.map(([order, image]) => {
					const index = fireOrderOptions.indexOf(order);
					return button({
						image: customImageFor(image),
						border: true, width: 50, height: 50, tooltip: order,
						isPressed: compute(fireOrderIndex, selected => selected === index),
						onClick: () => fireOrderIndex.set(index)
					});
				})
			})),
			createNumberRow("Spreading Angle", spreadAngle, 0, 20, 1),
			createNumberRow("Base Tilt", tilt, 0, 90, 1),
			createNumberRow("Base Azimuth", azimuth, -360, 360, 5),
			flexible({
				direction: LayoutDirection.Horizontal,
				height: 14,
				content: [
					label({ text: "Projectile", width: 140, height: 14 }),
					dropdown({
						items: projectileOptions,
						selectedIndex: projectileIndex,
						onChange: index => {
							projectileIndex.set(index);
							reopen();
						},
						width: 160,
						height: 14
					})
				]
			}),
			...flightRows,
			// A screamer burns out without a crackle
			...(projectile !== BatteryProjectile.Screamer ? [checkbox({ text: "Crackle", isChecked: crackle, onChange: value => crackle.set(value), height: 14 })] : []),
			createNumberRow("Trail Density", trailDensity, 0, 1, 0.05),
			createNumberRow("Trail Width", trailWidth, 0, 10, 0.5),
			createNumberRow("Trail Length", trailLength, 5, 40, 1),
			createPatternDropdownRow(colours.pattern, patternOptions, reopen),
			...(usesSequence ? [createSequenceDropdownRowWithReverse(colours.sequenceName, colours.reverseSequence)] : []),
			...colourRows
		],
		onSave: () => {
			applyLoadColoursEditor(colours, usesSequence);
			onSave(build());
		}
	});
}
