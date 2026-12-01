import { Colour } from "openrct2-flexui";
import { ColourSequence } from "./structures/ColourStructures";
import { ShellOfShellsEffect } from "./structures/effects/burstEffects/shellOfShellsEffect";
import { CometFanEffect } from "./structures/effects/burstEffects/cometFanEffect";
import { BatteryEffect } from "./structures/effects/sequenceEffects/batteryEffect";
import { MicroBurstEffect } from "./structures/effects/burstEffects/microBurstEffect";
import { PalmEffect, SprayBurstEffect } from "./structures/effects/burstEffects/palmEffect";
import { PictEffect } from "./structures/effects/burstEffects/pictEffect";
import { RingEffect } from "./structures/effects/burstEffects/ringEffect";
import { SphereEffect } from "./structures/effects/burstEffects/sphereEffect";
import { DiaboloEffect } from "./structures/effects/burstEffects/diaboloEffect";
import { PrecisionBurstEffect } from "./structures/effects/burstEffects/precisionBurstEffect";
import { SprayEffectFromAir, SprayEffectFromGround } from "./structures/effects/burstEffects/sprayEffect";
import { SprayFanEffect } from "./structures/effects/burstEffects/sprayFanEffect";
import { StarEffect } from "./structures/effects/burstEffects/starEffect";
import { CrackleEffect } from "./structures/effects/EmitterEffects/crackleEffect";
import { FountainEffect } from "./structures/effects/EmitterEffects/fountainEffect";
import { RomanCandleEffect } from "./structures/effects/EmitterEffects/romanCandleEffect";
import { UnknownEffect } from "./structures/effects/unknownEffect";
import { CometEffect } from "./structures/effects/burstEffects/cometEffect";
import { FlyingFishEffect } from "./structures/effects/burstEffects/flyingFishEffect";
import { SingularFishEffect } from "./structures/effects/EmitterEffects/singularFishEffect";
import { TrailEffect } from "./structures/effects/EmitterEffects/trailEffect";
import { RocketEffect } from "./structures/effects/EmitterEffects/rocketEffect";
import { ScreamerEffect } from "./structures/effects/EmitterEffects/screamerEffect";
import { TourbillionRisingWispEffect } from "./structures/effects/EmitterEffects/tourbillionRisingWispEffect";
import { Effect } from "./structures/Effect";
import { LaunchSite } from "./structures/LaunchSite";
import { Shell, GroundEffect } from "./structures/Firework";
import { Sequence } from "./structures/Sequence";
import { Load } from "./structures/Load";
import { Show } from "./structures/Show";
import { pluginVersion } from "../pluginInfo";
import type { EntityOrientation } from "./helpers";

interface SerializedPlayerState {
	fireworksToBeShot: any[];
	inheritedPalette?: (Colour | null)[];
	/** Ticks this player's remaining shots are running behind schedule. */
	tickOffset?: number;
	/** Names of the sequences this player is nested in, outermost first. */
	sequencePath?: string[];
}

interface SerializedExplosion {
	loadName: string;
	timeTillExplode: number;
	particleId: number;
	loadAzimuth?: number;
	loadTilt?: number;
	siteOrientation?: EntityOrientation;
	/** Park data of the shell's inline load, when it does not burst a named load as defined. */
	runtimeLoad?: any;
}

interface SerializedShowPlayerState {
	showName: string;
	lastFireTicksElapsed: number;
	lastFireDay: number;
	lastFireMonth: number;
	lastFireYear: number;
	announcementSent: boolean;
}

// Editor states persist the in-progress draft as the domain object's park data,
// plus any editor-only fields that cannot be represented by the domain object.
export interface SerializedLaunchSiteEditorState {
	launchSite?: any;
}

export interface SerializedLoadEditorState {
	load?: any;
	isEffectDeleteMode?: boolean;
}

export interface SerializedShellEditorState {
	shell?: any;
	syncHeightAndDelay?: boolean;
}

export interface SerializedGroundEffectEditorState {
	groundEffect?: any;
	isEffectDeleteMode?: boolean;
}

export interface SerializedSequenceEditorState {
	sequence?: any;
	lockOnTime?: boolean;
	entryEditTimeText?: string;
	entryEditDelayText?: string;
	entryEditIndexText?: string;
	entryEditItemLabel?: string;
	entryEditItemName?: string;
	entryEditItemType?: string;
	entryEditNextItemAfterEnd?: boolean;
	isDeleteMode?: boolean;
	isExpandedView?: boolean;
	lastUsedItemName?: string;
	lastUsedItemType?: string;
	lastUsedItemLabel?: string;
	lastUsedNextItemAfterEnd?: boolean;
}

export interface SerializedShowEditorState {
	show?: any;
}

export interface SerializedColourSequenceEditorState {
	colourSequence?: any;
}

export interface SerializedEditorStates {
	launchSite?: SerializedLaunchSiteEditorState;
	load?: SerializedLoadEditorState;
	shell?: SerializedShellEditorState;
	groundEffect?: SerializedGroundEffectEditorState;
	sequence?: SerializedSequenceEditorState;
	show?: SerializedShowEditorState;
	colourSequence?: SerializedColourSequenceEditorState;
}

interface PlaybackState {
	ticks: number;
	fireworkEffectsActive: boolean;
	interruptWhenTooManyParticles: boolean;
	players: SerializedPlayerState[];
	pendingExplosions?: SerializedExplosion[];
	pendingEmitters?: any[];
	showPlayers?: SerializedShowPlayerState[];
	externalShowTriggerActive?: boolean;
}

/** Stored items of each list that could not be decoded, kept as they were stored. */
export type UndecodedParkItems = { [list: string]: any[] };

export function emptyPlaybackState(): PlaybackState {
	return { ticks: 0, fireworkEffectsActive: false, interruptWhenTooManyParticles: true, players: [] };
}

interface ParkState {
	version: string;
	launchSites: any[];
	loadList: any[];
	shellList: any[];
	groundEffectList: any[];
	sequenceList: any[];
	shotShow: any[];
	colourSequences: any[];
	playback: PlaybackState;
	editors?: SerializedEditorStates;
}

function hasDefinedFireworksData(state: ParkState): boolean
{
	if (
		(state.launchSites?.length ?? 0) > 0 ||
		(state.loadList?.length ?? 0) > 0 ||
		(state.shellList?.length ?? 0) > 0 ||
		(state.groundEffectList?.length ?? 0) > 0 ||
		(state.sequenceList?.length ?? 0) > 0 ||
		(state.shotShow?.length ?? 0) > 0
	)
	{
		return true;
	}

	const savedColourSequences = state.colourSequences;
	if (!Array.isArray(savedColourSequences) || savedColourSequences.length === 0)
	{
		return false;
	}

	const savedPalette = savedColourSequences.map(sequence => ({
		name: sequence?.name,
		colours: sequence?.colours
	}));
	const defaultPalette = defaultColourSequences().map(sequence => ({
		name: sequence.name,
		colours: sequence.colours
	}));

	return JSON.stringify(savedPalette) !== JSON.stringify(defaultPalette);
}

export function defaultColourSequences(): ColourSequence[] {
	return [
		new ColourSequence("Rainbow", [Colour.BrightRed, 
			Colour.LightOrange, Colour.BrightYellow, Colour.BrightGreen, Colour.LightBlue, Colour.BrightPurple]),
		new ColourSequence("RainbowLong", [27, 28, 20, 17, 38, 14, 9, 7, 5, 47]),
		new ColourSequence("Fire", [Colour.BrightRed, Colour.DarkOrange, Colour.BrightYellow, Colour.DarkOrange, Colour.BordeauxRed]),
		new ColourSequence("Sunset", [Colour.BordeauxRed, Colour.SalmonPink, Colour.LightOrange, Colour.BrightYellow, Colour.DarkOrange]),
		new ColourSequence("Ocean", [8, 46, 9, 7, 6]),
		new ColourSequence("Forest", [Colour.DarkGreen, Colour.BrightGreen, Colour.OliveDark, Colour.BrightGreen, Colour.DarkGreen]),
		new ColourSequence("Netherlands", [27, 2, 6]),
		new ColourSequence("Christmas", [27, 11, 2, 18, 2, 11, 27]),
		new ColourSequence("Winter", [7, 1, 2, 8, 10]),
		new ColourSequence("Spring", [41, 44, 17, 31, 14])
	];
}

/** Decodes a stored effect. One that cannot be decoded is kept as an UnknownEffect, which stores it back unchanged. */
export function decodeEffect(effect: any): Effect {
	try {
		return decodeKnownEffect(effect);
	}
	catch (error) {
		console.log(`Fireworks: failed to decode effect "${effect?.className}": ${error}`);
		return UnknownEffect.fromParkData(effect);
	}
}

function decodeKnownEffect(effect: any): Effect {
	switch (effect?.className) {
		case "PalmEffect":
			return PalmEffect.fromParkData(effect);
		case "SprayBurstEffect":
			return SprayBurstEffect.fromParkData(effect);
		case "BigBouqetEffect":
		case "ShellOfShellsEffect":
			return ShellOfShellsEffect.fromParkData(effect, decodeEffect);
		case "TourbillionRisingWispEffect":
			return TourbillionRisingWispEffect.fromParkData(effect);
		case "RocketEffect":
			return RocketEffect.fromParkData(effect, decodeEffect);
		case "ScreamerEffect":
			return ScreamerEffect.fromParkData(effect);
		case "FlyingFishEffect":
			return FlyingFishEffect.fromParkData(effect);
		case "SingularFishEffect":
			return SingularFishEffect.fromParkData(effect);
		case "TrailEffect":
			return TrailEffect.fromParkData(effect);
		case "CometEffect":
			return CometEffect.fromParkData(effect);
		case "CometFanEffect":
			return CometFanEffect.fromParkData(effect);
		case "BatteryEffect":
			return BatteryEffect.fromParkData(effect);
		case "CrackleEffect":
			return CrackleEffect.fromParkData(effect);
		case "FountainEffect":
			return FountainEffect.fromParkData(effect);
		case "RomanCandleEffect":
			return RomanCandleEffect.fromParkData(effect);
		case "MicroBurstEffect":
			return MicroBurstEffect.fromParkData(effect);
		case "PictEffect":
			return PictEffect.fromParkData(effect);
		case "RingEffect":
			return RingEffect.fromParkData(effect);
		case "SphereEffect":
			return SphereEffect.fromParkData(effect);
		case "DiaboloEffect":
			return DiaboloEffect.fromParkData(effect);
		case "PrecisionBurstEffect":
			return PrecisionBurstEffect.fromParkData(effect);
		case "SprayEffectFromAir":
			return SprayEffectFromAir.fromParkData(effect);
		case "SprayEffectFromGround":
			return SprayEffectFromGround.fromParkData(effect);
		case "SprayFanEffect":
			return SprayFanEffect.fromParkData(effect);
		case "StarEffect":
			return StarEffect.fromParkData(effect);
		case "UnknownEffect":
			return UnknownEffect.fromParkData(effect);
		default:
			return UnknownEffect.fromParkData(effect);
	}
}

export function serializeParkState(state: {
	launchSites: LaunchSite[];
	loadMap: Map<string, Load>;
	shellMap: Map<string, Shell>;
	groundEffectMap: Map<string, GroundEffect>;
	sequenceMap: Map<string, Sequence>;
	shotShowMap: Map<string, Show>;
	colourSequences: ColourSequence[];
	playback: PlaybackState;
	editors?: SerializedEditorStates;
	undecoded?: UndecodedParkItems;
}): string {
	// Items that could not be decoded when the park was loaded are stored back as they were.
	const kept = (list: string): any[] => state.undecoded?.[list] ?? [];
	const parkState: ParkState = {
		version: pluginVersion,
		launchSites: [...state.launchSites.map(item => item.toParkData()), ...kept("launchSites")],
		loadList: [...[...state.loadMap.values()].map(item => item.toParkData()), ...kept("loadList")],
		shellList: [...[...state.shellMap.values()].map(item => item.toParkData()), ...kept("shellList")],
		groundEffectList: [...[...state.groundEffectMap.values()].map(item => item.toParkData()), ...kept("groundEffectList")],
		sequenceList: [...[...state.sequenceMap.values()].map(item => item.toParkData()), ...kept("sequenceList")],
		shotShow: [...[...state.shotShowMap.values()].map(item => item.toParkData()), ...kept("shotShow")],
		colourSequences: [...state.colourSequences.map(item => item.toParkData()), ...kept("colourSequences")],
		playback: state.playback,
		editors: state.editors
	};

	return JSON.stringify(parkState);
}

export function deserializeParkState(rawState: string, applyState: {
	setLaunchSites: (value: LaunchSite[]) => void;
	setLoadMap: (value: Map<string, Load>) => void;
	setShellMap: (value: Map<string, Shell>) => void;
	setGroundEffectMap: (value: Map<string, GroundEffect>) => void;
	setSequenceMap: (value: Map<string, Sequence>) => void;
	setShotShowMap: (value: Map<string, Show>) => void;
	setColourSequences: (value: ColourSequence[]) => void;
	resetTransientState: () => void;
	restorePlaybackState?: (playback: PlaybackState) => void;
	restoreEditorState?: (editors?: SerializedEditorStates, decodeEffect?: (effect: any) => Effect) => void;
	onPluginVersionLoaded?: (version: string, hasDefinedData: boolean) => void;
	setUndecodedItems?: (items: UndecodedParkItems) => void;
}): boolean {
	let parsed: ParkState;
	try {
		parsed = JSON.parse(rawState) as ParkState;
	}
	catch (error) {
		console.log(`Fireworks: failed to parse park state: ${error}`);
		return false;
	}

	if (!parsed || typeof parsed.version !== "string") {
		return false;
	}
	applyState.onPluginVersionLoaded?.(parsed.version, hasDefinedFireworksData(parsed));

	// Every stored item is decoded on its own: one that fails is set aside and the rest still load.
	const undecoded: UndecodedParkItems = {};
	const decodeList = <T>(list: string, items: unknown, decode: (item: any) => T): T[] => {
		const decoded: T[] = [];
		for (const item of Array.isArray(items) ? items : []) {
			try {
				decoded.push(decode(item));
			}
			catch (error) {
				console.log(`Fireworks: failed to decode an item of ${list}: ${error}`);
				(undecoded[list] = undecoded[list] ?? []).push(item);
			}
		}
		return decoded;
	};
	const toNameMap = <T extends { name: string }>(items: T[]): Map<string, T> => {
		const byName = new Map<string, T>();
		for (const item of items) {
			if (item.name) byName.set(item.name, item);
		}
		return byName;
	};

	applyState.resetTransientState();
	applyState.setLaunchSites(decodeList("launchSites", parsed.launchSites, item => LaunchSite.fromParkData(item)));
	applyState.setLoadMap(toNameMap(decodeList("loadList", parsed.loadList, item => Load.fromParkData(item, decodeEffect))));
	applyState.setShellMap(toNameMap(decodeList("shellList", parsed.shellList, item => Shell.fromParkData(item, decodeEffect))));
	applyState.setGroundEffectMap(toNameMap(decodeList("groundEffectList", parsed.groundEffectList, item => GroundEffect.fromParkData(item, decodeEffect))));

	const sequenceMap = toNameMap(decodeList("sequenceList", parsed.sequenceList, item => Sequence.fromParkData(item)));
	applyState.setSequenceMap(sequenceMap);
	// fromParkData() recalculates without a lookup (the map isn't fully built yet during
	// decoding), so nextItemAfterEnd gaps that depend on a nested sequence's duration
	// are computed as if that nested sequence had zero length. Redo it now that every
	// sequence is available and registered in persistent state so nested durations (including
	// deeply nested sub-sequences) are correctly folded in.
	const resolveSeq = (name: string, visited: Set<string> = new Set<string>()): Sequence | undefined => {
		if (visited.has(name)) return undefined;
		const s = sequenceMap.get(name);
		if (!s) return undefined;
		visited.add(name);
		s.recalculateCumulativeTimes(0, n => resolveSeq(n, new Set(visited)));
		return s;
	};
	for (const seq of sequenceMap.values()) {
		seq.recalculateCumulativeTimes(0, name => resolveSeq(name));
	}

	applyState.setShotShowMap(toNameMap(decodeList("shotShow", parsed.shotShow, item => Show.fromParkData(item))));

	const storedColourSequences = Array.isArray(parsed.colourSequences) && parsed.colourSequences.length > 0
		? parsed.colourSequences
		: defaultColourSequences().map(item => item.toParkData());
	applyState.setColourSequences(decodeList("colourSequences", storedColourSequences, item => ColourSequence.fromParkData(item)));

	applyState.setUndecodedItems?.(undecoded);

	// Running playback and editor drafts come last and on their own: the definitions above stay loaded if they fail.
	if (applyState.restorePlaybackState) {
		const playback = parsed.playback && typeof parsed.playback === "object" ? parsed.playback : emptyPlaybackState();
		try {
			applyState.restorePlaybackState(playback);
		}
		catch (error) {
			console.log(`Fireworks: failed to restore playback: ${error}`);
		}
	}

	if (applyState.restoreEditorState) {
		try {
			applyState.restoreEditorState(parsed.editors, decodeEffect);
		}
		catch (error) {
			console.log(`Fireworks: failed to restore editor drafts: ${error}`);
		}
	}

	return true;
}

export type { PlaybackState, SerializedPlayerState, SerializedShowPlayerState, SerializedExplosion };
