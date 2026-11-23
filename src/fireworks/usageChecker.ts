﻿import { ColourSequence } from "./structures/ColourStructures";
import { cloneGroundEffect, cloneLoad, cloneSequence, cloneShellBlueprint, cloneShow } from "./cloneHelpers";
import { getLoadMap, getShellMap, getGroundEffectMap, getSequenceMap, getShotShowMap, resolveSequence, setLoadList, setShellList, setGroundEffectList, setSequenceList, setShotShow, colourSequences, launchSites, getEditLoad, setEditLoad, getShellToEdit, setShellToEdit, getGroundEffectToEdit, setGroundEffectToEdit, getEditSequence, setEditSequence, getEditShow, setEditShow } from "./persistent";
import { EffectType } from "./structures/Effect";
import { Shell, GroundEffect } from "./structures/Firework";
import { LaunchSite } from "./structures/LaunchSite";
import { Load } from "./structures/Load";
import { Reference, ReferenceKind } from "./structures/Reference";
import { Sequence } from "./structures/Sequence";
import { Show } from "./structures/Show";

// Finds what uses a definition, to warn the user before deleting it, and clears those uses when the
// user chooses to delete cascading. Every definition answers for itself whether it uses another one.

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

export interface ValidationContext {
	colourSequences: ColourSequence[];
	loadMap: Map<string, Load>;
	shellMap: Map<string, Shell>;
	groundEffectMap: Map<string, GroundEffect>;
	sequenceMap: Map<string, Sequence>;
	launchSites: LaunchSite[];
	/** Internal: cycle guard used by Sequence.isValid – do not set manually. */
	_visitedSequences?: Set<string>;
}

export interface ValidationIssue {
	path: string;
	problem: string;
}

export function loadContainsShellOfShellsEffect(load: Load): boolean
{
	return load.effects.some(effect => effect.type === EffectType.ShellOfShells);
}

export function collectShellOfShellsReferencedLoadNames(loads: Load[]): string[]
{
	const names: string[] = [];
	for (const load of loads)
	{
		for (const effect of load.effects)
		{
			if (effect.type !== EffectType.ShellOfShells)
			{
				continue;
			}
			for (const name of effect.referencedLoadNames())
			{
				if (names.indexOf(name) < 0)
				{
					names.push(name);
				}
			}
		}
	}
	return names;
}

/** Whether `load` references `targetLoadName`, either directly or via nested Shell of Shells / Precision Burst loads. */
export function loadReferencesLoadByName(load: Load, targetLoadName: string, visited: Set<string> = new Set()): boolean
{
	if (!targetLoadName)
	{
		return false;
	}

	const key = load.name;
	if (visited.has(key))
	{
		return false;
	}
	visited.add(key);

	for (const refName of load.referencedLoadNames())
	{
		if (refName === targetLoadName)
		{
			return true;
		}
		const refLoad = getLoadMap().get(refName);
		if (refLoad && loadReferencesLoadByName(refLoad, targetLoadName, visited))
		{
			return true;
		}
	}
	return false;
}

// ---------------------------------------------------------------------------
// Unsaved editor state notifications
// ---------------------------------------------------------------------------

const unsavedEditorStateListeners: (() => void)[] = [];

/**
 * Registers a callback that runs after a cascading removal, when the unsaved editor objects
 * (edited load, shell, support effect, sequence and show) may have had references cleared.
 */
export function onUnsavedEditorStateChanged(listener: () => void): void
{
	unsavedEditorStateListeners.push(listener);
}

function notifyUnsavedEditorStateChanged(): void
{
	for (const listener of unsavedEditorStateListeners)
	{
		listener();
	}
}

// ---------------------------------------------------------------------------
// The definitions to ask
// ---------------------------------------------------------------------------

export type UsageKind = "load" | "shell" | "groundEffect" | "sequence" | "show" | "unsavedEditor";

export interface UsageReference {
	kind: UsageKind;
	name: string;
	/** Extra context, e.g. "ascend load" or "Shell of Shells sub-load". */
	detail?: string;
}

/** A definition that can tell whether it uses another one, and clear that use when the other one is deleted. */
interface ReferenceHolder {
	name: string;
	uses(ref: Reference): boolean;
	/** Whether the reference is named anywhere, also where it is not in use, such as a fan's site list outside multi-site mode. */
	mentions(ref: Reference): boolean;
	/** How the reference is used, for the delete prompt; undefined when there is nothing to add. */
	describeUse(ref: Reference): string | undefined;
	/**
	 * Clears the reference. Returns whether the definition is lost without it, so a cascading delete removes it as well.
	 * `lookup` finds sequences by name, for sequences that keep their timing while entries are removed.
	 */
	removeReference(ref: Reference, lookup?: (sequenceName: string) => Sequence | undefined): boolean;
}

/** One kind of definition: the saved ones, and the unsaved one in its editor tab. */
interface DefinitionList<T extends ReferenceHolder> {
	kind: Exclude<UsageKind, "unsavedEditor">;
	/** Start of the description of the unsaved one, e.g. "Shell tab (unsaved shell". */
	editorLabel: string;
	saved(): T[];
	setSaved(items: T[]): void;
	edited(): T | undefined;
	setEdited(item: T): void;
	clone(item: T): T;
	/** How other definitions refer to these, for the ones that can be deleted along with what they depend on. */
	referredToAs?: ReferenceKind;
}

function definitionLists(): DefinitionList<ReferenceHolder>[] {
	const shells: DefinitionList<Shell> = {
		kind: "shell", editorLabel: "Shell tab (unsaved shell",
		saved: () => [...getShellMap().values()], setSaved: setShellList,
		edited: getShellToEdit, setEdited: setShellToEdit,
		clone: cloneShellBlueprint, referredToAs: ReferenceKind.Shell
	};
	const groundEffects: DefinitionList<GroundEffect> = {
		kind: "groundEffect", editorLabel: "Support effect tab (unsaved support effect",
		saved: () => [...getGroundEffectMap().values()], setSaved: setGroundEffectList,
		edited: getGroundEffectToEdit, setEdited: setGroundEffectToEdit,
		clone: cloneGroundEffect, referredToAs: ReferenceKind.GroundEffect
	};
	const loads: DefinitionList<Load> = {
		kind: "load", editorLabel: "Load tab (unsaved load",
		saved: () => [...getLoadMap().values()], setSaved: setLoadList,
		edited: getEditLoad, setEdited: setEditLoad,
		clone: cloneLoad
	};
	const sequences: DefinitionList<Sequence> = {
		kind: "sequence", editorLabel: "Sequence tab (unsaved sequence",
		saved: () => [...getSequenceMap().values()], setSaved: setSequenceList,
		edited: getEditSequence, setEdited: setEditSequence,
		clone: cloneSequence
	};
	const shows: DefinitionList<Show> = {
		kind: "show", editorLabel: "Show tab (unsaved show",
		saved: () => [...getShotShowMap().values()], setSaved: setShotShow,
		edited: getEditShow, setEdited: setEditShow,
		clone: cloneShow
	};
	return [shells, groundEffects, loads, sequences, shows] as DefinitionList<ReferenceHolder>[];
}

// ---------------------------------------------------------------------------
// Finding and removing usages
// ---------------------------------------------------------------------------

/** Everything that uses the referenced definition, saved or unsaved in an editor tab. */
export function findUsages(ref: Reference): UsageReference[] {
	if (!ref.name) return [];
	const refs: UsageReference[] = [];
	const unsaved: UsageReference[] = [];
	for (const list of definitionLists()) {
		for (const item of list.saved()) {
			if (!item.uses(ref)) continue;
			const detail = item.describeUse(ref);
			refs.push(detail ? { kind: list.kind, name: item.name, detail } : { kind: list.kind, name: item.name });
		}
		const edited = list.edited();
		if (edited && edited.uses(ref)) {
			const detail = edited.describeUse(ref);
			unsaved.push({ kind: "unsavedEditor", name: "Current unsaved editor state", detail: `${list.editorLabel}${detail ? `, ${detail}` : ""})` });
		}
	}
	return [...refs, ...unsaved];
}

/**
 * Clears every mention of the referenced definition, for a cascading delete: its uses, and names kept
 * where they are not in use, such as a fan's site list outside multi-site mode. Shells and support effects
 * that are lost without it are deleted as well, and removed from the sequences that use them. Unsaved
 * definitions in the editor tabs are only cleared, never deleted.
 */
export function removeUsages(ref: Reference): void {
	if (!ref.name) return;
	const deleted: Reference[] = [];
	for (const list of definitionLists()) {
		const saved = list.saved();
		if (saved.some(item => item.mentions(ref))) {
			const kept: ReferenceHolder[] = [];
			for (const item of saved) {
				if (!item.mentions(ref)) {
					kept.push(item);
					continue;
				}
				const copy = list.clone(item);
				const lost = copy.removeReference(ref, resolveSequence);
				if (lost && list.referredToAs) {
					deleted.push({ kind: list.referredToAs, name: item.name });
				}
				else {
					kept.push(copy);
				}
			}
			list.setSaved(kept);
		}

		const edited = list.edited();
		if (edited && edited.mentions(ref)) {
			const copy = list.clone(edited);
			copy.removeReference(ref, resolveSequence);
			list.setEdited(copy);
		}
	}

	for (const deletedRef of deleted) {
		removeUsages(deletedRef);
	}
	notifyUnsavedEditorStateChanged();
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

/** Build a ValidationContext snapshot from current persistent state. */
export function buildValidationContext(): ValidationContext {
	return {
		colourSequences: colourSequences.get(),
		loadMap: getLoadMap(),
		shellMap: getShellMap(),
		groundEffectMap: getGroundEffectMap(),
		sequenceMap: getSequenceMap(),
		launchSites: [...launchSites],
	};
}

/**
 * Format a list of ValidationIssues into a user-facing message string.
 * Shows up to `maxShown` issues; remainder is summarised.
 */
export function formatValidationIssues(issues: ValidationIssue[], maxShown: number = 3): string {
	const shown = issues.slice(0, maxShown);
	const rest = issues.length - shown.length;
	const lines = shown.map(i => `• ${i.problem} (at ${i.path})`);
	if (rest > 0) {
		lines.push(`… and ${rest} more issue${rest > 1 ? "s" : ""}`);
	}
	return lines.join("\n");
}
