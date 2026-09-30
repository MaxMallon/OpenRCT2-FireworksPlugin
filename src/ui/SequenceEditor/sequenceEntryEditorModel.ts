import { store } from "openrct2-flexui";
import { SequenceItemType } from "../../fireworks/structures/Sequence";

export const entryEditTimeText = store("");
export const entryEditDelayText = store("");
export const entryEditIndexText = store("");
export const entryEditItemLabel = store("[Empty]");
export const hasLastUsedItem = store(false);

export const entryEditDraft: {
    itemName?: string;
    itemType?: SequenceItemType;
    nextItemAfterEnd: boolean;
    lastUsedItemName?: string;
    lastUsedItemType?: SequenceItemType;
    lastUsedItemLabel: string;
    lastUsedNextItemAfterEnd: boolean;
} = {
    itemName: undefined,
    itemType: undefined,
    nextItemAfterEnd: true,
    lastUsedItemName: undefined,
    lastUsedItemType: undefined,
    lastUsedItemLabel: "[Empty]",
    lastUsedNextItemAfterEnd: true
};

export function setLastUsedItem(name: string, type: SequenceItemType, label: string, nextItemAfterEnd: boolean): void {
    entryEditDraft.lastUsedItemName = name;
    entryEditDraft.lastUsedItemType = type;
    entryEditDraft.lastUsedItemLabel = label;
    entryEditDraft.lastUsedNextItemAfterEnd = nextItemAfterEnd;
    hasLastUsedItem.set(true);
}

export function resetEntryEditor(): void {
    entryEditTimeText.set("");
    entryEditDelayText.set("");
    entryEditIndexText.set("");
    entryEditItemLabel.set("[Empty]");
    entryEditDraft.itemName = undefined;
    entryEditDraft.itemType = undefined;
    entryEditDraft.nextItemAfterEnd = true;
}

export function setEntryEditorFromParkData(state: {
    entryEditTimeText?: string;
    entryEditDelayText?: string;
    entryEditIndexText?: string;
    entryEditItemLabel?: string;
    entryEditItemName?: string;
    entryEditItemType?: string;
    entryEditNextItemAfterEnd?: boolean;
    lastUsedItemName?: string;
    lastUsedItemType?: string;
    lastUsedItemLabel?: string;
    lastUsedNextItemAfterEnd?: boolean;
}): void {
    entryEditTimeText.set(state.entryEditTimeText ?? "");
    entryEditDelayText.set(state.entryEditDelayText ?? "");
    entryEditIndexText.set(state.entryEditIndexText ?? "");
    entryEditItemLabel.set(state.entryEditItemLabel ?? "[Empty]");
    entryEditDraft.itemName = state.entryEditItemName;
    entryEditDraft.itemType = state.entryEditItemType as SequenceItemType | undefined;
    entryEditDraft.nextItemAfterEnd = typeof state.entryEditNextItemAfterEnd === "boolean" ? state.entryEditNextItemAfterEnd : true;
    entryEditDraft.lastUsedItemName = state.lastUsedItemName;
    entryEditDraft.lastUsedItemType = state.lastUsedItemType as SequenceItemType | undefined;
    entryEditDraft.lastUsedItemLabel = state.lastUsedItemLabel ?? "[Empty]";
    entryEditDraft.lastUsedNextItemAfterEnd = typeof state.lastUsedNextItemAfterEnd === "boolean" ? state.lastUsedNextItemAfterEnd : true;
    hasLastUsedItem.set(entryEditDraft.lastUsedItemName !== undefined && entryEditDraft.lastUsedItemType !== undefined);
}

export function getEntryEditorParkData(): {
    entryEditTimeText: string;
    entryEditDelayText: string;
    entryEditIndexText: string;
    entryEditItemLabel: string;
    entryEditItemName?: string;
    entryEditItemType?: SequenceItemType;
    entryEditNextItemAfterEnd: boolean;
    lastUsedItemName?: string;
    lastUsedItemType?: SequenceItemType;
    lastUsedItemLabel: string;
    lastUsedNextItemAfterEnd: boolean;
} {
    return {
        entryEditTimeText: entryEditTimeText.get(),
        entryEditDelayText: entryEditDelayText.get(),
        entryEditIndexText: entryEditIndexText.get(),
        entryEditItemLabel: entryEditItemLabel.get(),
        entryEditItemName: entryEditDraft.itemName,
        entryEditItemType: entryEditDraft.itemType,
        entryEditNextItemAfterEnd: entryEditDraft.nextItemAfterEnd,
        lastUsedItemName: entryEditDraft.lastUsedItemName,
        lastUsedItemType: entryEditDraft.lastUsedItemType,
        lastUsedItemLabel: entryEditDraft.lastUsedItemLabel,
        lastUsedNextItemAfterEnd: entryEditDraft.lastUsedNextItemAfterEnd
    };
}

export function selectLastUsedItem(): void {
    entryEditDraft.itemName = entryEditDraft.lastUsedItemName;
    entryEditDraft.itemType = entryEditDraft.lastUsedItemType;
    entryEditDraft.nextItemAfterEnd = entryEditDraft.lastUsedNextItemAfterEnd;
    entryEditItemLabel.set(entryEditDraft.lastUsedItemLabel);
}

export function selectEntry(name: string, type: SequenceItemType, label: string, nextItemAfterEnd: boolean): void {
    entryEditDraft.itemName = name;
    entryEditDraft.itemType = type;
    entryEditDraft.nextItemAfterEnd = nextItemAfterEnd;
    entryEditItemLabel.set(label);
    setLastUsedItem(name, type, label, nextItemAfterEnd);
}