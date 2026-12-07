import { checkbox, store } from "openrct2-flexui";
import { FlyingFishEffect } from "../../fireworks/structures/effects/burstEffects/flyingFishEffect";
import { openEffectWindow, applyLoadColoursEditor, createEffectSizePresetRow, createLoadColoursEditor, createNamedColourPickerRows, createNumberRow, createPatternDropdownRow, createSequenceDropdownRowWithReverse, EffectSizeLimit, ExplanationParagraph, getEffectSizeLimitPreset, getVisibleEffectSizePresets, normalizePatternSelection } from "./effectWindowTemplate";
import { Effect } from "../../fireworks/structures/Effect";

const explanation: ExplanationParagraph[] = [
	{ text: "A burst of headless comets that starts of much like a palm,\nuntil the heads suddenly light up, and the comets proppel themselves\nin random directions, like a school of fish darting off.", height: 42 },
	{ term: "Density", description: "Affects number of particles", height: 14 },
	{ term: "Size", description: "Physical size of effect, affects duration\nof the effect", height: 28 },
	{ term: "Extra Longevity", description: "Additional persistence in ticks", height: 14 },
	{ term: "Azimuth", description: "Orientation of the effect in the horizontal plane", height: 14 },
	{ term: "Tilt", description: "Orientation of the effect in the vertical plane", height: 14 },
	{ term: "Random Angle", description: "Ignores azimuth and tilt, using a random\norientation each time the effect fires", height: 28 },
	{ term: "Colour pattern", description: "Determines the sequence and arrangement\nof colours", height: 28 },
	{ term: "   one-colour", description: "One colour for the fish", height: 14 },
	{ term: "   two-colours", description: "Two colours for the fish", height: 14 },
	{ term: "   three-colours", description: "Three colours for the fish", height: 14 },
	{ term: "   colour-sequence", description: "Spreads a colour sequence over the fish,\nin sequence order", height: 28 },
	{ term: "Trail Colour", description: "Colour of the trails the fish leave behind", height: 14 },
];

export function openFlyingFishEffectWindow(effect: FlyingFishEffect | undefined, onSave: (effect: Effect) => void, isEditing: boolean = effect !== undefined, onClose?: () => void, sizeLimit: EffectSizeLimit = EffectSizeLimit.None): void
{
	const size = store(Math.min(100, Math.max(1, effect?.size ?? 30)));
	const physicalSize = store(Math.min(6, Math.max(0.5, effect?.physicalSize ?? 3.8)));
	const extraLongevity = store(Math.min(100, Math.max(0, effect?.extraLongevity ?? 10)));
	const azimuth = store(effect?.azimuth ?? 0);
	const tilt = store(effect?.tilt ?? 0);
	const randomAngle = store(effect?.randomAngle ?? false);
	const colours = createLoadColoursEditor(effect?.colours, ["colour1", "colour2", "colour3", "trailColour"]);
	const patternOptions = ["one-colour", "two-colours", "three-colours", "colour-sequence"];
	const sizePresets = [
		{ label: "S", size: 20, physicalSize: 3, extraLongevity: 0 },
		{ label: "M", size: 30, physicalSize: 3.8, extraLongevity: 10 },
		{ label: "L", size: 40, physicalSize: 4.4, extraLongevity: 20 },
		{ label: "XL", size: 50, physicalSize: 5.2, extraLongevity: 30 }
	];
	const limitPreset = getEffectSizeLimitPreset(sizePresets, sizeLimit);
	if (limitPreset) {
		size.set(Math.min(size.get(), limitPreset.size));
		physicalSize.set(Math.max(3, Math.min(physicalSize.get(), limitPreset.physicalSize)));
		extraLongevity.set(Math.min(extraLongevity.get(), limitPreset.extraLongevity));
	}
	const pattern = normalizePatternSelection(colours.pattern, patternOptions);
	const usesSequence = pattern === "colour-sequence";
	const colourRows = createNamedColourPickerRows(pattern, colours, [
		{ key: "colour1", label: "Colour 1", visibleOn: ["one-colour", "two-colours", "three-colours"] },
		{ key: "colour2", label: "Colour 2", visibleOn: ["two-colours", "three-colours"] },
		{ key: "colour3", label: "Colour 3", visibleOn: ["three-colours"] },
		{ key: "trailColour", label: "Trail Colour", visibleOn: ["one-colour", "two-colours", "three-colours", "colour-sequence"] }
	]);
	let handle: { close: () => void } | undefined;
	let isReopening = false;

	const reopenForPatternChange = (): void => {
		applyLoadColoursEditor(colours);
		isReopening = true;
		handle?.close();
		openFlyingFishEffectWindow(new FlyingFishEffect(size.get(), physicalSize.get(), extraLongevity.get(), colours.colours, azimuth.get(), tilt.get(), randomAngle.get()), onSave, isEditing, onClose, sizeLimit);
	};

	handle = openEffectWindow({
		title: "Flying Fish Effect",
		width: 320,
		height: 550,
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
			createNumberRow("Density", size, 20, limitPreset?.size ?? 60),
			createNumberRow("Size", physicalSize, 3, limitPreset?.physicalSize ?? 6, 0.1),
			createNumberRow("Extra Longevity", extraLongevity, 0, limitPreset?.extraLongevity ?? 100),
			createEffectSizePresetRow(getVisibleEffectSizePresets(sizePresets, sizeLimit), preset => {
				size.set(Math.min(preset.size, limitPreset?.size ?? preset.size));
				physicalSize.set(Math.min(preset.physicalSize, limitPreset?.physicalSize ?? preset.physicalSize));
				extraLongevity.set(Math.min(preset.extraLongevity, limitPreset?.extraLongevity ?? preset.extraLongevity));
			}),
			createNumberRow("Azimuth", azimuth, 0, 360),
			createNumberRow("Tilt", tilt, 0, 360),
			checkbox({ text: "Random Angle", isChecked: randomAngle, onChange: value => randomAngle.set(value) }),
			createPatternDropdownRow(colours.pattern, patternOptions, reopenForPatternChange),
			...(usesSequence ? [createSequenceDropdownRowWithReverse(colours.sequenceName, colours.reverseSequence)] : []),
			...colourRows
		],
		onSave: () => {
			applyLoadColoursEditor(colours, usesSequence);
			onSave(new FlyingFishEffect(size.get(), physicalSize.get(), extraLongevity.get(), colours.colours, azimuth.get(), tilt.get(), randomAngle.get()));
		}
	});
}
