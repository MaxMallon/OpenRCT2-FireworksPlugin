import { Colour, flexible, label, LayoutDirection, listview, store, textbox } from "openrct2-flexui";
import type { OpenWindow } from "openrct2-flexui";
import {
	launchSites, loadMap, shellMap, groundEffectMap, sequenceMap, showMap, colourSequences,
	setLaunchSites, setLoadMap, setShellMap, setGroundEffectMap, setSequenceMap, setShotShowMap, setColourSequences
} from "../fireworks/persistent";
import { serializeParkState, deserializeParkState } from "../fireworks/parkStorage";
import { LaunchSite } from "../fireworks/structures/LaunchSite";
import { Load } from "../fireworks/structures/Load";
import { Shell, GroundEffect } from "../fireworks/structures/Firework";
import { Sequence } from "../fireworks/structures/Sequence";
import { Show } from "../fireworks/structures/Show";
import { ColourSequence } from "../fireworks/structures/ColourStructures";
import { getMainWindowPosition } from "./windowState";
import { makePopupGroupSwitchable, openPopupWindow } from "./popupWindows";
import { colouredButton } from "./ColouredButton";
import { pluginVersion } from "../pluginInfo";

const EXPORTS_KEY = "fireworks.exports";

/** Group for config data-management windows (delete-all / import / export): only one open at a time, opening another switches to it. */
export const DATA_WINDOW_GROUP = "config-data-window";
makePopupGroupSwitchable(DATA_WINDOW_GROUP);

function getStorage() {
	if (typeof context === "undefined") return undefined;
	return context.sharedStorage;
}

function loadSavedExports(): Record<string, string> {
	return getStorage()?.get<Record<string, string>>(EXPORTS_KEY) ?? {};
}

function writeSavedExports(exports: Record<string, string>): void {
	getStorage()?.set(EXPORTS_KEY, exports);
}

function serializeCurrentData(): string {
	return serializeParkState({
		launchSites,
		loadMap,
		shellMap,
		groundEffectMap,
		sequenceMap,
		shotShowMap: showMap,
		colourSequences: colourSequences.get(),
		playback: {
			ticks: 0,
			fireworkEffectsActive: false,
			interruptWhenTooManyParticles: true,
			players: []
		}
	});
}

interface ParsedData {
	launchSites: LaunchSite[];
	loadMap: Map<string, Load>;
	shellMap: Map<string, Shell>;
	groundEffectMap: Map<string, GroundEffect>;
	sequenceMap: Map<string, Sequence>;
	showMap: Map<string, Show>;
	colourSequences: ColourSequence[];
	version: string; // plugin version the export was saved with
}

/** Whether `savedVersion` is a later plugin version than `currentVersion`, comparing their numeric parts in order. */
export function isNewerVersion(savedVersion: string, currentVersion: string): boolean {
	const savedParts = savedVersion.match(/\d+/g);
	const currentParts = currentVersion.match(/\d+/g);
	if (!savedParts || !currentParts) return false;

	const partCount = Math.max(savedParts.length, currentParts.length);
	for (let index = 0; index < partCount; index++) {
		const savedPart = Number(savedParts[index] ?? 0);
		const currentPart = Number(currentParts[index] ?? 0);
		if (savedPart !== currentPart) return savedPart > currentPart;
	}
	return false;
}

/** Reads an export without applying it. Returns undefined when it cannot be parsed or its data is malformed. */
export function parseExport(serialized: string): ParsedData | undefined {
	const result: ParsedData = {
		version: "",
		launchSites: [],
		loadMap: new Map(),
		shellMap: new Map(),
		groundEffectMap: new Map(),
		sequenceMap: new Map(),
		showMap: new Map(),
		colourSequences: []
	};

	try {
		const ok = deserializeParkState(serialized, {
			setLaunchSites: (sites) => { result.launchSites = sites; },
			setLoadMap: (map) => { result.loadMap = new Map(map); },
			setShellMap: (map) => { result.shellMap = new Map(map); },
			setGroundEffectMap: (map) => { result.groundEffectMap = new Map(map); },
			setSequenceMap: (map) => { result.sequenceMap = new Map(map); },
			setShotShowMap: (map) => { result.showMap = new Map(map); },
			setColourSequences: (seqs) => { result.colourSequences = seqs; },
			resetTransientState: () => {},
			onPluginVersionLoaded: (version) => { result.version = version; }
		});

		return ok ? result : undefined;
	}
	catch (error) {
		// Rebuilding the items throws on data that parses as JSON but does not have the expected shape
		return undefined;
	}
}

function showError(title: string, message: string): void {
	ui.showError(title, message);
}

/** Warning lines for an export saved with a newer plugin version than this one; empty when it is not newer. */
function newerVersionWarning(exportVersion: string): string[] {
	if (!isNewerVersion(exportVersion, pluginVersion)) return [];
	return [
		`{WHITE}Export saved with plugin version ${exportVersion}{WHITE}.`,
		`{WHITE}Installed plugin version: ${pluginVersion}{WHITE}.`,
		"{WHITE}Some or all of it may not import correctly."
	];
}

interface ConflictSummary {
	loads: number;
	shells: number;
	groundEffects: number;
	sequences: number;
	shows: number;
	colourSequences: number;
	launchSites: number;
}

function findConflicts(imported: ParsedData): ConflictSummary {
	const csNames = new Set(colourSequences.get().map(s => s.name));
	const siteNames = new Set(launchSites.map(s => s.name));
	return {
		loads: [...imported.loadMap.keys()].filter(n => loadMap.has(n)).length,
		shells: [...imported.shellMap.keys()].filter(n => shellMap.has(n)).length,
		groundEffects: [...imported.groundEffectMap.keys()].filter(n => groundEffectMap.has(n)).length,
		sequences: [...imported.sequenceMap.keys()].filter(n => sequenceMap.has(n)).length,
		shows: [...imported.showMap.keys()].filter(n => showMap.has(n)).length,
		colourSequences: imported.colourSequences.filter(s => csNames.has(s.name)).length,
		launchSites: imported.launchSites.filter(s => siteNames.has(s.name)).length,
	};
}

function hasConflicts(c: ConflictSummary): boolean {
	return c.loads + c.shells + c.groundEffects + c.sequences + c.shows + c.colourSequences + c.launchSites > 0;
}

function applyMerge(imported: ParsedData, keepNew: boolean): void {
	// Launch sites
	const siteNames = new Set(launchSites.map(s => s.name));
	const mergedSites = [...launchSites];
	for (const site of imported.launchSites) {
		if (!siteNames.has(site.name)) {
			mergedSites.push(site);
		} else if (keepNew) {
			const idx = mergedSites.findIndex(s => s.name === site.name);
			if (idx >= 0) mergedSites[idx] = site;
		}
	}
	setLaunchSites(mergedSites);

	// Loads
	const ml = new Map(loadMap);
	imported.loadMap.forEach((v, k) => { if (!ml.has(k) || keepNew) ml.set(k, v); });
	setLoadMap(ml);

	// Shells
	const ms = new Map(shellMap);
	imported.shellMap.forEach((v, k) => { if (!ms.has(k) || keepNew) ms.set(k, v); });
	setShellMap(ms);

	// Support effects
	const mg = new Map(groundEffectMap);
	imported.groundEffectMap.forEach((v, k) => { if (!mg.has(k) || keepNew) mg.set(k, v); });
	setGroundEffectMap(mg);

	// Sequences
	const mq = new Map(sequenceMap);
	imported.sequenceMap.forEach((v, k) => { if (!mq.has(k) || keepNew) mq.set(k, v); });
	setSequenceMap(mq);

	// Shows
	const mh = new Map(showMap);
	imported.showMap.forEach((v, k) => { if (!mh.has(k) || keepNew) mh.set(k, v); });
	setShotShowMap(mh);

	// Colour sequences
	const existingCSNames = new Set(colourSequences.get().map(s => s.name));
	const mergedCS = [...colourSequences.get()];
	for (const seq of imported.colourSequences) {
		if (!existingCSNames.has(seq.name)) {
			mergedCS.push(seq);
		} else if (keepNew) {
			const idx = mergedCS.findIndex(s => s.name === seq.name);
			if (idx >= 0) mergedCS[idx] = seq;
		}
	}
	setColourSequences(mergedCS);
}

function applyOverwrite(imported: ParsedData): void {
	setLaunchSites(imported.launchSites);
	setLoadMap(imported.loadMap);
	setShellMap(imported.shellMap);
	setGroundEffectMap(imported.groundEffectMap);
	setSequenceMap(imported.sequenceMap);
	setShotShowMap(imported.showMap);
	setColourSequences(imported.colourSequences);
}

function windowPos() {
	const p = getMainWindowPosition();
	return p ? { x: p.x + 30, y: p.y + 30 } : "center" as const;
}

/** Opens a small window showing the given lines, with a Cancel button and a button that runs `onConfirm`. */
function openConfirmWindow(key: string, title: string, lines: string[], confirmText: string, onConfirm: () => void): void {
	let handle: OpenWindow | undefined;

	handle = openPopupWindow(key, {
		title,
		width: 380,
		height: 72 + lines.length * 14,
		padding: 8,
		position: windowPos(),
		colours: [Colour.BordeauxRedDark, Colour.Grey],
		direction: LayoutDirection.Vertical,
		content: [
			...lines.map(line => label({ text: line })),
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
						text: confirmText,
						width: 110,
						height: 22,
						colour: Colour.Black, colourDark: Colour.Void, colourLight: Colour.Grey,
						onClick: () => {
							handle?.close();
							onConfirm();
						}
					}),
					label({ text: "", width: "1w" })
				]
			})
		]
	});
}

function openConflictWindow(_imported: ParsedData, conflicts: ConflictSummary, onResolved: (keepNew: boolean) => void): void {
	let handle: OpenWindow | undefined;

	const rows: string[][] = [
		...(conflicts.loads > 0 ? [["Loads", `${conflicts.loads}`]] : []),
		...(conflicts.shells > 0 ? [["Shells", `${conflicts.shells}`]] : []),
		...(conflicts.groundEffects > 0 ? [["Support Effects", `${conflicts.groundEffects}`]] : []),
		...(conflicts.sequences > 0 ? [["Sequences", `${conflicts.sequences}`]] : []),
		...(conflicts.shows > 0 ? [["Shows", `${conflicts.shows}`]] : []),
		...(conflicts.colourSequences > 0 ? [["Colour Sequences", `${conflicts.colourSequences}`]] : []),
		...(conflicts.launchSites > 0 ? [["Launch Sites", `${conflicts.launchSites}`]] : []),
	];

	const listH = Math.max(30, Math.min(100, rows.length * 16 + 16));
	const totalH = 120 + listH;

	handle = openPopupWindow("import-name-conflicts", {
		title: "Name Conflicts",
		width: 380,
		height: totalH,
		padding: 8,
		position: windowPos(),
		colours: [Colour.DarkOrange, Colour.Grey],
		direction: LayoutDirection.Vertical,
		content: [
			label({ text: "{WHITE}Some names exist in both datasets:" }),
			listview({
				items: store(rows),
				columns: [
					{ header: "Type", width: "2w" },
					{ header: "Conflicts", width: "1w" }
				],
				width: "1w",
				height: listH,
				canSelect: false
			}),
			label({ text: "" }),
			label({ text: "{WHITE}Which version would you like to keep?" }),
			flexible({
				direction: LayoutDirection.Horizontal,
				content: [
					colouredButton({
						text: "Cancel",
						width: 70,
						height: 22,
						colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
						onClick: () => handle?.close()
					}),
					colouredButton({
						text: "Keep existing",
						width: 110,
						height: 22,
						colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
						onClick: () => { handle?.close(); onResolved(false); }
					}),
					colouredButton({
						text: "Keep new",
						width: 80,
						height: 22,
						colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
						onClick: () => { handle?.close(); onResolved(true); }
					})
				]
			})
		]
	});
}

export function openExportWindow(): void {
	if (typeof ui === "undefined") return;

	let handle: OpenWindow | undefined;
	const exportsListStore = store<string[][]>([]);
	const nameInput = store("");

	exportsListStore.set(Object.keys(loadSavedExports()).map(n => [n]));

	handle = openPopupWindow("export-data", {
		title: "Export Fireworks Data",
		width: 380,
		height: 235,
		padding: 8,
		position: windowPos(),
		colours: [Colour.DarkBlue, Colour.Grey],
		direction: LayoutDirection.Vertical,
		content: [
			label({ text: "Existing exports:" }),
			listview({
				items: exportsListStore,
				columns: [{ header: "Name", width: "1w" }],
				width: "1w",
				height: 120,
				canSelect: false
			}),
			label({ text: "Save current data as:" }),
			textbox({
				text: nameInput,
				onChange: v => nameInput.set(v),
				width: "1w",
				maxLength: 64
			}),
			flexible({
				direction: LayoutDirection.Horizontal,
				content: [
					colouredButton({
						text: "Cancel",
						width: 70,
						height: 22,
						colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
						onClick: () => handle?.close()
					}),
					colouredButton({
						text: "{WHITE}Save",
						width: 80,
						height: 22,
						colour: Colour.SaturatedGreen, colourDark: Colour.GrassGreenDark, colourLight: Colour.BrightGreen,
						onClick: () => {
							const name = nameInput.get().trim();
							if (!name) {
								showError("No name", "Enter a name to save the export under.");
								return;
							}
							const save = (): void => {
								const exports = loadSavedExports();
								exports[name] = serializeCurrentData();
								writeSavedExports(exports);
								handle?.close();
							};
							if (Object.prototype.hasOwnProperty.call(loadSavedExports(), name)) {
								openConfirmWindow("export-overwrite-confirm", "Overwrite Export", [
									"{WHITE}An export with this name already exists:",
									`{WHITE}${name}`,
									"{WHITE}Replace it with the current data?"
								], "{RED}Overwrite", save);
								return;
							}
							save();
						}
					})
				]
			})
		]
	}, DATA_WINDOW_GROUP);
}

export function openImportWindow(): void {
	if (typeof ui === "undefined") return;

	let handle: OpenWindow | undefined;
	const exportsListStore = store<string[][]>([]);
	const selectedRow = store<{ row: number; column: number } | null>(null);
	let exportNames: string[] = [];
	let selectedName: string | undefined;

	exportNames = Object.keys(loadSavedExports());
	exportsListStore.set(exportNames.map(n => [n]));

	/** Reads the selected export, showing an error when nothing is selected or it cannot be read. */
	function readSelectedExport(): ParsedData | undefined {
		if (!selectedName) {
			showError("No export selected", "Select an export from the list first.");
			return undefined;
		}
		const serialized = loadSavedExports()[selectedName];
		const imported = typeof serialized === "string" ? parseExport(serialized) : undefined;
		if (!imported) {
			showError("Import failed", `The export "${selectedName}" could not be read. Nothing was imported.`);
		}
		return imported;
	}

	function doOverwrite(): void {
		const name = selectedName;
		const imported = readSelectedExport();
		if (!imported) return;
		openConfirmWindow("import-overwrite-confirm", "Import Overwrite", [
			"{WHITE}Are you sure?",
			"{WHITE}This replaces all current fireworks data with:",
			`{WHITE}${name}`,
			...newerVersionWarning(imported.version)
		], "{RED}Yes", () => {
			handle?.close();
			applyOverwrite(imported);
		});
	}

	function doAdd(): void {
		const imported = readSelectedExport();
		if (!imported) return;
		const add = (): void => {
			const conflicts = findConflicts(imported);
			handle?.close();
			if (hasConflicts(conflicts)) {
				openConflictWindow(imported, conflicts, keepNew => applyMerge(imported, keepNew));
			} else {
				applyMerge(imported, false);
			}
		};
		const warning = newerVersionWarning(imported.version);
		if (warning.length > 0) {
			openConfirmWindow("import-newer-version", "Newer Fireworks Plugin Version", warning, "Import anyway", add);
			return;
		}
		add();
	}

	function doDelete(): void {
		if (!selectedName) return;
		const exports = loadSavedExports();
		delete exports[selectedName];
		writeSavedExports(exports);
		exportNames = Object.keys(exports);
		exportsListStore.set(exportNames.map(n => [n]));
		selectedName = undefined;
		selectedRow.set(null);
	}

	handle = openPopupWindow("import-data", {
		title: "Import Fireworks Data",
		width: 380,
		height: 240,
		padding: 8,
		position: windowPos(),
		colours: [Colour.DarkBlue, Colour.Grey],
		direction: LayoutDirection.Vertical,
		content: [
			label({ text: "Select an export to import:" }),
			listview({
				items: exportsListStore,
				columns: [{ header: "Name", width: "1w" }],
				width: "1w",
				height: 160,
				canSelect: true,
				selectedCell: selectedRow,
				onClick: row => {
					selectedRow.set({ row, column: 0 });
					selectedName = exportNames[row];
				}
			}),
			flexible({
				direction: LayoutDirection.Horizontal,
				content: [
					colouredButton({
						text: "Cancel",
						width: 70,
						height: 22,
						colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
						onClick: () => handle?.close()
					}),
					colouredButton({
						text: "{WHITE}Import Overwrite",
						width: 120,
						height: 22,
						colour:Colour.LightBlue, colourDark: Colour.DarkBlue, colourLight: Colour.IcyBlue,
						onClick: doOverwrite
					}),
					colouredButton({
						text: "{WHITE}Import Add",
						width: 90,
						height: 22,
						colour:  Colour.SaturatedGreen, colourDark: Colour.GrassGreenDark, colourLight: Colour.BrightGreen,
						onClick: doAdd
					}),
					colouredButton({
						text: "{WHITE}Delete",
						width: 70,
						height: 22,
						colour: Colour.SaturatedRed, colourDark: Colour.BordeauxRedDark, colourLight: Colour.BrightRed,
						onClick: doDelete
					})
				]
			})
		]
	}, DATA_WINDOW_GROUP);
}