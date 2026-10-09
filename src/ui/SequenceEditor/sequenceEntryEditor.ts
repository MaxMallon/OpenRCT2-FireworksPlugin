import { getGroundEffectList, getEditSequence, getShellList, resolveSequence } from "../../fireworks/persistent";
import { GroundEffect, Shell } from "../../fireworks/structures/Firework";
import { SequenceEntry, SequenceItemType } from "../../fireworks/structures/Sequence";

export interface SequenceEntryEditorOptions {
    itemName?: string;
    itemType?: SequenceItemType;
    nextItemAfterEnd: boolean;
    lockOnTime: boolean;
    timeText: string;
    delayText: string;
    indexText: string;
    syncItems: () => void;
    resetEntry: () => void;
    showError: (title: string, message: string) => void;
}

export function parseSequenceTime(input: string): number | undefined {
    const cleaned = input.replace(/\s+/g, "");
    if (!cleaned) return 0;
    if (/^\d+$/.test(cleaned)) return parseInt(cleaned, 10);

    let remaining = cleaned.toLowerCase();
    let minutes = 0;
    let seconds = 0;
    let ticks = 0;
    let found = false;
    const minuteMatch = remaining.match(/^(\d+)m/);
    if (minuteMatch) {
        minutes = parseInt(minuteMatch[1], 10);
        remaining = remaining.slice(minuteMatch[0].length);
        found = true;
    }
    const secondMatch = remaining.match(/^(\d+)s/);
    if (secondMatch) {
        seconds = parseInt(secondMatch[1], 10);
        remaining = remaining.slice(secondMatch[0].length);
        found = true;
    }
    const tickMatch = remaining.match(/^(\d+)t/);
    if (tickMatch) {
        ticks = parseInt(tickMatch[1], 10);
        remaining = remaining.slice(tickMatch[0].length);
        found = true;
    }
    return !found || remaining.length > 0 ? undefined : (minutes * 60 + seconds) * 40 + ticks;
}

function effectiveBaseAt(sequenceEntries: SequenceEntry[], index: number): number {
    if (index <= 0) return 0;
    const previous = sequenceEntries[index - 1];
    let base = previous.cumulativeTimeTillLight;
    if (previous.itemType === SequenceItemType.Sequence && previous.nextItemAfterEnd) {
        const previousSequence = resolveSequence(previous.itemName);
        if (previousSequence) base += previousSequence.getEndCumulativeTime(resolveSequence);
    }
    return base;
}

function insertWithLock(options: SequenceEntryEditorOptions, insertIndex: number, delay: number): void {
    if (!options.itemName || !options.itemType) {
        options.showError("Invalid entry", "Select a shell, support effect, or sequence before adding.");
        return;
    }
    const sequence = getEditSequence()!;
    const clampedIndex = Math.min(Math.max(0, Math.floor(insertIndex)), sequence.items.length);
    const normalizedDelay = isFinite(delay) ? Math.floor(delay) : 0;

    if (options.lockOnTime) {
        sequence.recalculateCumulativeTimesFromIndex(0, 0, resolveSequence);
        const newItemAbsoluteTime = effectiveBaseAt(sequence.items, clampedIndex) + normalizedDelay;
        let actualIndex = clampedIndex;
        while (actualIndex < sequence.items.length && sequence.items[actualIndex].cumulativeTimeTillLight < newItemAbsoluteTime) actualIndex++;

        const entryBelow = sequence.items[actualIndex];
        const oldCumulativeBelow = entryBelow?.cumulativeTimeTillLight;
        sequence.items.splice(actualIndex, 0, new SequenceEntry(options.itemName, options.itemType, newItemAbsoluteTime - effectiveBaseAt(sequence.items, actualIndex), 0, options.nextItemAfterEnd));
        sequence.recalculateCumulativeTimesFromIndex(actualIndex, 0, resolveSequence);

        if (oldCumulativeBelow !== undefined && actualIndex + 1 < sequence.items.length) {
            const inserted = sequence.items[actualIndex];
            sequence.items[actualIndex + 1].timeTillLight = oldCumulativeBelow - inserted.cumulativeTimeTillLight - (inserted.itemType === SequenceItemType.Sequence && inserted.nextItemAfterEnd
                ? resolveSequence(inserted.itemName)?.getEndCumulativeTime(resolveSequence) ?? 0
                : 0);
            sequence.recalculateCumulativeTimesFromIndex(actualIndex + 1, 0, resolveSequence);
        }
    }
    else {
        sequence.addItemAt(options.itemName, options.itemType, normalizedDelay, clampedIndex, undefined, options.nextItemAfterEnd, resolveSequence);
    }
    options.syncItems();
}

export function addSequenceEntryAt(options: SequenceEntryEditorOptions): void {
    if (!options.itemName || !options.itemType) {
        options.showError("Invalid entry", "Select a shell, support effect, or sequence before adding.");
        return;
    }
    const absoluteTime = parseSequenceTime(options.timeText.trim());
    if (absoluteTime === undefined) {
        options.showError("Invalid time", `"${options.timeText.trim()}" is not a valid time. Examples: 2s, 80t, 1m30s, 01m30s10t`);
        return;
    }
    const sequence = getEditSequence()!;
    sequence.recalculateCumulativeTimesFromIndex(0, 0, resolveSequence);
    let insertIndex = sequence.items.length;
    for (let index = 0; index < sequence.items.length; index++) {
        if (sequence.items[index].cumulativeTimeTillLight > absoluteTime) {
            insertIndex = index;
            break;
        }
    }
    insertWithLock(options, insertIndex, absoluteTime - effectiveBaseAt(sequence.items, insertIndex));
    options.resetEntry();
}

export function addSequenceEntryAfterIndex(options: SequenceEntryEditorOptions): void {
    if (!options.itemName || !options.itemType) {
        options.showError("Invalid entry", "Select a shell, support effect, or sequence before adding.");
        return;
    }
    const delay = parseSequenceTime(options.delayText.trim() || "0");
    if (delay === undefined) {
        options.showError("Invalid delay", `"${options.delayText.trim()}" is not a valid delay. Examples: 2s, 80t, 1m30s`);
        return;
    }
    const sequence = getEditSequence()!;
    const parsedIndex = parseInt(options.indexText.trim(), 10);
    const insertIndex = !options.indexText.trim() || !isFinite(parsedIndex) || parsedIndex < 1
        ? sequence.items.length
        : Math.min(parsedIndex, sequence.items.length);
    insertWithLock(options, insertIndex, delay);
    options.resetEntry();
}

export function deleteSequenceEntry(row: number, lockOnTime: boolean, syncItems: () => void): void {
    const sequence = getEditSequence()!;
    if (lockOnTime && row + 1 < sequence.items.length) {
        const savedCumulativeBelow = sequence.items[row + 1].cumulativeTimeTillLight;
        sequence.removeItemAt(row, resolveSequence);
        if (row < sequence.items.length) {
            sequence.items[row].timeTillLight = savedCumulativeBelow - effectiveBaseAt(sequence.items, row);
            sequence.recalculateCumulativeTimesFromIndex(row, 0, resolveSequence);
        }
    }
    else {
        sequence.removeItemAt(row, resolveSequence);
    }
    syncItems();
}

export function getSequenceEntryLaunchSiteName(entry: SequenceEntry): string {
    if (entry.itemType === SequenceItemType.Sequence) return "-";
    const overrideName = entry.positionOverride.trim();
    if (overrideName) return overrideName;
    if (entry.itemType === SequenceItemType.Shell) {
        const shell = getShellList().find((item: Shell) => item.name === entry.itemName);
        return shell && typeof shell.position === "string" && shell.position.trim() ? shell.position.trim() : "-";
    }
    if (entry.itemType === SequenceItemType.GroundEffect) {
        const groundEffect = getGroundEffectList().find((item: GroundEffect) => item.name === entry.itemName);
        return groundEffect?.position.trim() || "-";
    }
    return "-";
}