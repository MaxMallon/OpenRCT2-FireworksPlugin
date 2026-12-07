import { store } from "openrct2-flexui";
import { RomanCandleEffect } from "../../fireworks/structures/effects/EmitterEffects/romanCandleEffect";
import { openEffectWindow, applyLoadColoursEditor, createEffectSizePresetRow, createLoadColoursEditorWithDefaultPattern, createNamedColourPickerRows, createNumberRow, createPatternDropdownRow, createSequenceDropdownRowWithReverse, ExplanationParagraph } from "./effectWindowTemplate";
import { Effect } from "../../fireworks/structures/Effect";

const explanation: ExplanationParagraph[] = [
	{ text: "Fires a cluster of particles every so many ticks, like a roman candle.", height: 28 },
	{ term: "Number", description: "Total number of shots fired", height: 14 },
	{ term: "Interval", description: "Number of ticks between each shot", height: 14 },
	{ term: "Extra Longevity", description: "Additional persistence in ticks", height: 14 },
	{ term: "Tilt", description: "The angle in the vertical plane of where\nthe particles are shot towards.\n0 = up, 90 = horizontal, 180 = down", height: 36 },
	{ term: "Azimuth", description: "The angle in the horizontal plane of where\nthe particles are shot towards.", height: 28 },
	{ term: "Time Till Stall", description: "The number of ticks before the particles reach\ntheir max height. Affects life time of particles.", height: 28 },
	{ term: "Colour pattern", description: "Determines the colour of each shot", height: 14 },
	{ term: "   one-colour", description: "Every shot uses the same colour", height: 14 },
	{ term: "   colour-sequence", description: "Shots step through a colour sequence,\nspread evenly across the number of shots", height: 28 },
];

interface RomanCandlePreset {
	label: string;
	shotCount: number;
	interval: number;
	timeTillStall: number;
	extraLongevity: number;
}

const sizePresets: RomanCandlePreset[] = [
	{ label: "S",  shotCount: 6,  interval: 12, timeTillStall: 35, extraLongevity: 0 },
	{ label: "M",  shotCount: 10, interval: 10, timeTillStall: 45, extraLongevity: 0 },
	{ label: "L",  shotCount: 16, interval: 8,  timeTillStall: 55, extraLongevity: 20 },
	{ label: "XL", shotCount: 24, interval: 6,  timeTillStall: 65, extraLongevity: 50 }
];

const patternOptions = ["one-colour", "colour-sequence"];

export function openRomanCandleEffectWindow(effect: RomanCandleEffect | undefined, onSave: (effect: Effect) => void, onClose?: () => void, isEditing: boolean = effect !== undefined): void
{
	const shotCount = store(effect?.shotCount ?? 10);
	const interval = store(effect?.interval ?? 10);
	const tilt = store(effect?.tilt ?? 0);
	const azimuth = store(effect?.azimuth ?? 0);
	const timeTillStall = store(effect?.timeTillStall ?? 45);
	const extraLongevity = store(effect?.extraLongevity ?? 0);
	const colours = createLoadColoursEditorWithDefaultPattern(effect?.colours, ["colour1"], "one-colour");
	const pattern = colours.pattern.get();
	const usesSequence = pattern === "colour-sequence";
	const colourRows = createNamedColourPickerRows(pattern, colours, [
		{ key: "colour1", label: "Colour", visibleOn: ["one-colour"] }
	]);

	let handle: { close: () => void } | undefined;
	let isReopening = false;

	const reopenForPatternChange = (): void => {
		applyLoadColoursEditor(colours);
		isReopening = true;
		handle?.close();
		openRomanCandleEffectWindow(new RomanCandleEffect(
			shotCount.get(), interval.get(), tilt.get(), azimuth.get(), timeTillStall.get(), extraLongevity.get(),
			colours.colours, effect?.shotsFired ?? 0, effect?.ticksUntilNextShot ?? 0, undefined, effect?.timeLeft, effect?.position ?? ""
		), onSave, onClose, isEditing);
	};

	handle = openEffectWindow({
		title: "Roman Candle Effect",
		width: 340,
		height: 380,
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
			createEffectSizePresetRow(sizePresets, preset => {
				shotCount.set(preset.shotCount);
				interval.set(preset.interval);
				timeTillStall.set(preset.timeTillStall);
				extraLongevity.set(preset.extraLongevity);
			}),
			createNumberRow("Number", shotCount, 1, 500),
			createNumberRow("Interval", interval, 1, 100),
			createNumberRow("Extra Longevity", extraLongevity, 0, 100),
			createNumberRow("Tilt (0=up, 90=horiz)", tilt, 0, 180, 2),
			createNumberRow("Azimuth (0=Y, 90=X)", azimuth, -360, 360, 5),
			createNumberRow("Time Till Stall", timeTillStall, 15, 65),
			createPatternDropdownRow(colours.pattern, patternOptions, reopenForPatternChange),
			...(usesSequence ? [createSequenceDropdownRowWithReverse(colours.sequenceName, colours.reverseSequence)] : []),
			...colourRows
		],
		onSave: () => {
			applyLoadColoursEditor(colours, usesSequence);
			onSave(new RomanCandleEffect(
				shotCount.get(), interval.get(), tilt.get(), azimuth.get(), timeTillStall.get(), extraLongevity.get(),
				colours.colours, 0, 0, undefined, undefined, effect?.position ?? ""
			));
		}
	});
}
