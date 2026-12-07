import { store } from "openrct2-flexui";
import { SprayFanEffect } from "../../fireworks/structures/effects/burstEffects/sprayFanEffect";
import { applyLoadColoursEditor, createEffectSizePresetRow, createLoadColoursEditor, createNamedColourPickerRows, createNumberRow, createPatternDropdownRow, createSequenceDropdownRowWithReverse, EffectSizePreset, ExplanationParagraph, normalizePatternSelection , openEffectWindow } from "./effectWindowTemplate";
import { Effect } from "../../fireworks/structures/Effect";
import { createFanModel, createFanExplanation, createFanRows, setFanAngle } from "./fanEffectWindowParts";

const explanation: ExplanationParagraph[] = [
	{ text: "Multiple Spray Mines combine to form a fan,\nlaunched as a sequence.", height: 28 },
	{ term: "Amount", description: "Exact number of particles per spray", height: 14 },
	...createFanExplanation("Number Sprays"),
	{ term: "Extra Longevity", description: "Additional persistence in ticks", height: 14 },
	{ term: "Time Till Stall", description: "The number of ticks before the particles reach\ntheir max height. Affects life time of particles.", height: 28 },
	{ term: "Vertical Spread", description: "How densely clustered each spray is\nlongitudinally.", height: 28 },
	{ term: "Colour pattern", description: "Determines the sequence and arrangement\nof colours", height: 28 },
	{ term: "   solid", description: "Fan is one colour", height: 14 },
	{ term: "   2-col-alternating", description: "Sprays alternate in colour for stripes", height: 14 },
	{ term: "   colour-sequence-layered", description: "A colour sequence is used to create horizontal\nlayers, like a rainbow", height: 28 },
	{ term: "   colour-sequence", description: "A colour sequence is used to create vertical\nstripes, like the French flag", height: 28 },
];

export function openSprayFanEffectWindow(effect: SprayFanEffect | undefined, onSave: (effect: Effect) => void, isEditing: boolean = effect !== undefined, onClose?: () => void): void
{
	const amount = store(effect?.amount ?? 15);
	const fan = createFanModel(effect);
	const extraLongevity = store(effect?.extraLongevity ?? 0);
	const timeTillStall = store(effect?.timeTillStall ?? 38);
	const verticalSpread = store(effect?.verticalSpread ?? SprayFanEffect.defaultVerticalSpread);
	const colours = createLoadColoursEditor(effect?.colours, ["colour1", "colour2"]);
	const patternOptions = ["solid", "2-col-alternating", "colour-sequence-layered", "colour-sequence"];
	const pattern = normalizePatternSelection(colours.pattern, patternOptions);
	const usesSequence = pattern === "colour-sequence-layered" || pattern === "colour-sequence";
	const colourRows = createNamedColourPickerRows(pattern, colours, [
		{ key: "colour1", label: "Colour 1", visibleOn: ["solid", "2-col-alternating"] },
		{ key: "colour2", label: "Colour 2", visibleOn: ["2-col-alternating"] }
	]);
	let handle: { close: () => void } | undefined;
	let isReopening = false;
	let isClosed = false; // a value prompt can still confirm after this window has closed

	// size=amount, physicalSize=numberSprays, extraLongevity=timeTillStall, spikeLength=fanAngle
	const sizePresets: EffectSizePreset[] = [
		{ label: "S",  size: 8,  physicalSize: 3, extraLongevity: 30,  spikeLength: 30 },
		{ label: "M",  size: 15, physicalSize: 5, extraLongevity: 38,  spikeLength: 45 },
		{ label: "L",  size: 25, physicalSize: 8, extraLongevity: 43,  spikeLength: 60 },
		{ label: "XL", size: 40, physicalSize: 10, extraLongevity: 50, spikeLength: 60 }
	];

	const build = (): SprayFanEffect => new SprayFanEffect(amount.get(), extraLongevity.get(), timeTillStall.get(), colours.colours, fan.toSettings(), verticalSpread.get());

	const reopenForPatternChange = (): void => {
		if (isClosed) return;
		applyLoadColoursEditor(colours);
		isReopening = true;
		handle?.close();
		openSprayFanEffectWindow(build(), onSave, isEditing, onClose);
	};

	handle = openEffectWindow({
		title: "Spray Fan Effect",
		width: 420,
		height: 600,
		saveText: isEditing ? "Update Effect" : "Add Effect",
		explanation,
		onClose: () => {
			isClosed = true;
			if (isReopening) {
				isReopening = false;
				return;
			}

			onClose?.();
		},
		content: [
			createEffectSizePresetRow(sizePresets, preset => {
				amount.set(preset.size);
				fan.numberShots.set(preset.physicalSize);
				timeTillStall.set(preset.extraLongevity);
				extraLongevity.set(0);
				setFanAngle(fan, preset.spikeLength ?? 45, reopenForPatternChange);
			}),
			createNumberRow("Amount", amount, 8, 100),
			...createFanRows(fan, { shotsLabel: "Number Sprays", shotsMin: 1, shotsMax: 40, onLayoutChange: reopenForPatternChange }),
			createNumberRow("Extra Longevity", extraLongevity, 0, 50),
			createNumberRow("Time Till Stall", timeTillStall, 20, 50),
			createNumberRow("Vertical Spread", verticalSpread, 0, 1, 0.01),
			createPatternDropdownRow(colours.pattern, patternOptions, reopenForPatternChange),
			...(usesSequence ? [createSequenceDropdownRowWithReverse(colours.sequenceName, colours.reverseSequence)] : []),
			...colourRows
		],
		onSave: () => {
			applyLoadColoursEditor(colours, usesSequence);
			onSave(build());
		}
	});
}
