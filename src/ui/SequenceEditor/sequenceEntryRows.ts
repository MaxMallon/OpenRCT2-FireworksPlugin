import { flattenScheduledEntryToShots, getSequenceEntrySprite } from "../../fireworks/fireworksEffectsPlayer";
import { resolveSequence } from "../../fireworks/persistent";
import { SequenceEntry, SequenceItemType } from "../../fireworks/structures/Sequence";
import { getSequenceEntryLaunchSiteName } from "./sequenceEntryEditor";

export interface SequenceRowPlaybackState {
    relativeTick: number;
    startRow: number;
    deleteMode: boolean;
    lockOnTime: boolean;
}

function pad2(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}

function ticksToShortTimeString(ticks: number): string {
    const normalized = isFinite(ticks) ? Math.max(0, Math.floor(ticks)) : 0;
    const totalSeconds = Math.floor(normalized / 40);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const remainder = normalized % 40;
    const parts: string[] = [];
    if (minutes > 0) parts.push(`${minutes}m`);
    if (seconds > 0 || (minutes > 0 && remainder > 0)) parts.push(`${minutes > 0 ? pad2(seconds) : seconds}s`);
    if (remainder > 0) parts.push(`${parts.length > 0 ? pad2(remainder) : remainder}t`);
    if (parts.length === 0) parts.push("0t");
    return parts.join("");
}

function getTypeLabel(itemType: SequenceItemType): string {
    switch (itemType) {
        case SequenceItemType.Sequence: return "Seq.";
        case SequenceItemType.Shell: return "Shell";
        case SequenceItemType.GroundEffect: return "S.E.";
        default: return "Unknown";
    }
}

function getEntryDuration(entry: SequenceEntry): string {
    if (entry.itemType !== SequenceItemType.Sequence) return "-";
    const sequence = resolveSequence(entry.itemName);
    return sequence ? ticksToShortTimeString(sequence.getEndCumulativeTime(resolveSequence)) : "-";
}

export function createCompactSequenceRows(items: SequenceEntry[], playback: SequenceRowPlaybackState): string[][] {
    const offset = playback.startRow > 0 && playback.startRow < items.length
        ? items[playback.startRow].cumulativeTimeTillLight
        : 0;

    return items.map((entry, index) => {
        const adjustedTime = entry.cumulativeTimeTillLight - offset;
        const nextTime = index < items.length - 1 ? items[index + 1].cumulativeTimeTillLight - offset : Infinity;
        const isPlaying = playback.relativeTick >= 0
            && index >= playback.startRow
            && playback.relativeTick >= adjustedTime
            && playback.relativeTick < nextTime;
        const colour = playback.relativeTick >= 0 ? (isPlaying ? "{BABYBLUE}" : "") : (playback.deleteMode ? "{RED}" : "{WHITE}");
        const timeColour = colour || (playback.lockOnTime ? "{TOPAZ}" : "");
        const delayColour = colour || (!playback.lockOnTime ? "{TOPAZ}" : "");

        return [
            isPlaying ? ">" : "",
            `${colour}${index + 1}`,
            `${timeColour}${ticksToShortTimeString(entry.cumulativeTimeTillLight)}`,
            `${delayColour}${ticksToShortTimeString(entry.timeTillLight)}`,
            `${colour}${getEntryDuration(entry)}`,
            `${colour}${entry.itemName || "[Unnamed]"}`,
            `${colour}${getSequenceEntrySprite(entry)}`,
            `${colour}${getTypeLabel(entry.itemType)}`,
            `${colour}${getSequenceEntryLaunchSiteName(entry)}`,
            `${colour}${entry.itemType === SequenceItemType.Sequence ? (entry.nextItemAfterEnd ? "end" : "start") : ""}`
        ];
    });
}

export interface FlattenedSequenceEntry {
    entry: SequenceEntry;
    parentIndex: number;
}

export function flattenSequenceEntries(items: SequenceEntry[]): SequenceEntry[] {
    return flattenSequenceEntriesWithParents(items).map(item => item.entry);
}

export function flattenSequenceEntriesWithParents(items: SequenceEntry[]): FlattenedSequenceEntry[] {
    const flattened: FlattenedSequenceEntry[] = [];
    for (let parentIndex = 0; parentIndex < items.length; parentIndex++) {
        for (const entry of flattenScheduledEntryToShots(items[parentIndex])) {
            flattened.push({ entry, parentIndex });
        }
    }
    return flattened.sort((left, right) => left.entry.cumulativeTimeTillLight - right.entry.cumulativeTimeTillLight);
}

export function createExpandedSequenceRows(items: SequenceEntry[], relativeTick: number): string[][] {
    const flattened = flattenSequenceEntries(items);
    return flattened.map((entry, index) => {
        const nextTime = index < flattened.length - 1 ? flattened[index + 1].cumulativeTimeTillLight : Infinity;
        const isPlaying = relativeTick >= 0 && relativeTick >= entry.cumulativeTimeTillLight && relativeTick < nextTime;
        const colour = isPlaying ? "{BABYBLUE}" : "{WHITE}";
        const typeLabel = entry.itemType === SequenceItemType.Shell ? "Shell"
            : entry.itemType === SequenceItemType.GroundEffect ? "G.E." : "Unknown";
        return [
            isPlaying ? ">" : "",
            `${colour}${index + 1}`,
            `${colour}${ticksToShortTimeString(entry.cumulativeTimeTillLight)}`,
            `${colour}${entry.itemName || "[Unnamed]"}`,
            `${colour}${getSequenceEntrySprite(entry)}`,
            `${colour}${typeLabel}`,
            `${colour}${getSequenceEntryLaunchSiteName(entry)}`
        ];
    });
}