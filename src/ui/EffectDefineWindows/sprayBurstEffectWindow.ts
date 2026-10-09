import { store } from "openrct2-flexui";
import { SprayBurstEffect } from "../../fireworks/structures/effects/burstEffects/palmEffect";
import { openEffectWindow , applyLoadColoursEditor, createEffectSizePresetRow, createLoadColoursEditor, createNumberRow, createSequenceDropdownRowWithReverse, EffectSizeLimit, ExplanationParagraph, getEffectSizeLimitPreset, getVisibleEffectSizePresets, normalizePatternSelection} from "./effectWindowTemplate";
import { Effect } from "../../fireworks/structures/Effect";

const explanation: ExplanationParagraph[] = [
	{ text: "Sprays of various colours are launced outwards from a central point.\n", height: 20 },
	{ term: "Density", description: "Affects number of comets", height: 14 },
	{ term: "Size", description: "Physical size of effect, affects duration\nof the effect", height: 28 },
	{ term: "Extra Longevity", description: "Additional persistence in ticks", height: 14 },
	{ term: "Angle", description: "Spread angle of each spray", height: 14 },
	{ term: "Vertical Spread", description: "Controls the variation in spray speed", height: 14 },
	{ term: "Colour Sequence", description: "The colours of sprays to use in random order", height: 14 },
];

export function openSprayBurstEffectWindow(effect: SprayBurstEffect | undefined, onSave: (effect: Effect) => void, isEditing: boolean = effect !== undefined, onClose?: () => void, sizeLimit: EffectSizeLimit = EffectSizeLimit.None): void
{
	const size = store(effect?.size ?? 80);
	const physicalSize = store(effect?.physicalSize ?? 3);
	const extraLongevity = store(effect?.extraLongevity ?? 0);
	const sprayAngle = store(effect?.sprayAngle ?? 2);
	const verticalSpread = store(effect?.verticalSpread ?? 0.92);
	const sizePresets = [
		{ label: "S", size: 60, physicalSize: 2, extraLongevity: 0 },
		{ label: "M", size: 80, physicalSize: 3, extraLongevity: 20 },
		{ label: "L", size: 100, physicalSize: 4, extraLongevity: 30 },
		{ label: "XL", size: 130, physicalSize: 5.5, extraLongevity: 40 }
	];
	const limitPreset = getEffectSizeLimitPreset(sizePresets, sizeLimit);
	if (limitPreset) {
		size.set(Math.min(size.get(), limitPreset.size));
		physicalSize.set(Math.min(physicalSize.get(), limitPreset.physicalSize));
		extraLongevity.set(Math.min(extraLongevity.get(), limitPreset.extraLongevity));
	}
	const colours = createLoadColoursEditor(effect?.colours, ["head", "trail1", "trail2", "crackle", "headA", "trail1A", "trail2A", "crackleA", "headB", "trail1B", "trail2B", "crackleB"]);
	const patternOptions = ["sprays-mixed"];
	normalizePatternSelection(colours.pattern, patternOptions);
	let isReopening = false;

	openEffectWindow({
		title: "Spray Burst Effect",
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
			createNumberRow("Density", size, 50, limitPreset?.size ?? 150),
			createNumberRow("Size", physicalSize, 1, limitPreset?.physicalSize ?? 6, 0.1),
			createNumberRow("Extra Longevity", extraLongevity, 0, limitPreset?.extraLongevity ?? 100),
			createNumberRow("Angle", sprayAngle, 0, 180, 1),
			createNumberRow("Vertical Spread", verticalSpread, 0, 1, 0.01),
			createEffectSizePresetRow(getVisibleEffectSizePresets(sizePresets, sizeLimit), preset => {
				size.set(Math.min(preset.size, limitPreset?.size ?? preset.size));
				physicalSize.set(Math.min(preset.physicalSize, limitPreset?.physicalSize ?? preset.physicalSize));
				extraLongevity.set(Math.min(preset.extraLongevity, limitPreset?.extraLongevity ?? preset.extraLongevity));
			}),			
			...[createSequenceDropdownRowWithReverse(colours.sequenceName, colours.reverseSequence)],
		],
		onSave: () => {
			applyLoadColoursEditor(colours);
			onSave(new SprayBurstEffect(size.get(), physicalSize.get(), extraLongevity.get(), colours.colours, sprayAngle.get(), verticalSpread.get()));
		}
	});
}
