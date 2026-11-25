import { store } from "openrct2-flexui";
import { ScreamerEffect } from "../../fireworks/structures/effects/EmitterEffects/rocketEffect";
import { applyLoadColoursEditor, createEffectSizePresetRow, createLoadColoursEditor, createNamedColourPickerRows, createNumberRow, ExplanationParagraph, openEffectWindow } from "./effectWindowTemplate";
import { Effect } from "../../fireworks/structures/Effect";

const explanation: ExplanationParagraph[] = [
	{ text: "A small rocket that whistles as it shoots up,\nfaster than a rocket, and burns out without a burst.", height: 28 },
	{ term: "Thrust Build Time", description: "Ticks for thrust to build from 0 to 8g", height: 14 },
	{ term: "Burn Time", description: "Length of the burn phase.", height: 14 },
	{ term: "Coast Time", description: "Ticks of unpowered climb, slowing under\ngravity, before the screamer burns out", height: 28 },
	{ term: "Trail Density", description: "Controls the density of the trail", height: 14 },
	{ term: "Trail Width", description: "Controls the width of the trail", height: 14 },
	{ term: "Trail Length", description: "Lifetime of trail particles (5-40 ticks)", height: 14 },
	{ term: "Tilt", description: "The angle in the vertical plane the screamer\nis fired towards. 0 = up, 90 = horizontal", height: 28 },
	{ term: "Azimuth", description: "The angle in the horizontal plane the\nscreamer is fired towards.", height: 28 },
	{ term: "Randomness", description: "Steers the thrust off-course", height: 14 },
	{ term: "Head", description: "Colour of the screamer's head", height: 14 },
	{ term: "Trail 1-2", description: "Colours of the screamer's trail", height: 14 },
];

export function openScreamerEffectWindow(effect: ScreamerEffect | undefined, onSave: (effect: Effect) => void, isEditing: boolean = effect !== undefined, onClose?: () => void): void
{
	const thrustBuildTime = store(effect?.thrustBuildTime ?? 2);
	const burnTime = store(effect?.burnTime ?? 30);
	const coastTime = store(effect?.coastTime ?? 15);
	const trailDensity = store(effect?.trailDensity ?? 0.6);
	const trailWidth = store(effect?.trailWidth ?? 1);
	const trailLength = store(effect?.trailLength ?? 15);
	const tilt = store(effect?.tilt ?? 0);
	const azimuth = store(effect?.azimuth ?? 0);
	const randomness = store(effect?.randomness ?? 20);
	const sizePresets = [
		{ label: "S", thrustBuildTime: 2, burnTime: 18, coastTime: 8, trailDensity: 0.4, trailWidth: 1, trailLength: 10 },
		{ label: "M", thrustBuildTime: 2, burnTime: 30, coastTime: 15, trailDensity: 0.6, trailWidth: 1, trailLength: 15 },
		{ label: "L", thrustBuildTime: 3, burnTime: 38, coastTime: 20, trailDensity: 0.75, trailWidth: 1.5, trailLength: 20 },
		{ label: "XL", thrustBuildTime: 3, burnTime: 45, coastTime: 25, trailDensity: 0.9, trailWidth: 2, trailLength: 25 }
	];
	const colours = createLoadColoursEditor(effect?.colours, ["head", "trail1", "trail2"]);
	const colourRows = createNamedColourPickerRows("solid", colours, [
		{ key: "head", label: "Head", visibleOn: ["solid"] },
		{ key: "trail1", label: "Trail 1", visibleOn: ["solid"] },
		{ key: "trail2", label: "Trail 2", visibleOn: ["solid"] }
	]);

	openEffectWindow({
		title: "Screamer Effect",
		width: 340,
		height: 360,
		saveText: isEditing ? "Update Effect" : "Add Effect",
		explanation,
		onClose,
		content: [
			createEffectSizePresetRow(sizePresets, preset => {
				thrustBuildTime.set(preset.thrustBuildTime);
				burnTime.set(preset.burnTime);
				coastTime.set(preset.coastTime);
				trailDensity.set(preset.trailDensity);
				trailWidth.set(preset.trailWidth);
				trailLength.set(preset.trailLength);
			}),
			createNumberRow("Thrust Build Time", thrustBuildTime, 1, ScreamerEffect.MAX_THRUST_BUILD_TIME),
			createNumberRow("Burn Time", burnTime, ScreamerEffect.MIN_BURN_TIME, ScreamerEffect.MAX_BURN_TIME),
			createNumberRow("Coast Time", coastTime, 0, ScreamerEffect.MAX_COAST_TIME),
			createNumberRow("Trail Density", trailDensity, 0, 1, 0.05),
			createNumberRow("Trail Width", trailWidth, 0, 10, 0.5),
			createNumberRow("Trail Length", trailLength, 5, 40, 1),
			createNumberRow("Tilt (0=up, 90=horiz)", tilt, 0, 180, 2),
			createNumberRow("Azimuth (0=Y, 90=X)", azimuth, -360, 360, 5),
			createNumberRow("Randomness", randomness, 0, 100),
			...colourRows
		],
		onSave: () => {
			applyLoadColoursEditor(colours, false);
			onSave(new ScreamerEffect(colours.colours, thrustBuildTime.get(), burnTime.get(), coastTime.get(), trailDensity.get(), trailWidth.get(), trailLength.get(), azimuth.get(), tilt.get(), randomness.get()));
		}
	});
}
