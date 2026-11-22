import { checkbox, store } from "openrct2-flexui";
import { SphereEffect } from "../../fireworks/structures/effects/burstEffects/sphereEffect";
import { applyLoadColoursEditor, createEffectSizePresetRow, createLoadColoursEditor, createNamedColourPickerRows, createNumberRow, createPatternDropdownRow, createSequenceDropdownRowWithReverse, EffectSizeLimit, ExplanationParagraph, getEffectSizeLimitPreset, getVisibleEffectSizePresets, normalizePatternSelection , openEffectWindow } from "./effectWindowTemplate";
import { Effect } from "../../fireworks/structures/Effect";

const explanation: ExplanationParagraph[] = [
	{ text: "A symmetrical sphere of particles.\n", height: 40 },
	{ term: "Density", description: "Affects number of particles", height: 14 },
	{ term: "Size", description: "Physical size of effect, affects duration\nof the effect", height: 28 },
	{ term: "Extra Longevity", description: "Additional persistence in ticks", height: 14 },
	{ term: "Azimuth", description: "Orientation of the effect in the horizontal plane", height: 14 },
	{ term: "Tilt", description: "Orientation of the effect in the vertical plane", height: 14 },
	{ term: "Random Angle", description: "Ignores azimuth and tilt, using a random\norientation each time the effect fires", height: 28 },
	{ term: "Colour pattern", description: "Determines the sequence and arrangement\nof colours", height: 28 },
	{ term: "   one-pair", description: "Sphere made of a single type of particle", height: 14 },
	{ term: "   2-halves", description: "Two halve spheres of different colours", height: 14 },
	{ term: "   2-mixed", description: "Two colours alternating evenly", height: 14 },
	{ term: "   3-mixed", description: "Three colours alternating evenly", height: 14 },
	{ term: "   random", description: "Using a colour sequence in random order", height: 14 },
	{ term: "   blinking-uniform-1zone", description: "A blinking sphere", height: 14 },
	{ term: "   blinking-uniform-2zones", description: "A blinking sphere of two halves", height: 14 },
	{ term: "   blinking-uniform-4zones", description: "A blinking sphere of four zones, like\norange slices", height: 28 },
	{ term: "   blinking-uniform-6zones", description: "A blinking sphere of six zones, like a die", height: 14 },
	{ term: "   colour-sequence-layered", description: "A sphere with colours arranged in layers\n according to the sequence", height: 28 },
];

export function openSphereEffectWindow(effect: SphereEffect | undefined, onSave: (effect: Effect) => void, isEditing: boolean = effect !== undefined, onClose?: () => void, sizeLimit: EffectSizeLimit = EffectSizeLimit.None): void
{
	const size = store(effect?.size ?? 40);
	const physicalSize = store(effect?.physicalSize ?? 2.5);
	const extraLongevity = store(effect?.extraLongevity ?? 20);
	const azimuth = store(effect?.azimuth ?? 0);
	const tilt = store(effect?.tilt ?? 0);
	const randomAngle = store(effect?.randomAngle ?? false);
	const colours = createLoadColoursEditor(effect?.colours, ["colour1", "colour2", "colour1A", "colour2A", "colour1B", "colour2B", "colour1C", "colour2C", "baseColour", "colour3", "colour4", "colour5", "colour6"]);
	const patternOptions = ["one-pair", "2-halves", "2-mixed", "3-mixed", "random", "blinking-uniform-1zone", "blinking-uniform-2zones", "blinking-uniform-4zones", "blinking-uniform-6zones", "colour-sequence-layered"];
	const sizePresets = [
		{ label: "S", size: 20, physicalSize: 1.5, extraLongevity: 0 },
		{ label: "M", size: 40, physicalSize: 2.5, extraLongevity: 20 },
		{ label: "L", size: 60, physicalSize: 4, extraLongevity: 30 },
		{ label: "XL", size: 80, physicalSize: 5, extraLongevity: 50 }
	];
	const limitPreset = getEffectSizeLimitPreset(sizePresets, sizeLimit);
	if (limitPreset) {
		size.set(Math.min(size.get(), limitPreset.size));
		physicalSize.set(Math.min(physicalSize.get(), limitPreset.physicalSize));
		extraLongevity.set(Math.min(extraLongevity.get(), limitPreset.extraLongevity));
	}
	const pattern = normalizePatternSelection(colours.pattern, patternOptions);
	const usesSequence = pattern === "random" || pattern === "colour-sequence-layered";
	const colourRows = createNamedColourPickerRows(pattern, colours, [
		{ key: "baseColour", label: "Base Colour", visibleOn: ["blinking-uniform-1zone", "blinking-uniform-2zones", "blinking-uniform-4zones", "blinking-uniform-6zones"] },
        { key: "colour1", label: "Colour 1", visibleOn: ["one-pair", "blinking-uniform-1zone", "blinking-uniform-2zones", "blinking-uniform-4zones", "blinking-uniform-6zones"] },
		{ key: "colour2", label: "Colour 2", visibleOn: ["one-pair", "blinking-uniform-2zones", "blinking-uniform-4zones", "blinking-uniform-6zones"] },
		{ key: "colour3", label: "Colour 3", visibleOn: ["blinking-uniform-4zones", "blinking-uniform-6zones"] },
		{ key: "colour4", label: "Colour 4", visibleOn: ["blinking-uniform-4zones", "blinking-uniform-6zones"] },
		{ key: "colour5", label: "Colour 5", visibleOn: ["blinking-uniform-6zones"] },
		{ key: "colour6", label: "Colour 6", visibleOn: ["blinking-uniform-6zones"] },
		{ key: "colour1A", label: "Colour 1A", visibleOn: ["2-halves", "2-mixed", "3-mixed"] },
		{ key: "colour2A", label: "Colour 2A", visibleOn: ["2-halves", "2-mixed", "3-mixed"] },
		{ key: "colour1B", label: "Colour 1B", visibleOn: ["2-halves", "2-mixed", "3-mixed"] },
		{ key: "colour2B", label: "Colour 2B", visibleOn: ["2-halves", "2-mixed", "3-mixed"] },
		{ key: "colour1C", label: "Colour 1C", visibleOn: ["3-mixed"] },
		{ key: "colour2C", label: "Colour 2C", visibleOn: ["3-mixed"] }
	]);
	let handle: { close: () => void } | undefined;
	let isReopening = false;

	const reopenForPatternChange = (): void => {
		applyLoadColoursEditor(colours);
		isReopening = true;
		handle?.close();
		openSphereEffectWindow(new SphereEffect(size.get(), physicalSize.get(), extraLongevity.get(), colours.colours, azimuth.get(), tilt.get(), randomAngle.get()), onSave, isEditing, onClose, sizeLimit);
	};

	handle = openEffectWindow({
		title: "Sphere Effect",
		width: 320,
		height: 640,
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
			createNumberRow("Density", size, 1, limitPreset?.size ?? 100),
			createNumberRow("Size", physicalSize, 1, limitPreset?.physicalSize ?? 6, 0.1),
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
			onSave(new SphereEffect(size.get(), physicalSize.get(), extraLongevity.get(), colours.colours, azimuth.get(), tilt.get(), randomAngle.get()));
		}
	});
}
