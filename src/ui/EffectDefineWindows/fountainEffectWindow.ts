import { button, checkbox, Colour, compute, dropdown, flexible, groupbox, label, LayoutDirection, listview, store } from "openrct2-flexui";
import { FountainEffect, FountainEffectPhase } from "../../fireworks/structures/effects/EmitterEffects/fountainEffect";
import { ColourOverridable } from "../../fireworks/structures/ColourStructures";
import { Effect } from "../../fireworks/structures/Effect";
import { isPopupOpen } from "../popupWindows";
import { openEffectWindow, createColourPickerRow, createNumberRow, EFFECT_SUB_WINDOW_GROUP, ExplanationParagraph  } from "./effectWindowTemplate";
import { colouredButton } from "../ColouredButton";

const phaseExplanation: ExplanationParagraph[] = [
	{ term: "Density", description: "Affects the number of particles", height: 14 },
	{ term: "Max Height", description: "Affects the height that the particles reach", height: 14 },
	{ term: "Angular Size", description: "The angle of the cone of particles.", height: 14 },
	{ term: "Tilt", description: "The angle in the vertical plane of where\nthe particles are sprayed towards.\n0 = up, 90 = horizontal, 180 = down", height: 36 },
	{ term: "Azimuth", description: "The angle in the horizontal plane of where\nthe particles are sprayed towards.", height: 28 },
	{ term: "Duration", description: "Number of seconds this phase lasts.", height: 14 },
	{ term: "Colour 1-3", description: "Colours for the particles", height: 14 },
	{ term: "Crackle", description: "Adds a crackling spark effect to the fountain", height: 14 },
	{ term: "Crackle Colour", description: "Colour for the crackle", height: 14 },
	];

const fountainExplanation: ExplanationParagraph[] = [
	{ text: "A continuous spray of particles made up of one or more\nphases played back to back that gradually transition from one to the next,\nincluding the direction they are sprayed towards.", height: 42 },
	{ term: "Add", description: "Opens the window to add a new phase at\nthe end.", height: 28 },
	{ term: "Edit", description: "Opens the window to edit the selected phase.", height: 14 },
	{ term: "Clone", description: "Duplicates the selected phase and inserts\nit right after.", height: 28 },
	{ term: "Delete", description: "Deletes the selected phase.", height: 14 },
	{ term: "^", description: "Moves the selected phase 1 position up.", height: 14 },
	{ term: "v", description: "Moves the selected phase 1 position down.", height: 14 },
	
	
];

function openFountainPhaseWindow(phase: FountainEffectPhase | undefined, onSave: (phase: FountainEffectPhase) => void, onClose?: () => void): void
{
	if (isPopupOpen(EFFECT_SUB_WINDOW_GROUP))
	{
		return;
	}
	const density = store(phase?.density ?? 2);
	const maxHeight = store(phase?.maxHeight ?? 40);
	const angularSize = store(phase?.angularSize ?? 10);
	const tilt = store(phase?.tilt ?? 0);
	const azimuth = store(phase?.azimuth ?? 0);
	const durationSecs = store(phase ? Math.round(phase.duration / 40) : 5);
	const colour1 = store(phase?.colour1 ?? new ColourOverridable(Colour.BrightYellow));
	const colour2 = store(phase?.colour2 ?? new ColourOverridable(Colour.Invisible));
	const colour3 = store(phase?.colour3 ?? new ColourOverridable(Colour.Invisible));
	const crackleColour = store(phase?.crackleColour ?? new ColourOverridable(Colour.White));
	const crackle = store(phase?.crackle ?? false);

	openEffectWindow({
		title: "Fountain Phase",
		width: 310,
		height: 420,
		saveText: phase ? "Update Phase" : "Add Phase",
		popupKey: EFFECT_SUB_WINDOW_GROUP,
		explanation: phaseExplanation,
		onClose,
		content: [
			createNumberRow("Density", density, 1, 5),
			createNumberRow("Max Height", maxHeight, 0, 65),
			createNumberRow("Angular Size", angularSize, 0, 25),
			createNumberRow("Tilt (0=up, 90=horiz)", tilt, 0, 180, 2),
			createNumberRow("Azimuth (0=Y, 90=X)", azimuth, -360, 360, 5),
			createNumberRow("Duration (secs)", durationSecs, 1, 60),
			createColourPickerRow("Colour 1", colour1),
			createColourPickerRow("Colour 2", colour2),
			createColourPickerRow("Colour 3", colour3),
			checkbox({ text: "Crackle", isChecked: crackle, onChange: value => crackle.set(value) }),
			createColourPickerRow("Crackle", crackleColour)
		],
		onSave: () => {
			onSave(new FountainEffectPhase(
				density.get(),
				maxHeight.get(),
				colour1.get(),
				colour2.get(),
				colour3.get(),
				crackleColour.get(),
				crackle.get(),
				angularSize.get(),
				tilt.get(),
				azimuth.get(),
				durationSecs.get() * 40
			));
		}
	});
}

function clonePhase(phase: FountainEffectPhase): FountainEffectPhase
{
	return new FountainEffectPhase(
		phase.density,
		phase.maxHeight,
		phase.colour1,
		phase.colour2,
		phase.colour3,
		phase.crackleColour,
		phase.crackle,
		phase.angularSize,
		phase.tilt,
		phase.azimuth,
		phase.duration
	);
}

/** Replaces `original` in the list with `updated`. The list is returned unchanged when `original` is no longer in it. */
export function replacePhase(phases: FountainEffectPhase[], original: FountainEffectPhase, updated: FountainEffectPhase): FountainEffectPhase[]
{
	const index = phases.indexOf(original);
	if (index < 0) return phases;
	const next = [...phases];
	next[index] = updated;
	return next;
}

interface FountainPreset {
	label: string;
	phases: FountainEffectPhase[];
}

//Fountains have some presets as examples
const fountainPresets: FountainPreset[] = [
	{
		label: "Small Simple Fountain",
		phases: [
			new FountainEffectPhase(2, 20, Colour.BrightYellow, Colour.LightOrange, Colour.Invisible, Colour.White, false, 8,  0, 0, 5 * 40),
			new FountainEffectPhase(3, 35, Colour.BrightYellow, Colour.LightOrange, Colour.Invisible, Colour.White, false, 10, 0, 0, 20 * 40),
			new FountainEffectPhase(3, 35, Colour.BrightYellow, Colour.LightOrange, Colour.Invisible, Colour.White, false, 10, 0, 0, 1 * 40),
			new FountainEffectPhase(2, 10, Colour.BrightYellow, Colour.LightOrange, Colour.Invisible, Colour.White, false, 8,  0, 0, 5 * 40),
		]
	},
	{
		label: "Large Simple Fountain",
		phases: [
			new FountainEffectPhase(3, 20, Colour.White, Colour.Grey, Colour.Grey, Colour.White, false, 10,  0, 0, 8 * 40),
			new FountainEffectPhase(4, 55, Colour.White, Colour.Grey, Colour.Grey, Colour.White, false, 12, 0, 0, 34 * 40),
			new FountainEffectPhase(4, 55, Colour.White, Colour.Grey, Colour.Grey, Colour.White, false, 12, 0, 0, 1 * 40),
			new FountainEffectPhase(3, 30, Colour.White, Colour.Grey, Colour.Grey, Colour.White, false, 10,  0, 0, 8 * 40),
		]
	},
	{
		label: "2 Gradual Phase Fountain",
		phases: [
			new FountainEffectPhase(3, 40, Colour.BrightRed,   Colour.Invisible, Colour.Invisible, Colour.White,      false, 10, 0, 0, 15 * 40),
			new FountainEffectPhase(3, 40, Colour.BrightGreen, Colour.Invisible, Colour.Invisible, Colour.White,      true,  10, 0, 0, 15 * 40),
			new FountainEffectPhase(3, 40, Colour.BrightGreen, Colour.Invisible, Colour.Invisible, Colour.White,      true,  1, 0, 0, 15 * 40),
		]
	},
	{
		label: "3 Sharp Phase Fountain",
		phases: [
			new FountainEffectPhase(3, 45, Colour.BrightRed,  Colour.Invisible, Colour.Invisible, Colour.White, true, 10, 0, 0, 15 * 40),
			new FountainEffectPhase(3, 45, Colour.BrightRed,  Colour.Invisible, Colour.Invisible, Colour.White, true, 10, 0, 0, 1 * 40),
			new FountainEffectPhase(3, 45, Colour.White,      Colour.Invisible, Colour.Invisible, Colour.White, true, 10, 0, 0, 10 * 40),
			new FountainEffectPhase(3, 45, Colour.White,      Colour.Invisible, Colour.Invisible, Colour.White, true, 10, 0, 0, 1 * 40),
			new FountainEffectPhase(3, 45, Colour.LightBlue,  Colour.Invisible, Colour.Invisible, Colour.White, true, 1, 0, 0, 15 * 40),
			new FountainEffectPhase(3, 45, Colour.LightBlue,  Colour.Invisible, Colour.Invisible, Colour.White, true, 1, 0, 0, 1 * 40),
		]
	}
];

export function openFountainEffectWindow(effect: FountainEffect | undefined, onSave: (effect: Effect) => void, onClose?: () => void): void
{
	const phases = store<FountainEffectPhase[]>(effect?.phases ? [...effect.phases] : []);
	const selectedPhaseIndex = store<number | undefined>(undefined);

	const totalDurationText = compute(phases, phaseList => {
		const totalSecs = (phaseList.reduce((sum, p) => sum + p.duration, 0) / 40).toFixed(1);
		return `Total Duration: ${totalSecs}s`;
	});

	const presetOptions = ["Select preset", ...fountainPresets.map(p => p.label)];
	const selectedPreset = store(0);

	const applyPreset = (index: number): void => {
		if (index === 0) return;
		const preset = fountainPresets[index - 1];
		if (!preset) return;
		phases.set(preset.phases.map(clonePhase));
		selectedPhaseIndex.set(undefined);
	};

	const addPhase = (): void => {
		openFountainPhaseWindow(undefined, phase => {
			const next = [...phases.get(), phase];
			phases.set(next);
			selectedPhaseIndex.set(next.length - 1);
		});
	};

	const editSelectedPhase = (): void => {
		const idx = selectedPhaseIndex.get();
		if (typeof idx !== "number") return;
		const phase = phases.get()[idx];
		if (!phase) return;
		// The phase is found again by identity on save, as the list can change while its window is open
		openFountainPhaseWindow(phase, updated => {
			phases.set(replacePhase(phases.get(), phase, updated));
		});
	};

	const removeSelectedPhase = (): void => {
		const idx = selectedPhaseIndex.get();
		if (typeof idx !== "number") return;
		phases.set(phases.get().filter((_, i) => i !== idx));
		selectedPhaseIndex.set(undefined);
	};

	const cloneSelectedPhase = (): void => {
		const idx = selectedPhaseIndex.get();
		if (typeof idx !== "number") return;
		const phase = phases.get()[idx];
		if (!phase) return;
		const next = [...phases.get()];
		next.splice(idx + 1, 0, clonePhase(phase));
		phases.set(next);
		selectedPhaseIndex.set(idx + 1);
	};

	const movePhaseUp = (): void => {
		const idx = selectedPhaseIndex.get();
		if (typeof idx !== "number" || idx === 0) return;
		const next = [...phases.get()];
		[next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
		phases.set(next);
		selectedPhaseIndex.set(idx - 1);
	};

	const movePhaseDown = (): void => {
		const idx = selectedPhaseIndex.get();
		if (typeof idx !== "number" || idx >= phases.get().length - 1) return;
		const next = [...phases.get()];
		[next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
		phases.set(next);
		selectedPhaseIndex.set(idx + 1);
	};

	openEffectWindow({
		title: "Fountain Effect",
		width: 360,
		height: 400,
		saveText: effect ? "Update Effect" : "Add Effect",
		onClose,
		explanation: fountainExplanation,
		content: [
			flexible({
				direction: LayoutDirection.Horizontal,
				height: 14,
				content: [
					label({ text: "Preset", width: 140, height: 14 }),
					dropdown({
						items: presetOptions,
						selectedIndex: selectedPreset,
						onChange: index => {
						selectedPreset.set(index);
						applyPreset(index);
					},
						width: 160,
						height: 14
					})
				]
			}),
			flexible({
				direction: LayoutDirection.Horizontal,
				height: 14,
				content: [
					label({ text: totalDurationText, height: 14 })
				]
			}),
			groupbox({
				text: "Phases",
				height: 200,
				content: [
					listview({
						items: compute(phases, phaseList => phaseList.map(p => [
							`${(p.duration / 40).toFixed(1)}s`,
							`${p.maxHeight}`,
							`${p.density}`,
							`${p.angularSize}`,
							`${p.tilt}`,
							`${p.azimuth}`,
							p.crackle ? "Yes" : "No"
						])),
						columns: [
							{ header: "Duration", width: "1w" },
							{ header: "Height", width: "1w" },
							{ header: "Density", width: "1w" },
							{ header: "Angular Size", width: "1w" },
							{ header: "Tilt", width: "1w" },
							{ header: "Azimuth", width: "1w" },
							{ header: "Crackle", width: "1w" }
						],
						height: 150,
						canSelect: true,
						selectedCell: compute(selectedPhaseIndex, index => index === undefined ? null : { row: index, column: 0 }),
						onClick: row => selectedPhaseIndex.set(row)
					}),
					flexible({
						direction: LayoutDirection.Horizontal,
						height: 14,
						content: [
							colouredButton({ text: "{WHITE}Add", width: 65, height: 28, colour: Colour.SaturatedGreen, colourDark: Colour.GrassGreenDark, colourLight: Colour.BrightGreen, onClick: addPhase }),
							colouredButton({ text: "Edit", width: 65, height: 28, colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White, onClick: editSelectedPhase }),
							colouredButton({ text: "Clone", width: 65, height: 28, colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White, onClick: cloneSelectedPhase }),
							colouredButton({ text: "{WHITE}Delete", width: 65, height: 28, colour: Colour.SaturatedRed, colourDark: Colour.BordeauxRedDark, colourLight: Colour.BrightRed, onClick: removeSelectedPhase }),
							button({ image: "arrow_up", width: 28, height: 28, onClick: movePhaseUp }),
							button({ image: "arrow_down", width: 28, height: 28, onClick: movePhaseDown })
						]
					})
				]
			})
		],
		onSave: () => {
			if (phases.get().length === 0)
			{
				ui.showError("No phases", "A fountain effect needs at least one phase.");
				return false;
			}
			const totalDuration = phases.get().reduce((sum, p) => sum + p.duration, 0);
			onSave(new FountainEffect(
				phases.get(),
				effect?.timeLeft ?? totalDuration,
				effect?.position ?? "",
				effect?.currentPhaseIndex ?? -1
			));
			return true;
		}
	});
}

