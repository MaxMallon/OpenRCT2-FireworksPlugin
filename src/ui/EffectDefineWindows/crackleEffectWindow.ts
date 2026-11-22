import { Colour, store } from "openrct2-flexui";
import { CrackleEffect } from "../../fireworks/structures/effects/EmitterEffects/crackleEffect";
import { openEffectWindow, createColourPickerRow, createEffectSizePresetRow, createNumberRow, EffectSizeLimit, ExplanationParagraph, getEffectSizeLimitPreset, getVisibleEffectSizePresets } from "./effectWindowTemplate";
import { ColourOverridable } from "../../fireworks/structures/ColourStructures";
import { Effect } from "../../fireworks/structures/Effect";

const explanation: ExplanationParagraph[] = [
	{ text: "A short burst of crackling particles popping in and out.", height: 28 },
	{ term: "Size", description: "Physical size of the effect.", height: 14 },
	{ term: "Delay", description: "Number of ticks of delay before the\neffect starts", height: 28 },
	{ term: "Colour", description: "Colour of the particles", height: 14 },
	
];

export function openCrackleEffectWindow(effect: CrackleEffect | undefined, onSave: (effect: Effect) => void, onClose?: () => void, sizeLimit: EffectSizeLimit = EffectSizeLimit.None): void
{
	const size = store(effect?.size ?? 40);
	const physicalSize = store(effect?.physicalSize ?? 2.5);
	const delay = store(effect?.delay ?? 1);
	const colour = store(ColourOverridable.fromParkData(effect?.colour ?? Colour.BrightYellow));
	const extraLongevity = store(effect?.extraLongevity ?? 20);
	const sizePresets = [
		{ label: "S", size: 20, physicalSize: 1.5, extraLongevity: 0 },
		{ label: "M", size: 40, physicalSize: 2.5, extraLongevity: 20 },
		{ label: "L", size: 70, physicalSize: 4, extraLongevity: 50 },
		{ label: "XL", size: 100, physicalSize: 6, extraLongevity: 100 }
	];
	const limitPreset = getEffectSizeLimitPreset(sizePresets, sizeLimit);
	if (limitPreset) {
		size.set(Math.min(size.get(), limitPreset.size));
		physicalSize.set(Math.min(physicalSize.get(), limitPreset.physicalSize));
		extraLongevity.set(Math.min(extraLongevity.get(), limitPreset.extraLongevity));
	}
	const posX = store(effect?.posOri.x ?? 0);
	const posY = store(effect?.posOri.y ?? 0);
	const posZ = store(effect?.posOri.z ?? 0);

	openEffectWindow({
		title: "Crackle Effect",
		width: 340,
		height: 400,
		saveText: effect ? "Update Effect" : "Add Effect",
		onClose,
		explanation,
		content: [
			createNumberRow("Size", physicalSize, 0, limitPreset?.physicalSize ?? 6, 0.1),
			createEffectSizePresetRow(getVisibleEffectSizePresets(sizePresets, sizeLimit), preset => {
				size.set(Math.min(preset.size, limitPreset?.size ?? preset.size));
				physicalSize.set(Math.min(preset.physicalSize, limitPreset?.physicalSize ?? preset.physicalSize));
				extraLongevity.set(Math.min(preset.extraLongevity, limitPreset?.extraLongevity ?? preset.extraLongevity));
			}),
			createNumberRow("Delay", delay, 0, 60),
			createColourPickerRow("Colour", colour),
		],
		onSave: () => {
			// Duration and time left are left to the effect, which derives them from the size and longevity being saved
			onSave(new CrackleEffect(size.get(), physicalSize.get(), delay.get(), delay.get(), colour.get(), extraLongevity.get(), undefined, undefined, { x: posX.get(), y: posY.get(), z: posZ.get() }));
		}
	});
}
