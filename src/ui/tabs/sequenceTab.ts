import { store, compute, OpenWindow, LayoutDirection, label, textbox, listview, flexible, dropdown, groupbox, box, Colour } from "openrct2-flexui";
import { LoadFireworks, Play, Stop } from "../../fireworks/fireworksEffectsPlayer";
import { ResetCounts } from "../../fireworks/particleSpawner";
import { getEditSequence, setEditSequence, resolveSequence, getSequenceList, getSequenceMap, setSequenceList, getShellList, getGroundEffectList, effectTick, fireworkEffectsActive, definedSequences } from "../../fireworks/persistent";
import { Shell, GroundEffect } from "../../fireworks/structures/Firework";
import { Sequence, SequenceEntry, SequenceItemType } from "../../fireworks/structures/Sequence";
import { findUsages, removeUsages, buildValidationContext, formatValidationIssues, onUnsavedEditorStateChanged, ValidationIssue } from "../../fireworks/usageChecker";
import { referenceTo } from "../../fireworks/structures/Reference";
import { openDebuggerWindow } from "../debuggerWindow";
import { openUsageWarningWindow } from "../usageWarningWindow";
import { getMainWindowPosition } from "../windowState";
import { makePopupGroupSwitchable, openPopupWindow } from "../popupWindows";
import { beginPaletteTestUntilIdle } from "../../fireworks/testPaletteMode";
import { colouredButton } from "../ColouredButton";
import { SerializedSequenceEditorState } from "../../fireworks/parkStorage";
import { confirmDiscardChanges } from "../discardChangesWindow";
import { cloneSequence } from "../../fireworks/cloneHelpers";
import { applySortOrder, createSortOrderStore, sortToggleButton } from "../sortToggleButton";
import { deepEqual } from "../../fireworks/helpers";
import { addSequenceEntryAfterIndex, addSequenceEntryAt, deleteSequenceEntry, SequenceEntryEditorOptions } from "../SequenceEditor/sequenceEntryEditor";
import { createCompactSequenceRows, createExpandedSequenceRows, flattenSequenceEntriesWithParents } from "../SequenceEditor/sequenceEntryRows";
import { entryEditDelayText, entryEditDraft, entryEditIndexText, entryEditItemLabel, entryEditTimeText, getEntryEditorParkData, hasLastUsedItem, resetEntryEditor as resetEntryDraft, selectEntry, selectLastUsedItem, setEntryEditorFromParkData } from "../SequenceEditor/sequenceEntryEditorModel";
import { openSequenceEntryOverridesPopup } from "../SequenceEditor/sequenceEntryOverrides";
import { findIndexByName, nextFreeName } from "../../fireworks/naming";

/** Group for the sequence tab's "add item" pickers: only one open at a time, opening another switches to it. */
const SEQUENCE_PICKER_GROUP = "sequence-picker";
makePopupGroupSwitchable(SEQUENCE_PICKER_GROUP);

const DEFAULT_SEQUENCE_EDITOR = {
    name: "",
    items: [] as SequenceEntry[],
    selectedName: undefined as string | undefined,
    selectedEntryIndex: undefined as number | undefined,
    selectedExpandedIndex: undefined as number | undefined,
    isDeleteMode: false,
    lockOnTime: false,
    isExpandedView: false
};

// Name of the defined sequence the editor was loaded from or last saved as.
const selectedSequenceName = store<string | undefined>(DEFAULT_SEQUENCE_EDITOR.selectedName);
const editedSequenceName = store(DEFAULT_SEQUENCE_EDITOR.name);
const editedSequenceItems = store<SequenceEntry[]>(DEFAULT_SEQUENCE_EDITOR.items);
const lockOnTime = store(DEFAULT_SEQUENCE_EDITOR.lockOnTime); // false = lock delay mode, true = lock time mode
const isDeleteMode = store(DEFAULT_SEQUENCE_EDITOR.isDeleteMode);
const isExpandedView = store(DEFAULT_SEQUENCE_EDITOR.isExpandedView);
const playingRelTick = store(-1); // -1 = not playing; >=0 = ticks since test started
const selectedEntryIndex = store<number | undefined>(DEFAULT_SEQUENCE_EDITOR.selectedEntryIndex);
const selectedExpandedIndex = store<number | undefined>(DEFAULT_SEQUENCE_EDITOR.selectedExpandedIndex);
const playStartRow = store<number>(0); // 0-based index of the first item being played
const isPlaying = compute(playingRelTick, tick => tick >= 0);
let playTickSubscription: { dispose(): void } | undefined;
const sequencesSearch = store("");
const filteredSequences = compute(sequencesSearch, definedSequences, () => {
    const query = sequencesSearch.get().trim().toLowerCase();
    const all = definedSequences.get();
    return query ? all.filter(sequence => sequence.name.trim().toLowerCase().indexOf(query) === 0) : all;
});
const textColourNormal = "{PALEGOLD}";
const textColour2Normal = "{WHITE}";
const textColourPlaying = "{GREY}";

function syncEditorItems(): void {
    editedSequenceItems.set([...(getEditSequence()?.items ?? [])]);
}

function resetEntryEditor(): void {
    resetEntryDraft();
}

// A cascading delete removes entries and clears overrides in the edited sequence; show the result in the list.
onUnsavedEditorStateChanged(() => {
    const itemCount = getEditSequence()?.items.length ?? 0;
    if (itemCount !== editedSequenceItems.get().length) {
        selectedEntryIndex.set(undefined);
        selectedExpandedIndex.set(undefined);
    }
    syncEditorItems();
});

function lookupSavedSequence(name: string): Sequence | undefined {
    return getSequenceMap().get(name);
}

/** Whether adding the named sequence as an entry would make the edited sequence contain itself, under its loaded name or the one in the name box. */
function wouldContainEditedSequence(subSequenceName: string): boolean {
    const ownNames = [(getEditSequence()?.name ?? "").trim(), editedSequenceName.get().trim()];
    return ownNames.some(ownName => Sequence.reaches(subSequenceName, ownName, lookupSavedSequence));
}

function showContainsEditedSequenceError(subSequenceName: string): void {
    showError("Invalid entry", `Sequence "${subSequenceName.trim()}" is or contains the sequence being edited, so it cannot be added to it.`);
}

function addEntryFromDraft(add: (options: SequenceEntryEditorOptions) => void): void {
    const itemName = entryEditDraft.itemName;
    if (itemName && entryEditDraft.itemType === SequenceItemType.Sequence && wouldContainEditedSequence(itemName)) {
        showContainsEditedSequenceError(itemName);
        return;
    }
    add(getSequenceEntryEditorOptions());
}

function onSameAsLastClick(): void {
    const itemName = entryEditDraft.lastUsedItemName;
    if (itemName && entryEditDraft.lastUsedItemType === SequenceItemType.Sequence && wouldContainEditedSequence(itemName)) {
        showContainsEditedSequenceError(itemName);
        return;
    }
    selectLastUsedItem();
}

export function getSequenceEditorState(): SerializedSequenceEditorState {
    const sequence = getEditSequence();
    return {
        sequence: sequence ? { ...sequence.toParkData(), name: editedSequenceName.get() } : undefined,
        lockOnTime: lockOnTime.get(),
        ...getEntryEditorParkData(),
        isDeleteMode: isDeleteMode.get(),
        isExpandedView: isExpandedView.get()
    };
}

export function restoreSequenceEditorState(state?: SerializedSequenceEditorState): void {
    if (!state) {
        resetSequenceEditor();
        return;
    }
    const sequence = Sequence.fromParkData(state.sequence);
    sequence.recalculateCumulativeTimes(0, resolveSequence);
    setEditSequence(sequence);
    editedSequenceName.set(sequence.name);
    selectedSequenceName.set(undefined);
    selectedEntryIndex.set(undefined);
    selectedExpandedIndex.set(undefined);
    syncEditorItems();
    lockOnTime.set(typeof state.lockOnTime === "boolean" ? state.lockOnTime : false);
    setEntryEditorFromParkData(state);
    isDeleteMode.set(typeof state.isDeleteMode === "boolean" ? state.isDeleteMode : false);
    isExpandedView.set(typeof state.isExpandedView === "boolean" ? state.isExpandedView : false);
}

export function resetSequenceEditor(): void {
    setEditSequence(new Sequence(""));
    editedSequenceName.set("");
    selectedSequenceName.set(undefined);
    selectedEntryIndex.set(undefined);
    selectedExpandedIndex.set(undefined);
    isDeleteMode.set(false);
    lockOnTime.set(false);
    isExpandedView.set(false);
    syncEditorItems();
    resetEntryEditor();
}

export function isSequenceEditorDirty(): boolean {
    const currentName = editedSequenceName.get().trim();
    const currentItems = getEditSequence()?.items ?? [];
    if (!currentName) return currentItems.length > 0;
    const saved = resolveSequence(currentName);
    if (!saved) return true;
    const comparable = (entry: SequenceEntry) => ({
        itemName: entry.itemName,
        itemType: entry.itemType,
        timeTillLight: entry.timeTillLight,
        nextItemAfterEnd: entry.nextItemAfterEnd,
        positionOverride: entry.positionOverride,
        colourOverrideMode: entry.colourOverrideMode,
        colourOverrideSequenceName: entry.colourOverrideSequenceName,
        colourOverrides: entry.colourOverrides
    });
    return !deepEqual(currentItems.map(comparable), saved.items.map(comparable));
}

function loadSelectedSequence(index: number): void {
    const seq = definedSequences.get()[index];
    if (!seq) {
        return;
    }
    selectedSequenceName.set(seq.name);
    editedSequenceName.set(seq.name);
    const editSeq = cloneSequence(seq);
    editSeq.recalculateCumulativeTimes(0, resolveSequence);
    setEditSequence(editSeq);
    syncEditorItems();
    selectedEntryIndex.set(undefined);
    resetEntryEditor();
}

// ---- Error display ----

function showError(title: string, message: string): void {
    if (typeof ui !== "undefined" && typeof ui.showError === "function") {
        ui.showError(title, message);
    }
    else {
        console.log(`Error [${title}]: ${message}`);
    }
}

// ---- Sequence CRUD ----

function validateSequenceEditor(): boolean {
    if (getEditSequence()!.items.length === 0) {
        showError("Invalid sequence", "A sequence must have at least one item.");
        return false;
    }
    return true;
}

function addOrUpdateSequence(): void {
    if (!validateSequenceEditor()) return;
    const seq = getEditSequence()!;
    const trimmedName = editedSequenceName.get().trim();
    const nextName = trimmedName || nextFreeName("Sequence", definedSequences.get().map(sequence => sequence.name));
    const selfContainingEntry = seq.findSelfContainingEntry([nextName], lookupSavedSequence);
    if (selfContainingEntry !== undefined) {
        showError("Invalid sequence", selfContainingEntry === nextName
            ? `Sequence "${nextName}" cannot contain itself.`
            : `Sequence "${nextName}" cannot contain "${selfContainingEntry}", because that sequence contains "${nextName}".`);
        return;
    }
    seq.name = nextName;
    const nextSeq = cloneSequence(seq);
    const updated = getSequenceList().map(cloneSequence);
    let existingIndex = -1;
    for (let i = 0; i < updated.length; i++) {
        if (updated[i].name === nextName) {
            existingIndex = i;
            break;
        }
    }
    if (existingIndex >= 0) {
        updated[existingIndex] = nextSeq;
    }
    else {
        updated.push(nextSeq);
    }
    setSequenceList(updated.map(cloneSequence));
    selectedSequenceName.set(nextName);
    editedSequenceName.set(nextName);
}

function deleteSelectedSequence(): void {
    const sequenceName = selectedSequenceName.get();
    if (sequenceName === undefined) {
        return;
    }

    const seq = definedSequences.get()[findIndexByName(definedSequences.get(), sequenceName)];
    if (!seq) {
        selectedSequenceName.set(undefined);
        return;
    }

    const usages = findUsages(referenceTo("sequence", seq.name));

    const doDelete = () => {
        const updated = getSequenceList().filter(entry => entry.name !== sequenceName).map(cloneSequence);
        setSequenceList(updated.map(cloneSequence));
        resetSequenceEditor();
    };

    if (usages.length > 0) {
        openUsageWarningWindow(
            `Sequence "${seq.name}"`,
            usages,
            doDelete,
            () => {
                removeUsages(referenceTo("sequence", seq.name));
                doDelete();
            }
        );
        return;
    }

    openConfirmDeleteWindow(`Sequence "${seq.name}"`, doDelete);
}

function openConfirmDeleteWindow(itemLabel: string, onConfirm: () => void): void {
    if (typeof ui === "undefined") {
        onConfirm();
        return;
    }

    let handle: OpenWindow | undefined;

    const mainPos = getMainWindowPosition();
    const position = mainPos
        ? { x: mainPos.x + 40, y: mainPos.y + 40 }
        : "center" as const;

    handle = openPopupWindow("sequence-delete-confirm", {
        title: "Delete Sequence",
        width: 300,
        height: 90,
        padding: 8,
        position,
        colours: [Colour.BordeauxRedDark, Colour.Grey],
        direction: LayoutDirection.Vertical,
        content: [
            flexible({
                direction: LayoutDirection.Vertical,
                content: [
                    label({ text: `{WHITE}Are you sure you want to delete\n${itemLabel}?`, height: 30 }),
                    flexible({
                        direction: LayoutDirection.Horizontal,
                        content: [
                            label({ text: "", width: "1w" }),
                            colouredButton({
                                text: "{WHITE}Yes",
                                width: 80,
                                height: 22,
                                colour: Colour.SaturatedRed,
                                colourDark: Colour.BordeauxRedDark,
                                colourLight: Colour.BrightRed,
                                onClick: () => {
                                    handle?.close();
                                    onConfirm();
                                }
                            }),
                            label({ text: "", width: "1w" }),
                            colouredButton({
                                text: "Cancel",
                                width: 80,
                                height: 22,
                                colour: Colour.Grey,
                                colourDark: Colour.Black,
                                colourLight: Colour.White,
                                onClick: () => handle?.close()
                            }),
                            label({ text: "", width: "1w" })
                        ]
                    })
                ]
            }),

        ]
    });
}

// ---- Test sequence ----

function onPlayFromIndexClick(requestedStartRow?: number): void {
    if (!validateSequenceEditor()) return;
    const seq = getEditSequence()!;
    const startRow = requestedStartRow ?? selectedEntryIndex.get();

    // Validate all named references before playing
    const ctx = buildValidationContext();
    const issues: ValidationIssue[] = [];
    if (!seq.isValid(ctx, issues, `Sequence "${seq.name}"`)) {
        showError("Invalid sequence", formatValidationIssues(issues));
        return;
    }

    if (startRow === undefined) {
        showError("Invalid selection", "Select a row in the sequence list to play from.");
        return;
    }
    if (seq.items.length === 0 || startRow >= seq.items.length) {
        showError("Invalid selection", "The selected row is out of range.");
        return;
    }

    endPlayingState();
    textColour.set(textColourPlaying);
    textColour2.set(textColourPlaying);
    const startTick = effectTick;
    const seqToTest = cloneSequence(seq);
    seqToTest.items = seqToTest.items.slice(startRow);
    if (startRow > 0 && seqToTest.items.length > 0) {
        seqToTest.items[0].timeTillLight = 0;
    }
    seqToTest.recalculateCumulativeTimes(startTick, resolveSequence);
    LoadFireworks(seqToTest);
    ResetCounts();
    Play(true);
    playStartRow.set(startRow);
    playingRelTick.set(0);
    const maxTime = seqToTest.items.reduce(
        (max, e) => Math.max(max, e.cumulativeTimeTillLight - startTick), 0
    );
    beginPaletteTestUntilIdle();
    playTickSubscription = context.subscribe("interval.tick", () => {
        const relTick = effectTick - startTick;
        // Playback stopped from anywhere (another tab, the debugger) ends the playing state as well.
        if (!fireworkEffectsActive || relTick > maxTime + 80) {
            endPlayingState();
            return;
        }
        playingRelTick.set(relTick);
    });
}

function endPlayingState(): void {
    if (playTickSubscription) {
        playTickSubscription.dispose();
        playTickSubscription = undefined;
    }
    playingRelTick.set(-1);
    textColour.set(textColourNormal);
    textColour2.set(textColour2Normal);
}

/** Called when the fireworks editor window closes. */
export function onSequenceEditorClosed(): void {
    endPlayingState();
}

function onPlaySequenceClick(): void {
    onPlayFromIndexClick(0);
}

function onStopClick(): void {
    Stop();
    endPlayingState();
}

// ---- Item picker windows ----

function openShellPickerWindow(onSelect: (shell: Shell) => void): void {
    const search = store("");
    const newestFirst = createSortOrderStore();
    const filteredShells = compute(search, newestFirst, (query, reversed) => {
        const q = query.trim().toLowerCase();
        const filtered = getShellList().filter(s => {
            const name = s.name.trim();
            if (!name) return false;
            if (!q) return true;
            return name.toLowerCase().indexOf(q) === 0;
        });
        return applySortOrder(filtered, reversed);
    });
    let handle: OpenWindow | undefined;
    const mainPos = getMainWindowPosition();
    const position = mainPos ? { x: mainPos.x + 20, y: mainPos.y + 20 } : "center" as const;
    handle = openPopupWindow("sequence-select-shell", {
        title: "Select Shell for Sequence",
        width: 300,
        height: 250,
        padding: 8,
        position,
        direction: LayoutDirection.Vertical,
        content: [
            label({ text: "Search by prefix" }),
            flexible({
                direction: LayoutDirection.Horizontal,
                content: [
                    textbox({ text: search, onChange: v => search.set(v), width: 160, maxLength: 64 }),
                    sortToggleButton(newestFirst)
                ]
            }),
            listview({
                items: compute(filteredShells, shells => shells.map(s => [s.name, s.GetSpriteString()])),
                columns: [{ header: "Name", width: "1w" },
                { header: "Icons", width: "1w" }
                ],
                width: 260,
                height: 150,
                canSelect: true,
                onClick: row => {
                    const selected = filteredShells.get()[row];
                    if (!selected) return;
                    onSelect(selected);
                    handle?.close();
                }
            }),
            colouredButton({ text: "Close", width: 70, height: 22, colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White, onClick: () => handle?.close() })
        ]
    }, SEQUENCE_PICKER_GROUP);
}

function openGroundEffectPickerWindow(onSelect: (ge: GroundEffect) => void): void {
    const search = store("");
    const newestFirst = createSortOrderStore();
    const filteredEffects = compute(search, newestFirst, (query, reversed) => {
        const q = query.trim().toLowerCase();
        const filtered = getGroundEffectList().filter(ge => {
            const name = ge.name.trim();
            if (!name) return false;
            if (!q) return true;
            return name.toLowerCase().indexOf(q) === 0;
        });
        return applySortOrder(filtered, reversed);
    });
    let handle: OpenWindow | undefined;
    const mainPos = getMainWindowPosition();
    const position = mainPos ? { x: mainPos.x + 20, y: mainPos.y + 20 } : "center" as const;
    handle = openPopupWindow("sequence-select-ground-effect", {
        title: "Select Support Effect for Sequence",
        width: 300,
        height: 250,
        padding: 8,
        position,
        direction: LayoutDirection.Vertical,
        content: [
            label({ text: "Search by prefix" }),
            flexible({
                direction: LayoutDirection.Horizontal,
                content: [
                    textbox({ text: search, onChange: v => search.set(v), width: 160, maxLength: 64 }),
                    sortToggleButton(newestFirst)
                ]
            }),
            listview({
                items: compute(filteredEffects, effects => effects.map(ge => [ge.name, ge.GetSpriteString()])),
                columns: [{ header: "Name", width: "1w" },
                { header: "Icons", width: "1w" }
                ],
                width: 260,
                height: 150,
                canSelect: true,
                onClick: row => {
                    const selected = filteredEffects.get()[row];
                    if (!selected) return;
                    onSelect(selected);
                    handle?.close();
                }
            }),
            colouredButton({ text: "Close", width: 70, height: 22, colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White, onClick: () => handle?.close() })
        ]
    }, SEQUENCE_PICKER_GROUP);
}

function openSequencePickerWindow(onSelect: (seqName: string, nextItemAfterEnd: boolean) => void): void {
    const search = store("");
    const newestFirst = createSortOrderStore();
    const nextItemAfterEndIndex = store(1); // 0 = Start of sequence, 1 = End of sequence
    const nextAfterOptions = ["Start of sequence", "End of sequence"];
    const selectedIndex = store<number | undefined>(undefined);
    const filteredSequences = compute(search, newestFirst, (query, reversed) => {
        const q = query.trim().toLowerCase();
        const filtered = getSequenceList().filter(s => {
            const name = s.name.trim();
            if (!name) return false;
            if (wouldContainEditedSequence(name)) return false; // avoid circular references
            if (!q) return true;
            return name.toLowerCase().indexOf(q) === 0;
        });
        return applySortOrder(filtered, reversed);
    });
    let handle: OpenWindow | undefined;
    const mainPos = getMainWindowPosition();
    const position = mainPos ? { x: mainPos.x + 20, y: mainPos.y + 20 } : "center" as const;
    handle = openPopupWindow("sequence-select-sequence", {
        title: "Select Sequence For Sequence",
        width: 320,
        height: 270,
        padding: 8,
        position,
        direction: LayoutDirection.Vertical,
        content: [
            label({ text: "Search by prefix" }),
            flexible({
                direction: LayoutDirection.Horizontal,
                content: [
                    textbox({ text: search, onChange: v => search.set(v), width: 180, maxLength: 64 }),
                    sortToggleButton(newestFirst)
                ]
            }),
            listview({
                items: compute(filteredSequences, seqs => seqs.map(s => [s.name, `${s.items.length}`])),
                columns: [
                    { header: "Name", width: "2w" },
                    { header: "Items", width: "1w" }
                ],
                width: 292,
                height: 150,
                canSelect: true,
                selectedCell: compute(selectedIndex, idx => idx === undefined ? null : { row: idx, column: 0 }),
                onClick: row => {
                    const selected = filteredSequences.get()[row];
                    if (!selected) return;
                    selectedIndex.set(row);
                }
            }),
            flexible({
                direction: LayoutDirection.Horizontal,
                height: 16,
                content: [
                    label({ text: "Fire next item after:", width: "1w" }),
                    dropdown({
                        items: nextAfterOptions,
                        selectedIndex: nextItemAfterEndIndex,
                        onChange: i => nextItemAfterEndIndex.set(i),
                        autoDisable: "never",
                        width: 160
                    })
                ]
            }),
            flexible({
                direction: LayoutDirection.Horizontal,
                content: [label({ text: "", width: "1w" }),
                    colouredButton({ text: "Close", width: 70, height: 22, colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White, onClick: () => handle?.close() }),
                    label({ text: "", width: "1w" }),
                    colouredButton({
                        text: "{WHITE}Select", width: 70, height: 22,
                        colour: Colour.SaturatedGreen, colourDark: Colour.GrassGreenDark, colourLight: Colour.BrightGreen,
                        disabled: compute(selectedIndex, idx => idx === undefined),
                        onClick: () => {
                            const selected = selectedIndex.get();
                            const seq = selected === undefined ? undefined : filteredSequences.get()[selected];
                            if (!seq) return;
                            onSelect(seq.name.trim(), nextItemAfterEndIndex.get() === 1);
                            handle?.close();
                        }
                    }),
                    label({ text: "", width: "1w" })
                ]
            })
        ]
    }, SEQUENCE_PICKER_GROUP);
}

// ---- Dynamic "Add after" button label ----

const addAfterButtonLabel = compute(
    entryEditDelayText,
    entryEditIndexText,
    editedSequenceItems,
    (delayText, indexText, items) => {
        const delayDisplay = delayText.trim() || "0";
        const trimmedIndex = indexText.trim();
        const parsedIndex = trimmedIndex ? parseInt(trimmedIndex, 10) : NaN;
        const indexIsValid = isFinite(parsedIndex) && parsedIndex >= 1 && parsedIndex <= items.length;
        return `Add ${delayDisplay} after ${indexIsValid ? String(parsedIndex) : "last"}`;
    }
);

function getSequenceEntryEditorOptions(): SequenceEntryEditorOptions {
    return {
        itemName: entryEditDraft.itemName,
        itemType: entryEditDraft.itemType,
        nextItemAfterEnd: entryEditDraft.nextItemAfterEnd,
        lockOnTime: lockOnTime.get(),
        timeText: entryEditTimeText.get(),
        delayText: entryEditDelayText.get(),
        indexText: entryEditIndexText.get(),
        syncItems: syncEditorItems,
        resetEntry: resetEntryEditor,
        showError
    };
}

// ---- Tab creation ----
const textColour = store("{PALEGOLD}");
const textColour2 = store("{WHITE}");

export function createSequenceTab() {
    const savedEdit = getEditSequence();
    if (savedEdit) {
        editedSequenceName.set(savedEdit.name);
        savedEdit.recalculateCumulativeTimes(0, resolveSequence);
    } else {
        setEditSequence(new Sequence(""));
    }
    syncEditorItems();

    return [
        groupbox({
            text: compute(textColour, c => `${c}Sequence Editor`),
            height: "1w",
            width: "1w",
            content: [
                flexible({
                    direction: LayoutDirection.Horizontal,
                    height: "1w",
                    width: "1w",
                    content: [
                        // ---- Left: vertical stack of two boxes ----
                        flexible({
                            direction: LayoutDirection.Vertical,
                            width: "1w",
                            height: "1w",
                            content: [
                                // "Sequence Entry" box (auto-height)
                                box({
                                    text: compute(textColour, c => `${c}Sequence Entry`),
                                    width: "1w",
                                    height: 80,
                                    padding: 6,
                                    content: flexible({
                                        direction: LayoutDirection.Horizontal,
                                        content: [
                                            flexible({
                                                direction: LayoutDirection.Vertical,
                                                width: "1w",
                                                content: [
                                                    // Labels row
                                                    flexible({
                                                        direction: LayoutDirection.Horizontal,
                                                        content: [
                                                            label({ text: compute(textColour, lockOnTime, (c, lock) => `${c}Time${lock ? " [L]" : ""}`), width: 80 }),
                                                            label({ text: "", width: 25 }),
                                                            label({ text: compute(textColour, lockOnTime, (c, lock) => `${c}Delay${!lock ? " [L]" : ""}`), width: 70 }),
                                                            label({ text: compute(textColour, c => `${c}Index`), width: 35 }),
                                                            label({ text: "", width: 100 }),
                                                            label({ text: compute(textColour, c => `${c}Item`), width: 35 }),

                                                        ]
                                                    }),
                                                    // Inputs + item label row
                                                    flexible({
                                                        direction: LayoutDirection.Horizontal,
                                                        content: [
                                                            textbox({ text: entryEditTimeText, onChange: v => entryEditTimeText.set(v), width: 80, maxLength: 32, disabled: isPlaying }),
                                                            label({ text: "", width: 25 }),
                                                            textbox({ text: entryEditDelayText, onChange: v => entryEditDelayText.set(v), width: 70, maxLength: 32, disabled: isPlaying }),
                                                            textbox({
                                                                text: entryEditIndexText, onChange: v => {
                                                                    entryEditIndexText.set(v);
                                                                    const parsed = parseInt(v.trim(), 10);
                                                                    if (isFinite(parsed) && parsed >= 1) {
                                                                        selectedEntryIndex.set(parsed - 1);
                                                                        selectedExpandedIndex.set(undefined);
                                                                    } else {
                                                                        selectedEntryIndex.set(undefined);
                                                                    }
                                                                }, width: 35, maxLength: 8, disabled: isPlaying
                                                            }),
                                                            label({ text: "", width: 100 }),
                                                            label({ text: compute(entryEditItemLabel, textColour, (n, c) => `${c}${n}`), width: "1w" }),// Picker buttons row
                                                        ]
                                                    }),
                                                    // Add buttons row
                                                    flexible({
                                                        direction: LayoutDirection.Horizontal,
                                                        content: [
                                                            colouredButton({
                                                                text: compute(textColour, c => `${c}Add at`), width: 85, height: 22,
                                                                colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple, disabled: isPlaying, onClick: () => addEntryFromDraft(addSequenceEntryAt)
                                                            }),
                                                            label({ text: compute(textColour, c => `${c}or`), width: 20 }),
                                                            colouredButton({
                                                                text: compute(addAfterButtonLabel, textColour, (l, c) => `${c}${l}`), width: 155, height: 22,
                                                                colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple, disabled: isPlaying, onClick: () => addEntryFromDraft(addSequenceEntryAfterIndex)
                                                            }),
                                                            label({ text: "", width: 52 }),
                                                            colouredButton({
                                                                text: compute(textColour, c => `${c}Same as Last`),
                                                                width: 100, height: 22,
                                                                colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                                disabled: compute(isPlaying, hasLastUsedItem, (playing, hasLast) => playing || !hasLast),
                                                                onClick: onSameAsLastClick
                                                            })
                                                            
                                                        ]
                                                    })
                                                ],
                                            }),

                                            flexible({
                                                direction: LayoutDirection.Vertical,
                                                content: [
                                                    colouredButton({
                                                        text: compute(textColour, c => `${c}Shell`),
                                                        width: 100, height: 17,
                                                        colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                        disabled: isPlaying,
                                                        onClick: () => openShellPickerWindow(s => {
                                                            const name = s.name.trim() || "[Unnamed]";
                                                            selectEntry(s.name.trim(), SequenceItemType.Shell, name, true);
                                                        })
                                                    }),
                                                    colouredButton({
                                                        text: compute(textColour, c => `${c}SupportEffect`),
                                                        width: 100, height: 17,
                                                        colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                        disabled: isPlaying,
                                                        onClick: () => openGroundEffectPickerWindow(ge => {
                                                            const name = ge.name.trim() || "[Unnamed]";
                                                            selectEntry(ge.name.trim(), SequenceItemType.GroundEffect, name, true);
                                                        })
                                                    }),
                                                    colouredButton({
                                                        text: compute(textColour, c => `${c}Sequence`),
                                                        width: 100, height: 17,
                                                        colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                        disabled: isPlaying,
                                                        onClick: () => openSequencePickerWindow((seqName, nextAfterEnd) => {
                                                            const name = seqName || "[Unnamed]";
                                                            selectEntry(seqName, SequenceItemType.Sequence, name, nextAfterEnd);
                                                        })
                                                    })
                                                ]
                                            }),
                                        ]
                                    })
                                }),
                                // "Current Sequence" box (fills remaining height)
                                box({
                                    text: compute(textColour, c => `${c}Current Sequence`),
                                    width: "1w",
                                    height: "1w",
                                    padding: 6,
                                    content: flexible({
                                        direction: LayoutDirection.Vertical,
                                        content: [
                                            flexible({
                                                direction: LayoutDirection.Horizontal,
                                                height: 22,
                                                content: [
                                                    label({ text: compute(textColour, c => `${c}Name`), width: 42 }),
                                                    textbox({
                                                        text: editedSequenceName,
                                                        onChange: v => editedSequenceName.set(v),
                                                        width: '1w',
                                                        maxLength: 64,
                                                        disabled: isPlaying
                                                    }),
                                                    colouredButton({
                                                        text: compute(textColour, c => `${c}Entry Overrides`),
                                                        width: 105,
                                                        height: 20,
                                                        colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                        disabled: isPlaying,
                                                        onClick: () => openSequenceEntryOverridesPopup({ selectedEntryIndex, editedItems: editedSequenceItems, isPlaying, textColour, syncItems: syncEditorItems })
                                                    })
                                                ]
                                            }),
                                            // Lock mode toggle buttons: "Lock:" [Time] [Delay]
                                            // Positioned to align with Time (x=38) and Delay (x=110) columns
                                            flexible({
                                                direction: LayoutDirection.Horizontal,
                                                height: 18,
                                                content: [
                                                    label({ text: compute(textColour, c => `${c}Lock:`), width: 38 }),
                                                    colouredButton({
                                                        text: compute(lockOnTime, textColour, (lock, c) => lock ? `{TOPAZ}Time` : `${c}Time`),
                                                        width: 72,
                                                        height: 18,
                                                        colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                        pressed: lockOnTime,
                                                        disabled: isPlaying,
                                                        onClick: () => lockOnTime.set(true)
                                                    }),
                                                    colouredButton({
                                                        text: compute(lockOnTime, textColour, (lock, c) => !lock ? `{TOPAZ}Delay` : `${c}Delay`),
                                                        width: 55,
                                                        height: 18,
                                                        colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                        pressed: compute(lockOnTime, v => !v),
                                                        disabled: isPlaying,
                                                        onClick: () => lockOnTime.set(false)
                                                    })
                                                ]
                                            }),
                                            // Sequence entries listview (fills remaining height)
                                            // Red in delete mode; blue for currently playing row; topaz for locked column
                                            listview({
                                                visibility: compute(isExpandedView, v => v ? "none" : "visible"),
                                                items: compute(editedSequenceItems, playingRelTick, isDeleteMode, playStartRow, lockOnTime,
                                                    (items, relativeTick, deleteMode, startRow, lockIsTime) => createCompactSequenceRows(items, {
                                                        relativeTick,
                                                        startRow,
                                                        deleteMode,
                                                        lockOnTime: lockIsTime
                                                    })),
                                                columns: [
                                                    { header: "", width: 14 },
                                                    { header: "{WHITE}#", width: 24 },
                                                    { header: "{WHITE}Time", width: 72 },
                                                    { header: "{WHITE}Delay", width: 55 },
                                                    { header: "{WHITE}Duration", width: 54 },
                                                    { header: "{WHITE}Name", width: "1w" },
                                                    { header: "{WHITE}Icons", width: 64 },
                                                    { header: "{WHITE}Type", width: 38 },
                                                    { header: "{WHITE}Launch Site", width: 80 },
                                                    { header: "{WHITE}Next after", width: 72 }
                                                ],
                                                height: "1w",
                                                canSelect: true,
                                                selectedCell: compute(selectedEntryIndex, i => i === undefined ? null : { row: i, column: 0 }),
                                                onClick: row => {
                                                    if (isPlaying.get()) return;
                                                    if (isDeleteMode.get()) {
                                                        deleteSequenceEntry(row, lockOnTime.get(), syncEditorItems);
                                                        selectedEntryIndex.set(undefined);
                                                        entryEditIndexText.set("");
                                                    } else {
                                                        selectedEntryIndex.set(row);
                                                        entryEditIndexText.set(String(row + 1));
                                                    }
                                                }
                                            }),
                                            // Expanded (flattened) listview — only fireworks, sorted by time
                                            listview({
                                                visibility: compute(isExpandedView, v => v ? "visible" : "none"),
                                                items: compute(editedSequenceItems, playingRelTick,
                                                    (items, relativeTick) => createExpandedSequenceRows(items, relativeTick)),
                                                columns: [
                                                    { header: "", width: 14 },
                                                    { header: "{WHITE}#", width: 24 },
                                                    { header: "{WHITE}Time", width: 72 },
                                                    { header: "{WHITE}Name", width: "1w" },
                                                    { header: "{WHITE}Icons", width: "1w" },
                                                    { header: "{WHITE}Type", width: 44 },
                                                    { header: "{WHITE}Launch Site", width: "1w" }
                                                ],
                                                height: "1w",
                                                canSelect: true,
                                                selectedCell: compute(selectedExpandedIndex, i => i === undefined ? null : { row: i, column: 0 }),
                                                onClick: row => {
                                                    const items = editedSequenceItems.get();
                                                    const flattened = flattenSequenceEntriesWithParents(items);
                                                    const clicked = flattened[row];
                                                    if (!clicked) return;
                                                    const parentIdx = clicked.parentIndex;
                                                    selectedEntryIndex.set(parentIdx);
                                                    selectedExpandedIndex.set(row);
                                                    entryEditIndexText.set(String(parentIdx + 1));
                                                }
                                            }),
                                            // Delete mode / Play controls row
                                            flexible({
                                                direction: LayoutDirection.Horizontal,
                                                height: 20,
                                                content: [
                                                    colouredButton({
                                                        text: compute(isDeleteMode, textColour, (d, c) => d ? `${c}Delete Mode: {RED}ON` : `${c}Delete Mode: OFF`),
                                                        width: 115, height: 22,
                                                        colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                        pressed: isDeleteMode,
                                                        disabled: isPlaying,
                                                        onClick: () => isDeleteMode.set(!isDeleteMode.get())
                                                    }),
                                                    colouredButton({
                                                        text: compute(isExpandedView, textColour, (expanded, c) => `${c}${expanded ? "{RED}Compact Sub-Sequences" : "Expand Sub-Sequences"}`),
                                                        width: 140, height: 22,
                                                        colour: Colour.DarkPurple, colourDark: Colour.Black, colourLight: Colour.LightPurple,
                                                        pressed: isExpandedView,
                                                        disabled: isPlaying,
                                                        onClick: () => {
                                                            isExpandedView.set(!isExpandedView.get());
                                                            selectedEntryIndex.set(undefined);
                                                            selectedExpandedIndex.set(undefined);
                                                        }
                                                    }),
                                                    label({ text: "", width: "1w" }),
                                                    colouredButton({
                                                        text: compute(textColour2, c => `${c}Play from start`), width: 95, height: 22,
                                                        colour: Colour.LightOrange, colourDark: Colour.DarkOrange, colourLight: Colour.OrangeLight, disabled: isPlaying, onClick: onPlaySequenceClick
                                                    }),
                                                    colouredButton({
                                                        text: compute(textColour2, c => `${c}Play from index`), width: 95, height: 22,
                                                        colour: Colour.LightOrange, colourDark: Colour.DarkOrange, colourLight: Colour.OrangeLight, disabled: isPlaying, onClick: onPlayFromIndexClick
                                                    }),
                                                    colouredButton({
                                                        text: "{RED}Stop", width: 40, height: 22,
                                                        colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White, onClick: onStopClick
                                                    })
                                                ]
                                            }),
                                            // Sequence list actions
                                            flexible({
                                                height: 20,
                                                direction: LayoutDirection.Horizontal,
                                                content: [
                                                    colouredButton({
                                                        text: compute(textColour2, c => `${c}Add Sequence`), width: 110, height: 22,
                                                        colour: Colour.SaturatedGreen, colourDark: Colour.GrassGreenDark, colourLight: Colour.BrightGreen, disabled: isPlaying, onClick: addOrUpdateSequence
                                                    }),
                                                    colouredButton({
                                                        text: compute(textColour2, c => `${c}New`), width: 50, height: 22,
                                                        colour: Colour.LightBlue, colourDark: Colour.DarkBlue, colourLight: Colour.IcyBlue, disabled: isPlaying,
                                                        onClick: () => confirmDiscardChanges(isSequenceEditorDirty, resetSequenceEditor)
                                                    }),
                                                    colouredButton({
                                                        text: compute(textColour2, c => `${c}Delete Sequence`), width: 110, height: 22,
                                                        colour: Colour.SaturatedRed, colourDark: Colour.BordeauxRedDark, colourLight: Colour.BrightRed, disabled: isPlaying, onClick: deleteSelectedSequence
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
                                })
                            ]
                        }),
                        // ---- Right: Sequences list box ----
                        box({
                            text: compute(textColour, c => `${c}Defined Sequences`),
                            width: 160,
                            height: "1w",
                            padding: 6,
                            content: flexible({
                                direction: LayoutDirection.Vertical,
                                content: [
                                    textbox({
                                        text: sequencesSearch,
                                        onChange: value => sequencesSearch.set(value),
                                        width: 140,
                                        maxLength: 64
                                    }),
                                    listview({
                                        items: compute(filteredSequences, seqs => seqs.map(s => ["{WHITE}" + s.name])),
                                        columns: [{ header: "{WHITE}Name", width: "1w" }],
                                        width: 140,
                                        height: "1w",
                                        canSelect: true,
                                        selectedCell: compute(selectedSequenceName, filteredSequences, (name, sequences) => {
                                            const row = findIndexByName(sequences, name);
                                            return row >= 0 ? { row, column: 0 } : null;
                                        }),
                                        onClick: row => {
                                            if (isPlaying.get()) return;
                                            const seq = filteredSequences.get()[row];
                                            if (!seq) return;
                                            const fullIndex = definedSequences.get().findIndex(s => s.name === seq.name);
                                            if (fullIndex >= 0) confirmDiscardChanges(isSequenceEditorDirty, () => loadSelectedSequence(fullIndex));
                                        }
                                    })
                                ]
                            })
                        })
                    ]
                })
            ]
        })
    ];
}
