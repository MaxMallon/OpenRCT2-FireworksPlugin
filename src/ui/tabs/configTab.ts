import { checkbox, colourPicker, compute, flexible, groupbox, label, LayoutDirection, listview, store, textbox, Colour } from "openrct2-flexui";
import { getFireworkVolume, getScareDucks, setFireworkVolume, setScareDucks } from "../../fireworks/globalSettings";
import type { OpenWindow } from "openrct2-flexui";
import { numberInputSpinner } from "../numberInputSpinner";
import { ColourSequence, maxColourSequenceLength } from "../../fireworks/structures/ColourStructures";
import { colourSequences, setColourSequences, resetPersistentStateToDefaults } from "../../fireworks/persistent";
import { findUsages, removeUsages } from "../../fireworks/usageChecker";
import { ReferenceKind } from "../../fireworks/structures/Reference";
import { openUsageWarningWindow } from "../usageWarningWindow";
import { getMainWindowPosition } from "../windowState";
import { openPopupWindow } from "../popupWindows";
import { openExportWindow, openImportWindow, DATA_WINDOW_GROUP } from "../importExportWindow";
import { openTutorialWindow } from "../tutorialWindow";
import { colouredButton } from "../ColouredButton";
import { SerializedColourSequenceEditorState } from "../../fireworks/parkStorage";
import { confirmDiscardChanges } from "../discardChangesWindow";
import { findIndexByName, nextFreeName } from "../../fireworks/naming";

const DEFAULT_COLOUR_SEQUENCE_EDITOR = {
	name: "",
	length: 1,
	colour: Colour.Invisible,
	selectedName: undefined as string | undefined
};

// Name of the colour sequence the editor was loaded from or last saved as.
const selectedColourSequenceName = store<string | undefined>(DEFAULT_COLOUR_SEQUENCE_EDITOR.selectedName);
const colourSequenceName = store(DEFAULT_COLOUR_SEQUENCE_EDITOR.name);
const colourSequenceLength = store(DEFAULT_COLOUR_SEQUENCE_EDITOR.length);
const colourSequenceColourStores = [
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour),
	store(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour)
];

function getFallbackColourSequenceName(): string
{
	return nextFreeName("Sequence", colourSequences.get().map(sequence => sequence.name));
}

export function getColourSequenceEditorState(): SerializedColourSequenceEditorState {
	return {
		colourSequence: new ColourSequence(
			colourSequenceName.get(),
			colourSequenceColourStores.slice(0, colourSequenceLength.get()).map(s => s.get())
		).toParkData()
	};
}

export function restoreColourSequenceEditorState(state?: SerializedColourSequenceEditorState): void {
	if (!state || !state.colourSequence) {
		resetColourSequenceEditor();
		return;
	}
	const sequence = ColourSequence.fromParkData(state.colourSequence);
	selectedColourSequenceName.set(DEFAULT_COLOUR_SEQUENCE_EDITOR.selectedName);
	colourSequenceName.set(sequence.name);
	const len = Math.max(1, Math.min(maxColourSequenceLength, sequence.colours.length > 0 ? sequence.colours.length : DEFAULT_COLOUR_SEQUENCE_EDITOR.length));
	colourSequenceLength.set(len);
	for (let i = 0; i < maxColourSequenceLength; i++) {
		colourSequenceColourStores[i].set(typeof sequence.colours[i] === "number" ? sequence.colours[i] : DEFAULT_COLOUR_SEQUENCE_EDITOR.colour);
	}
}

export function resetColourSequenceEditor()
{
	selectedColourSequenceName.set(DEFAULT_COLOUR_SEQUENCE_EDITOR.selectedName);
	colourSequenceName.set(DEFAULT_COLOUR_SEQUENCE_EDITOR.name);
	colourSequenceLength.set(DEFAULT_COLOUR_SEQUENCE_EDITOR.length);
	for (const colourStore of colourSequenceColourStores)
	{
		colourStore.set(DEFAULT_COLOUR_SEQUENCE_EDITOR.colour);
	}
}

export function isColourSequenceEditorDirty(): boolean {
	const currentName = colourSequenceName.get().trim();
	const currentLength = colourSequenceLength.get();
	const currentColours = colourSequenceColourStores.slice(0, currentLength).map(s => s.get());

	if (!currentName) {
		if (currentLength !== DEFAULT_COLOUR_SEQUENCE_EDITOR.length) return true;
		return colourSequenceColourStores.some(s => s.get() !== DEFAULT_COLOUR_SEQUENCE_EDITOR.colour);
	}

	const saved = colourSequences.get().find(s => s.name === currentName);
	if (!saved) {
		return true;
	}

	if (saved.colours.length !== currentLength) {
		return true;
	}

	for (let i = 0; i < currentLength; i++) {
		if (saved.colours[i] !== currentColours[i]) {
			return true;
		}
	}

	return false;
}

function loadColourSequence(index: number)
{
	const sequence = colourSequences.get()[index];
	if (!sequence)
	{
		return;
	}

	colourSequenceName.set(sequence.name);
	colourSequenceLength.set(Math.max(1, Math.min(maxColourSequenceLength, sequence.colours.length || 1)));
	for (let i = 0; i < maxColourSequenceLength; i++)
	{
		colourSequenceColourStores[i].set(sequence.colours[i] ?? Colour.Invisible);
	}
	selectedColourSequenceName.set(sequence.name);
}

function getEditedColourSequence()
{
	const name = colourSequenceName.get().trim() || getFallbackColourSequenceName();
	const colourCount = Math.max(1, Math.min(maxColourSequenceLength, colourSequenceLength.get()));
	const colours = [];
	for (let index = 0; index < colourCount; index++)
	{
		colours.push(colourSequenceColourStores[index].get());
	}
	return new ColourSequence(name, colours);
}

function addOrUpdateColourSequence()
{
	const sequence = getEditedColourSequence();
	const updated = [...colourSequences.get()];
	let existingIndex = -1;
	for (let index = 0; index < updated.length; index++)
	{
		if (updated[index].name === sequence.name)
		{
			existingIndex = index;
			break;
		}
	}

	if (existingIndex >= 0)
	{
		updated[existingIndex] = sequence;
		setColourSequences(updated);
		loadColourSequence(existingIndex);
		return;
	}

	updated.push(sequence);
	setColourSequences(updated);
	loadColourSequence(updated.length - 1);
}

function deleteSelectedColourSequence()
{
	const sequenceName = selectedColourSequenceName.get();
	if (sequenceName === undefined)
	{
		return;
	}

	const sequence = colourSequences.get()[findIndexByName(colourSequences.get(), sequenceName)];
	if (!sequence)
	{
		selectedColourSequenceName.set(undefined);
		return;
	}

	const doDelete = () => {
		setColourSequences(colourSequences.get().filter(entry => entry.name !== sequenceName));
		resetColourSequenceEditor();
	};

	const usages = findUsages({ kind: ReferenceKind.ColourSequence, name: sequence.name });
	if (usages.length > 0)
	{
		openUsageWarningWindow(
			`Colour sequence "${sequence.name}"`,
			usages,
			// Delete only – remove the sequence, leave references as-is
			doDelete,
			// Remove from all – clear references in loads, support effects, and sequences, then delete
			() => {
				removeUsages({ kind: ReferenceKind.ColourSequence, name: sequence.name });
				doDelete();
			}
		);
		return;
	}

	doDelete();
}

function createColourPickerRow()
{
	return flexible({
		direction: LayoutDirection.Horizontal,
		content: colourSequenceColourStores.map(colourStore => colourPicker({
			colour: colourStore,
			width: 21,
			height: 21,
			onChange: colour => {
				colourStore.set(colour);
			}
		}))
	});
}

function openDeleteAllDataConfirmWindow(onConfirm: () => void): void
{
	if (typeof ui === "undefined")
	{
		onConfirm();
		return;
	}

	let handle: OpenWindow | undefined;

	const mainPos = getMainWindowPosition();
	const position = mainPos
		? { x: mainPos.x + 40, y: mainPos.y + 40 }
		: "center" as const;

	handle = openPopupWindow("config-delete-all-data", {
		title: "Delete All Data",
		width: 300,
		height: 100,
		padding: 8,
		position,
		colours: [Colour.BordeauxRedDark, Colour.Grey],
		direction: LayoutDirection.Vertical,
		content: [
			label({ text: "{WHITE}Are you sure?" }),
			label({ text: "{WHITE}This will permanently delete all fireworks data." }),
			flexible({
				direction: LayoutDirection.Horizontal,
				content: [
					label({ text: "", width: "1w" }),
					colouredButton({
						text: "Cancel",
						width: 80,
						height: 22,
						colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
						onClick: () => handle?.close()
					}),
					label({ text: "", width: "1w" }),
					colouredButton({
						text: "{RED}Yes",
						width: 80,
						height: 22,
						colour: Colour.Black, colourDark: Colour.Void, colourLight: Colour.Grey,
						onClick: () => {
							handle?.close();
							onConfirm();
						}
					}),
					label({ text: "", width: "1w" }),

				]
			})
		]
	}, DATA_WINDOW_GROUP);
}

export function createConfigTab()
{
	return [
		flexible({
			direction: LayoutDirection.Horizontal,
			content: [
				groupbox({
					text: "Other Settings",
					width: "1w",
					height: "1w",
					direction: LayoutDirection.Horizontal,
					content: [
						groupbox({
					text: "Colour Sequence Editor",
					width: "1w",
					height: 290,
					content: [
								listview({
									items: compute(colourSequences, sequences => sequences.map(sequence => [sequence.name, `${sequence.colours.length}`])),
									columns: [
										{ header: "Name", width: "2w" },
										{ header: "Length", width: "1w" }
									],
									width: 260,
									height: 120,
									canSelect: true,
									selectedCell: compute(selectedColourSequenceName, colourSequences, (name, sequences) => {
										const row = findIndexByName(sequences, name);
										return row >= 0 ? { row, column: 0 } : null;
									}),
									onClick: row => confirmDiscardChanges(isColourSequenceEditorDirty, () => loadColourSequence(row))
								}),
								flexible({
									direction: LayoutDirection.Horizontal,
									content: [
										colouredButton({
											text: "{WHITE}Add / Update",
											width: 80,
											height: 30,
											colour: Colour.SaturatedGreen, colourDark: Colour.GrassGreenDark, colourLight: Colour.BrightGreen,
											onClick: addOrUpdateColourSequence
										}),
										colouredButton({
											text: "{WHITE}New",
											width: 80,
											height: 30,
											colour: Colour.LightBlue, colourDark: Colour.DarkBlue, colourLight: Colour.IcyBlue,
											onClick: () => confirmDiscardChanges(isColourSequenceEditorDirty, resetColourSequenceEditor)
										}),
										colouredButton({
											text: "{WHITE}Delete",
											width: 80,
											height: 30,
											colour: Colour.SaturatedRed, colourDark: Colour.BordeauxRedDark, colourLight: Colour.BrightRed,
											onClick: deleteSelectedColourSequence
										})
									]
								}),
								label({ text: "Selected sequence" }),
								textbox({
									text: colourSequenceName,
									onChange: value => {
										colourSequenceName.set(value);
									},
									width: 260,
									maxLength: 64
								}),
								flexible({
									direction: LayoutDirection.Horizontal,
									content: [
										numberInputSpinner({
											labelText: "Colours",
											labelWidth: 70,
											valueStore: colourSequenceLength,
											onChange: value => {
												colourSequenceLength.set(value);
											},
											width: 70,
											step: 1,
											minimum: 1,
											maximum: maxColourSequenceLength
										}),
										label({ text: `/ ${maxColourSequenceLength}` })
									]
								}),
								groupbox({
									text: compute(colourSequenceLength, length => `Colour line (${length}/${maxColourSequenceLength})`),
									content: [
										createColourPickerRow()
									]
								})
							]
				}),
				groupbox({
					text: "Settings",
					width: "1w",
					height: 290,
					content: [
						checkbox({
							text: "Ducks fly away from fireworks",
							tooltip: "For every park. Ducks near a firework fly away when they hear it, the further the louder it is",
							isChecked: getScareDucks(),
							onChange: setScareDucks,
							height: 14
						}),
						numberInputSpinner({
							labelText: "Firework volume",
							labelWidth: 100,
							value: store(getFireworkVolume()),
							onChange: setFireworkVolume,
							width: 70,
							step: 5,
							minimum: 0,
							maximum: 100
						}),
						colouredButton({
							width: 290,
							height: 50,
							colour: Colour.SaturatedRed, colourDark: Colour.BordeauxRedDark, colourLight: Colour.BrightRed,
							text: "{WHITE}Delete all data",
							onClick: () => openDeleteAllDataConfirmWindow(() => {
								resetPersistentStateToDefaults();
							})
						}),
						colouredButton({
							width: 290,
							height: 50,
							colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
							text: "Export Data",
							onClick: openExportWindow
						}),
						colouredButton({
							width: 290,
							height: 50,
							colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
							text: "Import Data",
							onClick: openImportWindow
						}),
						colouredButton({
							width: 290,
							height: 50,
							colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
							text: "Open Tutorial",
							onClick: openTutorialWindow
						})
					]
				})
					]
				})				
			]
		})
	];
}