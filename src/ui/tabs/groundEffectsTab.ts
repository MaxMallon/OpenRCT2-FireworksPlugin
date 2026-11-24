import { box, Colour, compute, dropdown, flexible, groupbox, label, LayoutDirection, listview, store, textbox } from "openrct2-flexui";
import { cloneEffect, cloneGroundEffect } from "../../fireworks/cloneHelpers";
import { openEffectEditorWindowForEffect, openEffectEditorWindowForType } from "../EffectDefineWindows/registry";
import { Play, Stop, explodeLoad, getLaunchSiteOrientation } from "../../fireworks/fireworksEffectsPlayer";
import { ResetCounts } from "../../fireworks/particleSpawner";
import { getGroundEffectList, getGroundEffectMap, getGroundEffectToEdit, setGroundEffectList, setGroundEffectToEdit, launchSites, launchSitesRevision, definedGroundEffects } from "../../fireworks/persistent";
import { resolveLaunchSitePosition } from "../../fireworks/persistent";
import { openDebuggerWindow } from "../debuggerWindow";
import { findUsages, removeUsages, buildValidationContext, formatValidationIssues, onUnsavedEditorStateChanged, ValidationIssue } from "../../fireworks/usageChecker";
import { ReferenceKind } from "../../fireworks/structures/Reference";
import { openUsageWarningWindow } from "../usageWarningWindow";
import { Effect, EffectType, EmitterEffect, SequenceProducingEffect } from "../../fireworks/structures/Effect";
import { GroundEffect } from "../../fireworks/structures/Firework";
import { Load } from "../../fireworks/structures/Load";
import { GetColouredEffectSprite, sprite } from "../../img/images";
import { colouredButton } from "../ColouredButton";
import { beginPaletteTest } from "../../fireworks/testPaletteMode";
import { SerializedGroundEffectEditorState } from "../../fireworks/parkStorage";
import { confirmDiscardChanges } from "../discardChangesWindow";
import { deepEqual } from "../../fireworks/helpers";
import { findIndexByName, nextFreeName } from "../../fireworks/naming";
import { launchSiteDropdownIndex, launchSiteDropdownItems, launchSiteDropdownSelection } from "../dropdownRows";

const DEFAULT_GROUND_EFFECT_EDITOR = {
	name: "",
	effects: [] as Effect[],
	launchSiteName: "",
	selectedName: undefined as string | undefined,
	selectedEffectIndex: undefined as number | undefined,
	addEffectTypeIndex: 0,
	isEffectDeleteMode: false
};

// Name of the defined support effect the editor was loaded from or last saved as.
const selectedGroundEffectName = store<string | undefined>(DEFAULT_GROUND_EFFECT_EDITOR.selectedName);
const selectedEffectIndex = store<number | undefined>(DEFAULT_GROUND_EFFECT_EDITOR.selectedEffectIndex);
const editedName = store(DEFAULT_GROUND_EFFECT_EDITOR.name);
const editedEffects = store<Effect[]>(DEFAULT_GROUND_EFFECT_EDITOR.effects);
const selectedLaunchSiteName = store(DEFAULT_GROUND_EFFECT_EDITOR.launchSiteName);
const addEffectTypeIndex = store(DEFAULT_GROUND_EFFECT_EDITOR.addEffectTypeIndex);
const isEffectDeleteMode = store(DEFAULT_GROUND_EFFECT_EDITOR.isEffectDeleteMode);

const groundEffectsSearch = store("");
const filteredGroundEffects = compute(groundEffectsSearch, definedGroundEffects, () => {
	const q = groundEffectsSearch.get().trim().toLowerCase();
	const all = definedGroundEffects.get();
	if (!q) return all;
	return all.filter(e => e.name.toLowerCase().indexOf(q) === 0);
});

let addEffectTypeLabels: string[] | undefined;
function getAddEffectTypeLabels(): string[] {
	if (!addEffectTypeLabels) {
		addEffectTypeLabels = [
			"Add Effect",
			sprite(GetColouredEffectSprite("effectSprayMine", Colour.BrightRed)) + " Spray Mine",
			sprite(GetColouredEffectSprite("effectSprayFan", Colour.LightBlue)) + " Spray Fan",
			sprite(GetColouredEffectSprite("effectCometMine", Colour.LightPurple)) + " Comet Mine",
			sprite(GetColouredEffectSprite("effectCometFan", Colour.BrightGreen)) + " Comet Fan",
			sprite(GetColouredEffectSprite("effectFountain", Colour.LightOrange)) + " Fountain",
			sprite(GetColouredEffectSprite("effectRomanCandle", Colour.DarkBlue)) + " Roman Candle",
			sprite(GetColouredEffectSprite("effectWisp", Colour.White)) + " Tourbillion Rising Wisp",
			sprite(GetColouredEffectSprite("effectRocket", Colour.BrightYellow)) + " Rocket",
			sprite(GetColouredEffectSprite("effectScreamer", Colour.BrightRed)) + " Screamer",
			sprite(GetColouredEffectSprite("effectBattery", Colour.White)) + " Battery",
		];
	}
	return addEffectTypeLabels;
}

const addEffectTypes: EffectType[] = [
	EffectType.Spray,
	EffectType.SprayFan,
	EffectType.Comet,
	EffectType.CometFan,
	EffectType.Fountain,
	EffectType.RomanCandle,
	EffectType.TourbillionRisingWisp,
	EffectType.Rocket,
	EffectType.Screamer,
	EffectType.Battery,
];

function getTileHeightAt(worldX: number, worldY: number): number | undefined {
	if (typeof map === "undefined") {
		return undefined;
	}

	const tile = map.getTile(Math.floor(worldX / 32), Math.floor(worldY / 32));
	for (const element of tile.elements) {
		if (element.type === "surface") {
			return element.baseHeight * 8;
		}
	}

	return undefined;
}

function onTestGroundEffectButtonClick(): void {
	if (!validateGroundEffectEditor()) return;

	// Validate all named references before testing
	const currentEdit = getGroundEffectToEdit();
	if (currentEdit) {
		const ctx = buildValidationContext();
		const issues: ValidationIssue[] = [];
		if (!currentEdit.isValid(ctx, issues, `Support effect "${currentEdit.name}"`)) {
			if (typeof ui !== "undefined" && typeof ui.showError === "function") {
				ui.showError("Invalid support effect", formatValidationIssues(issues));
			}
			return;
		}
	}

	let testPos: CoordsXYZ | undefined;

	const launchSiteName = selectedLaunchSiteName.get();
	if (launchSiteName) {
		testPos = resolveLaunchSitePosition(launchSiteName);
	}

	if (!testPos) {
		const viewport = ui.mainViewport as {
			getCentrePosition?: () => CoordsXY;
			getCenterPosition?: () => CoordsXY;
			left?: number;
			right?: number;
			top?: number;
			bottom?: number;
		};

		let viewportCentre: CoordsXY | undefined;
		if (typeof viewport.getCentrePosition === "function") {
			viewportCentre = viewport.getCentrePosition();
		}
		else if (typeof viewport.getCenterPosition === "function") {
			viewportCentre = viewport.getCenterPosition();
		}
		else if (
			typeof viewport.left === "number"
			&& typeof viewport.right === "number"
			&& typeof viewport.top === "number"
			&& typeof viewport.bottom === "number"
		) {
			viewportCentre = {
				x: Math.floor((viewport.left + viewport.right) / 2),
				y: Math.floor((viewport.top + viewport.bottom) / 2)
			};
		}

		if (!viewportCentre) {
			console.log("Warning: Unable to resolve main viewport centre position.");
			return;
		}

		const groundZ = getTileHeightAt(viewportCentre.x, viewportCentre.y);
		testPos = {
			x: viewportCentre.x,
			y: viewportCentre.y,
			z: groundZ !== undefined ? groundZ : 0
		};
	}

	ResetCounts();
	Play(true);
	const effectsForTest = editedEffects.get().map(effect => {
		const cloned = cloneEffect(effect);
		if (cloned instanceof EmitterEffect && launchSiteName) {
			cloned.position = launchSiteName;
		}
		if (cloned instanceof SequenceProducingEffect) {
			cloned.launchSite = launchSiteName || undefined;
		}
		return cloned;
	});
	const testLoad = new Load(effectsForTest);
	explodeLoad(testLoad, testPos, { x: 0, y: 0, z: 0 }, 0, 0, getLaunchSiteOrientation(launchSiteName));
	beginPaletteTest(testLoad.getDuration());
}

function onStopClick(): void {
	Stop();
}

function getFallbackName(): string {
	return nextFreeName("S.E.", definedGroundEffects.get().map(groundEffect => groundEffect.name));
}

function syncEditorToEdit(): void {
	setGroundEffectToEdit(new GroundEffect(editedEffects.get().map(cloneEffect), editedName.get().trim(), selectedLaunchSiteName.get()));
}

function validateGroundEffectEditor(): boolean {
	if (editedEffects.get().length === 0) {
		if (typeof ui !== "undefined" && typeof ui.showError === "function")
			ui.showError("Invalid support effect", "A support effect must have at least one effect.");
		return false;
	}

	if (!selectedLaunchSiteName.get()) {
		if (typeof ui !== "undefined" && typeof ui.showError === "function")
			ui.showError("Invalid support effect", "A support effect must have a selected launch site.");
		return false;
	}

	return true;
}

export function getGroundEffectEditorState(): SerializedGroundEffectEditorState {
	return {
		groundEffect: new GroundEffect(editedEffects.get(), editedName.get().trim(), selectedLaunchSiteName.get()).toParkData(),
		isEffectDeleteMode: isEffectDeleteMode.get()
	};
}

export function restoreGroundEffectEditorState(state: SerializedGroundEffectEditorState | undefined, decodeEffectFn: (data: any) => Effect): void {
	if (!state || !state.groundEffect) {
		resetGroundEffectEditor();
		return;
	}
	const groundEffect = GroundEffect.fromParkData(state.groundEffect, decodeEffectFn);
	editedName.set(groundEffect.name);
	editedEffects.set(groundEffect.effects);
	selectedLaunchSiteName.set(groundEffect.position);
	selectedGroundEffectName.set(DEFAULT_GROUND_EFFECT_EDITOR.selectedName);
	selectedEffectIndex.set(DEFAULT_GROUND_EFFECT_EDITOR.selectedEffectIndex);
	addEffectTypeIndex.set(DEFAULT_GROUND_EFFECT_EDITOR.addEffectTypeIndex);
	isEffectDeleteMode.set(typeof state.isEffectDeleteMode === "boolean" ? state.isEffectDeleteMode : DEFAULT_GROUND_EFFECT_EDITOR.isEffectDeleteMode);
	if (groundEffect.name || groundEffect.effects.length > 0 || groundEffect.position) {
		setGroundEffectToEdit(new GroundEffect(groundEffect.effects.map(cloneEffect), groundEffect.name, groundEffect.position));
	} else {
		setGroundEffectToEdit(undefined);
	}
}

export function resetGroundEffectEditor(): void {
	editedName.set(DEFAULT_GROUND_EFFECT_EDITOR.name);
	editedEffects.set([]);
	selectedLaunchSiteName.set(DEFAULT_GROUND_EFFECT_EDITOR.launchSiteName);
	selectedGroundEffectName.set(DEFAULT_GROUND_EFFECT_EDITOR.selectedName);
	selectedEffectIndex.set(DEFAULT_GROUND_EFFECT_EDITOR.selectedEffectIndex);
	addEffectTypeIndex.set(DEFAULT_GROUND_EFFECT_EDITOR.addEffectTypeIndex);
	isEffectDeleteMode.set(DEFAULT_GROUND_EFFECT_EDITOR.isEffectDeleteMode);
	setGroundEffectToEdit(undefined);
}

export function isGroundEffectEditorDirty(): boolean {
	const currentName = editedName.get().trim();
	const currentEffects = editedEffects.get();
	const currentSite = selectedLaunchSiteName.get();

	if (!currentName) {
		return currentEffects.length > DEFAULT_GROUND_EFFECT_EDITOR.effects.length || currentSite !== DEFAULT_GROUND_EFFECT_EDITOR.launchSiteName;
	}

	const saved = getGroundEffectMap().get(currentName);
	if (!saved) {
		return true;
	}

	if (saved.position !== currentSite) {
		return true;
	}

	const currentData = currentEffects.map(effect => effect.getDirtyCheckData());
	const savedData = saved.effects.map(effect => effect.getDirtyCheckData());
	return !deepEqual(currentData, savedData);
}

function resetEditor(): void {
	resetGroundEffectEditor();
}

function loadSelectedGroundEffect(index: number): void {
	const entry = definedGroundEffects.get()[index];
	if (!entry) {
		return;
	}

	selectedGroundEffectName.set(entry.name);
	selectedEffectIndex.set(undefined);
	editedName.set(entry.name);
	editedEffects.set(entry.effects.map(cloneEffect));
	selectedLaunchSiteName.set(entry.position);
	setGroundEffectToEdit(cloneGroundEffect(entry));
}

function addOrUpdateGroundEffect(): void {
	if (!validateGroundEffectEditor()) return;

	const trimmedName = editedName.get().trim();
	const nextName = trimmedName || getFallbackName();
	const positionName = selectedLaunchSiteName.get();
	const nextEffects = editedEffects.get().map(effect => {
		const cloned = cloneEffect(effect);
		if (cloned instanceof EmitterEffect) {
			cloned.position = positionName;
		}
		if (cloned instanceof SequenceProducingEffect) {
			cloned.launchSite = positionName;
		}
		return cloned;
	});
	const nextEntry = new GroundEffect(nextEffects, nextName, positionName);
	const updated = [...getGroundEffectList()];
	let existingIndex = -1;
	for (let index = 0; index < updated.length; index++) {
		if (updated[index].name === nextName) {
			existingIndex = index;
			break;
		}
	}

	if (existingIndex >= 0) {
		updated[existingIndex] = nextEntry;
	}
	else {
		updated.push(nextEntry);
	}

	setGroundEffectList(updated.map(cloneGroundEffect));
	selectedGroundEffectName.set(nextName);
	setGroundEffectToEdit(cloneGroundEffect(nextEntry));
	editedName.set(nextName);
}

function updateEditedEffects(nextEffects: Effect[]): void {
	editedEffects.set(nextEffects);
	syncEditorToEdit();
}

function appendEditedEffect(effect: Effect): void {
	const nextEffects = [...editedEffects.get(), effect];
	updateEditedEffects(nextEffects);
	selectedEffectIndex.set(nextEffects.length - 1);
}

function openEffectEditorForSelection(effect: Effect, index: number): void {
	selectedEffectIndex.set(index);
	openEffectEditorWindowForEffect(effect, updatedEffect => {
		// Rows can be deleted while the window is open, so the edited effect is looked up again when it is saved.
		const nextEffects = [...editedEffects.get()];
		const currentIndex = nextEffects.indexOf(effect);
		if (currentIndex < 0) {
			appendEditedEffect(updatedEffect);
			return;
		}

		nextEffects[currentIndex] = updatedEffect;
		updateEditedEffects(nextEffects);
		selectedEffectIndex.set(currentIndex);
	});
}

// A cascading delete clears references in the edited support effect; show the result in the editor.
onUnsavedEditorStateChanged(() => {
	const edited = getGroundEffectToEdit();
	if (!edited) {
		return;
	}

	if (selectedLaunchSiteName.get() !== edited.position) {
		selectedLaunchSiteName.set(edited.position);
	}

	const currentData = editedEffects.get().map(effect => effect.getDirtyCheckData());
	const nextData = edited.effects.map(effect => effect.getDirtyCheckData());
	if (deepEqual(currentData, nextData)) {
		return;
	}

	editedEffects.set(edited.effects.map(cloneEffect));
	selectedEffectIndex.set(undefined);
});

function onAddEffectTypeChange(index: number): void {
	if (index === 0) {
		return;
	}

	addEffectTypeIndex.set(index);
	const effectType = addEffectTypes[index - 1];
	if (!effectType) {
		addEffectTypeIndex.set(0);
		return;
	}

	selectedEffectIndex.set(undefined);
	openEffectEditorWindowForType(effectType, newEffect => {
		appendEditedEffect(newEffect);
	});
	addEffectTypeIndex.set(0);
}

function deleteSelectedGroundEffect(): void {
	const groundEffectName = selectedGroundEffectName.get();
	if (groundEffectName === undefined) {
		return;
	}

	const ge = definedGroundEffects.get()[findIndexByName(definedGroundEffects.get(), groundEffectName)];
	if (!ge) {
		selectedGroundEffectName.set(undefined);
		return;
	}

	const usages = findUsages({ kind: ReferenceKind.GroundEffect, name: ge.name });

	const doDelete = () => {
		const updated = definedGroundEffects.get().filter(entry => entry.name !== groundEffectName);
		setGroundEffectList(updated.map(cloneGroundEffect));
		resetEditor();
	};

	if (usages.length > 0) {
		openUsageWarningWindow(
			`Support effect "${ge.name}"`,
			usages,
			doDelete,
			() => {
				removeUsages({ kind: ReferenceKind.GroundEffect, name: ge.name });
				doDelete();
			}
		);
		return;
	}

	doDelete();
}

function onDeleteEffectClick(): void {
	isEffectDeleteMode.set(!isEffectDeleteMode.get());
}

function deleteEditedEffectAt(index: number): void {
	updateEditedEffects(editedEffects.get().filter((_, effectIndex) => effectIndex !== index));
	selectedEffectIndex.set(undefined);
}

export function createGroundEffectsTab() {
	const currentEdit = getGroundEffectToEdit();
	if (currentEdit) {
		editedName.set(currentEdit.name);
		editedEffects.set(currentEdit.effects.map(cloneEffect));
		selectedLaunchSiteName.set(currentEdit.position);
	}

	return [
		flexible({
			direction: LayoutDirection.Horizontal,
			content: [
				groupbox({
					text: "Support Effects Editor",
					content: [
						flexible({
							direction: LayoutDirection.Horizontal,
							content: [
								box({
									width: 350,
									height: 290,
									padding: 6,
									text: "Current Support Effect",
									content: flexible({
										direction: LayoutDirection.Vertical,
										content: [
											label({ text: "Name" }),
											textbox({
												text: editedName,
												onChange: value => {
													editedName.set(value);
													syncEditorToEdit();
												},
												width: 260,
												maxLength: 64
											}),
											label({ text: "Launch Site" }),
											dropdown({
												items: compute(launchSitesRevision, selectedLaunchSiteName, () =>
													launchSiteDropdownItems(launchSites.map(site => site.name), selectedLaunchSiteName.get())),
												selectedIndex: compute(launchSitesRevision, selectedLaunchSiteName, () =>
													launchSiteDropdownIndex(launchSites.map(site => site.name), selectedLaunchSiteName.get())),
												onChange: index => {
													selectedLaunchSiteName.set(launchSiteDropdownSelection(launchSites.map(site => site.name), selectedLaunchSiteName.get(), index));
													syncEditorToEdit();
												},
												autoDisable: "never"
											}),
											label({ text: "Effects" }),
											label({ text: "Add Effect" }),
											dropdown({
												items: getAddEffectTypeLabels(),
												selectedIndex: addEffectTypeIndex,
												onChange: index => onAddEffectTypeChange(index),
												autoDisable: "never"
											}),
											listview({
												items: compute(editedEffects, isEffectDeleteMode, (effects, deleteMode) => effects.map((effect, index) => {
													const indexText = `${index + 1}`;
													const typeText = effect.type;
													if (!deleteMode) {
														return [indexText, typeText, effect.GetSpriteString()];
													}

													return [`{RED}${indexText}`, `{RED}${typeText}`];
												})),
												columns: [
													{ header: "#", width: "1w" },
													{ header: "Effect", width: "2w" },
													{ header: "Icon", width: "2w" }
												],
												width: "1w",
												height: 90,
												canSelect: true,
												selectedCell: compute(selectedEffectIndex, index => index === undefined ? null : { row: index, column: 0 }),
												onClick: row => {
													const effect = editedEffects.get()[row];
													if (!effect) {
														return;
													}

													if (isEffectDeleteMode.get()) {
														deleteEditedEffectAt(row);
														return;
													}

													openEffectEditorForSelection(effect, row);
												}
											}),
											flexible({
												direction: LayoutDirection.Horizontal,
												content: [
													colouredButton({
														text: compute(isEffectDeleteMode, enabled => enabled ? "Delete Mode: {RED}ON" : "Delete Mode: OFF"),
														width: 115, height: 22,
														colour: Colour.LightBrown, colourDark: Colour.SaturatedBrown, colourLight: Colour.SaturatedBrownLight,
														pressed: isEffectDeleteMode, onClick: onDeleteEffectClick
													}),
													label({ text: "", width: "1w" }),
													colouredButton({
														text: "{WHITE}Test Support Effect",
														width: 115, height: 22,
														colour: Colour.LightOrange, colourDark: Colour.DarkOrange, colourLight: Colour.OrangeLight,
														onClick: onTestGroundEffectButtonClick
															}),
															colouredButton({
																text: "{RED}Stop", width: 40, height: 22,
																colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White, onClick: onStopClick
													})
												]
											}),
											flexible({
												direction: LayoutDirection.Horizontal,
												content: [
													colouredButton({
														text: "{WHITE}Add Support Effect",
														width: 110, height: 22,
														colour: Colour.SaturatedGreen, colourDark: Colour.GrassGreenDark, colourLight: Colour.BrightGreen,
														onClick: addOrUpdateGroundEffect
													}),
													colouredButton({
														text: "{WHITE}New",
														width: 50, height: 22,
														colour: Colour.LightBlue, colourDark: Colour.DarkBlue, colourLight: Colour.IcyBlue,
														onClick: () => confirmDiscardChanges(isGroundEffectEditorDirty, resetEditor)
													}),
													colouredButton({
														text: "{WHITE}Delete S.E.",
														width: 90, height: 22,
														colour: Colour.SaturatedRed, colourDark: Colour.BordeauxRedDark, colourLight: Colour.BrightRed,
														onClick: deleteSelectedGroundEffect
													}),
													label({ text: "", width: "1w" }),
													colouredButton({
														text: "{BLACK}Debugger", width: 70, height: 22,
														colour: Colour.Yellow, colourDark: Colour.DarkYellow, colourLight: Colour.BrightYellow, onClick: openDebuggerWindow
													})
												]
											})
										]
									})
								}),
								box({
									width: "1w",
									height: "1w",
									padding: 6,
									text: "Defined Support Effects",
									content: flexible({
										direction: LayoutDirection.Vertical,
										content: [
											textbox({
												text: groundEffectsSearch,
												onChange: value => groundEffectsSearch.set(value),
												width: "1w",
												maxLength: 64
											}),
											listview({
												items: compute(filteredGroundEffects, effects => effects.map(e => [e.name, e.GetSpriteString()])),
												columns: [
													{ header: "Name", width: "3w" },
													{ header: "Icons", width: "2w" }
												],
												width: "1w",
												height: "1w",
												canSelect: true,
												selectedCell: compute(selectedGroundEffectName, filteredGroundEffects, (name, effects) => {
													const row = findIndexByName(effects, name);
													return row >= 0 ? { row, column: 0 } : null;
												}),
												onClick: row => {
													const effect = filteredGroundEffects.get()[row];
													if (!effect) return;
													const fullIndex = definedGroundEffects.get().findIndex(e => e.name === effect.name);
													if (fullIndex >= 0) confirmDiscardChanges(isGroundEffectEditorDirty, () => loadSelectedGroundEffect(fullIndex));
												}
											})
										]
									})
								})
							]
						})
					]
				})
			]
		})
	];
}