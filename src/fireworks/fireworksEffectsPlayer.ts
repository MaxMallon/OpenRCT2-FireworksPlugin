import { Colour } from "openrct2-flexui";
import { counterGravity1sec, EntityOrientation, getEntityOrientation, RotatePolarAngles, RotateVectorByPolarAngles } from "./helpers";
import { cloneEffect, cloneGroundEffect, cloneLoad, cloneShellBlueprint } from "./cloneHelpers";
import { ColourOverridable, ColourOverrideSlot } from "./structures/ColourStructures";
import { resolveLaunchSitePosition } from "./persistent";
import { IncrementDelayedShotsCount, IncrementLaunchedShotsCount, IncrementSkippedShotsCount, SpawnLight, SpawnLightCluster } from "./particleSpawner";
import * as persistent from "./persistent";
import { TrailEffect } from "./structures/effects/EmitterEffects/trailEffect";
import type { PlaybackState, SerializedPlayerState, SerializedExplosion } from "./parkStorage";
import { decodeEffect } from "./parkStorage";
import { EmitterEffect, Effect, EffectType, SequenceProducingEffect, setEmitterRuntime, setSequenceLauncher } from "./structures/Effect";
import { Shell, GroundEffect, ShellFactorySource, ShotHeadType, setShellLauncher, setGroundEffectLauncher } from "./structures/Firework";
import { SequenceEntry, Sequence, SequenceItemType } from "./structures/Sequence";
import { ShellLoad } from "./structures/ShellLoad";
import { Load } from "./structures/Load";
import { fireworkAudio } from "../audio/fireworkAudio";

// ==================== FireworksPlayer class ====================

let FireworksToExplode: ShellLoad[] = []; //fireworks in air, counting down to explode
let FireworksToEmit: EmitterEffect[] = []; //fireworks emitting constant effects
let activePlayers: FireworksPlayer[] = []; //players playing stuff

type OrientedEmitter = EmitterEffect & {
	dynamicOrientation?: boolean;
	/** Orientation the angles currently reflect; null when the entity has none. */
	orientationCurrent?: EntityOrientation | null;
	orientationBasePhases?: { azimuth?: number; tilt?: number }[];
	orientationBaseAngle?: { azimuth: number; tilt: number };
	phases?: { azimuth?: number; tilt?: number }[];
	azimuth?: number;
	tilt?: number;
	randomAngle?: boolean;
};

/** Outcome of trying to light one shot. */
enum ShotResult {
	Fired,
	/** No particle could be spawned right now; the same shot can succeed on a later tick. */
	TooManyParticles,
	/** The shot refers to something that does not exist, so it can never succeed. */
	Invalid
}

class FireworksPlayer {
	readonly fireworksToBeShot: SequenceEntry[] = [];
	/** Accumulated tick delay from failed shots. All planned times are shifted forward by this amount. */
	tickOffset: number = 0;
	/** Palette handed down from the outer sequence entry that spawned this player, for chained nested overrides. */
	inheritedPalette?: (Colour | undefined)[];
	/** Names of the named sequences this player is nested in, outermost first and ending with its own. */
	sequencePath: string[] = [];

	get isIdle(): boolean {
		return this.fireworksToBeShot.length === 0;
	}

	/** Load a single shell to fire immediately. */
	loadShell(shell: Shell): void {
		this.fireworksToBeShot.length = 0;
		this.fireworksToBeShot.push(new SequenceEntry(shell.name, SequenceItemType.Shell, 0, 0, true, shell));
	}

	/**
	 * Load the direct items of a sequence into this player's shot queue.
	 * Each item's absolute fire tick = item.cumulativeTimeTillLight + offset.
	 * Nested sequence entries are kept as-is and spawn child players when their tick arrives.
	 */
	loadSequenceItems(sequence: Sequence, offset: number, parentPath: string[] = []): void {
		const sequenceName = sequence.name;
		this.sequencePath = sequenceName ? [...parentPath, sequenceName] : [...parentPath];
		this.fireworksToBeShot.length = 0;
		for (let i = 0; i < sequence.items.length; i++) {
			const item = sequence.items[i];
			this.fireworksToBeShot.push(new SequenceEntry(
				item.itemName,
				item.itemType,
				item.timeTillLight,
				normalizeFrame(item.cumulativeTimeTillLight) + offset,
				item.nextItemAfterEnd,
				item.runtimeItem,
				item.positionOverride,
				item.colourOverrides.map((value, index) => ColourOverrideSlot.fromParkData(value, index + 1)),
				item.colourOverrideMode,
				item.colourOverrideSequenceName,
				item.runtimeRebuild
			));
		}
		this.fireworksToBeShot.sort((a, b) => a.cumulativeTimeTillLight - b.cumulativeTimeTillLight);
	}

	playerTick(): void {
		while (this.fireworksToBeShot.length > 0 && persistent.effectTick >= this.fireworksToBeShot[0].cumulativeTimeTillLight + this.tickOffset) {
			const scheduledEntry = this.fireworksToBeShot.shift()!;

			// Sequence entry: spawn a child player for that sequence's own items.
			// Bake this player's accumulated tickOffset into the child's sequence offset so
			// the child's absolute times are already correct and it can start with tickOffset = 0.
			if (scheduledEntry.itemType === SequenceItemType.Sequence) {
				// A sequence that is already playing further up this chain is not started again,
				// so a sequence that contains itself cannot spawn players without end.
				const nestedName = scheduledEntry.itemName;
				if (nestedName && this.sequencePath.indexOf(nestedName) >= 0) continue;
				const seq = scheduledEntry.runtimeItem instanceof Sequence
					? scheduledEntry.runtimeItem as Sequence
					: persistent.resolveSequence(scheduledEntry.itemName);
				if (seq) {
					const ownPalette = resolveEntryColourPalette(scheduledEntry, this.inheritedPalette);
					const childPalette = ownPalette.some(colour => colour !== undefined) ? ownPalette : this.inheritedPalette;
					AddFireworksPlayer(seq, scheduledEntry.cumulativeTimeTillLight + this.tickOffset, childPalette, this.sequencePath);
				}
				continue;
			}

			const result = this.lightEntry(scheduledEntry);
			if (result === ShotResult.TooManyParticles && persistent.interruptWhenTooManyParticles) {
				// Put the failed shot back and push all of this player's remaining shots
				// forward by one tick so it retries next frame without skipping anything.
				this.fireworksToBeShot.unshift(scheduledEntry);
				this.tickOffset++;
				IncrementDelayedShotsCount();
				return;
			}
			else if (result !== ShotResult.Fired) {
				IncrementSkippedShotsCount();
			}
		}
	}

	/** Lights the shell or support effect of one entry. */
	private lightEntry(scheduledEntry: SequenceEntry): ShotResult {
		const positionOverride = scheduledEntry.positionOverride;
		if (scheduledEntry.runtimeItem instanceof Shell) {
			const shellClone = cloneShellBlueprint(scheduledEntry.runtimeItem as Shell);
			if (positionOverride) shellClone.position = positionOverride;
			applyEntryColourOverrides(shellClone, scheduledEntry, this.inheritedPalette);
			return tryLightShell(shellClone);
		}
		if (scheduledEntry.runtimeItem instanceof GroundEffect) {
			const groundEffectClone = cloneGroundEffect(scheduledEntry.runtimeItem as GroundEffect);
			if (positionOverride) groundEffectClone.position = positionOverride;
			applyEntryColourOverrides(groundEffectClone, scheduledEntry, this.inheritedPalette, true);
			return tryLightGroundEffect(groundEffectClone);
		}
		if (scheduledEntry.itemType === SequenceItemType.Shell) {
			const shell = persistent.shellMap.get(scheduledEntry.itemName);
			if (!shell) return ShotResult.Invalid;
			const shellClone = cloneShellBlueprint(shell);
			if (positionOverride) shellClone.position = positionOverride;
			applyEntryColourOverrides(shellClone, scheduledEntry, this.inheritedPalette);
			return tryLightShell(shellClone);
		}
		if (scheduledEntry.itemType === SequenceItemType.GroundEffect) {
			const ge = persistent.groundEffectMap.get(scheduledEntry.itemName);
			if (!ge) return ShotResult.Invalid;
			const geToLight = cloneGroundEffect(ge);
			if (positionOverride) geToLight.position = positionOverride;
			applyEntryColourOverrides(geToLight, scheduledEntry, this.inheritedPalette, true);
			return tryLightGroundEffect(geToLight);
		}
		return ShotResult.Invalid;
	}
}

function normalizeFrame(value: number): number {
	if (!isFinite(value)) {
		return 0;
	}

	return Math.max(0, Math.floor(value));
}

function asArray(value: unknown): any[] {
	return Array.isArray(value) ? value : [];
}

/**
 * Whether a head particle is still in the game. Particles are removed early when they fall into water,
 * after which their position and velocity can no longer be read.
 */
function isParticleInGame(particle: CrashedVehicleParticle | null | undefined): particle is CrashedVehicleParticle {
	if (!particle || particle.id === null) return false;
	// Stand-in particles rebuilt from a save have no id and only carry a position.
	if (typeof particle.id !== "number") return true;
	return !!map.getEntity(particle.id);
}

// ==================== Sequence flattening utilities ====================
// Only for displaying a flattened shot list.

export function collectShotsInRange(sequence: Sequence, startTime: number, endTime: number, collected: SequenceEntry[], offset: number = 0, sequencePath: string[] = [sequence.name]): void {
	for (let index = 0; index < sequence.items.length; index++) {
		const entry = sequence.items[index];
		const absoluteTime = normalizeFrame(entry.cumulativeTimeTillLight) + offset;

		if (entry.itemType === SequenceItemType.Sequence) {
			// A sequence already being walked further up is not entered again.
			const nestedName = entry.itemName;
			if (sequencePath.indexOf(nestedName) >= 0) continue;
			const nested = persistent.resolveSequence(entry.itemName);
			if (nested) {
				collectShotsInRange(nested, startTime, endTime, collected, absoluteTime, [...sequencePath, nestedName]);
			}
			continue;
		}

		if (absoluteTime >= startTime && absoluteTime <= endTime) {
			collected.push(new SequenceEntry(entry.itemName, entry.itemType, 0, absoluteTime, entry.nextItemAfterEnd, entry.runtimeItem, entry.positionOverride, entry.colourOverrides.map((value, index) => ColourOverrideSlot.fromParkData(value, index + 1)), entry.colourOverrideMode, entry.colourOverrideSequenceName));
		}
	}
}

export function flattenScheduledEntryToShots(entry: SequenceEntry, cumulativeOverride?: number, inheritedPalette?: (Colour | undefined)[], sequencePath: string[] = []): SequenceEntry[] {
	const absoluteCumulativeTime = cumulativeOverride === undefined
		? normalizeFrame(entry.cumulativeTimeTillLight)
		: normalizeFrame(cumulativeOverride);

	if (entry.itemType !== SequenceItemType.Sequence) {
		// Bake the chained ancestor palette into the leaf's own slots so previews stay correct without further context.
		const bakedColourOverrides = entry.colourOverrides.map((value, index) => {
			const slot = ColourOverrideSlot.fromParkData(value, index + 1);
			return new ColourOverrideSlot(resolveOverrideSlotColour(slot, inheritedPalette), slot.overridable, slot.enabled, slot.index);
		});
		return [new SequenceEntry(entry.itemName, entry.itemType, 0, absoluteCumulativeTime, entry.nextItemAfterEnd, entry.runtimeItem, entry.positionOverride, bakedColourOverrides, entry.colourOverrideMode, entry.colourOverrideSequenceName)];
	}

	// A sequence already being flattened further up is not entered again.
	const sequenceName = entry.itemName;
	if (sequencePath.indexOf(sequenceName) >= 0) return [];
	const sequence = persistent.resolveSequence(entry.itemName);
	if (!sequence) return [];

	const childPath = [...sequencePath, sequenceName];
	const sequenceOffset = absoluteCumulativeTime;
	const flattenedEntries: SequenceEntry[] = [];
	const ownPalette = resolveEntryColourPalette(entry, inheritedPalette);
	const childPalette = ownPalette.some(colour => colour !== undefined) ? ownPalette : inheritedPalette;

	for (let index = 0; index < sequence.items.length; index++) {
		const child = sequence.items[index];
		const childAbsoluteTime = normalizeFrame(child.cumulativeTimeTillLight) + sequenceOffset;
		const childShots = flattenScheduledEntryToShots(child, childAbsoluteTime, childPalette, childPath);
		for (let shotIndex = 0; shotIndex < childShots.length; shotIndex++) {
			flattenedEntries.push(childShots[shotIndex]);
		}
	}

	return flattenedEntries;
}

export function sortAndNormalizeShotList(queue: SequenceEntry[]): void {
	queue.sort((left, right) => left.cumulativeTimeTillLight - right.cumulativeTimeTillLight);

	let previousCumulativeTime = 0;
	for (let index = 0; index < queue.length; index++) {
		const entry = queue[index];
		entry.cumulativeTimeTillLight = normalizeFrame(entry.cumulativeTimeTillLight);
		entry.timeTillLight = Math.max(0, entry.cumulativeTimeTillLight - previousCumulativeTime);
		previousCumulativeTime = entry.cumulativeTimeTillLight;
	}
}

export function AddFireworkToExplode(load: ShellLoad): void {
	FireworksToExplode.push(load);
}

export function AddFireworkToEmit(effect: EmitterEffect): void
{
	FireworksToEmit.push(effect);
}

export function AddAnchoredEmitterToEmit(effect: EmitterEffect, posOri: CoordsXYZ, velocity: CoordsXYZ): void
{
	if (!(typeof effect.position === "string" && effect.position))
	{
		effect.position    = { x: posOri.x,   y: posOri.y,   z: posOri.z   };
		effect.baseVelocity = { x: velocity.x, y: velocity.y, z: velocity.z }; //Pretty sure this is not needed anymore
	}
	FireworksToEmit.push(effect);
}

export function AddTrailToEmit(timeLeft: number, width: number, density: number, colour1: Colour, colour2: Colour, particle: CrashedVehicleParticle, trailLength: number = 40): void
{
	FireworksToEmit.push(new TrailEffect(timeLeft, width, density, colour1, colour2, particle, trailLength));
}

export function LoadFireworks(fireworks: Shell): void;
export function LoadFireworks(fireworks: Sequence, startTime?: number, endTime?: number): void;
export function LoadFireworks(fireworks: Sequence | Shell, _startTime: number = 0, _endTime: number = Number.MAX_VALUE): void {
	const player = new FireworksPlayer();

	if (fireworks instanceof Shell) {
		// Carry the shell as a runtimeItem so the player can fire it without a registry lookup.
		player.loadShell(fireworks);
	} else {
		// fireworks has been pre-recalculated with absolute tick times by the caller.
		// Load direct items only; nested sequence entries spawn child players at runtime.
		player.loadSequenceItems(fireworks, 0);
	}

	activePlayers = [player];
}

/** Adds a sequence player to the pool without discarding existing players (for concurrent shows). */
export function AddFireworksPlayer(sequence: Sequence, offset: number = 0, inheritedPalette?: (Colour | undefined)[], parentPath: string[] = []): void {
	const player = new FireworksPlayer();
	player.inheritedPalette = inheritedPalette;
	player.loadSequenceItems(sequence, offset, parentPath);
	activePlayers.push(player);
}

/** Clears in-flight effects and player queues without stopping the loop subscription. */
export function ClearFireworksEffects(): void {
	activePlayers = [];
	FireworksToExplode = [];
	FireworksToEmit = [];
}

/**
 * True while any scheduled shots, in-flight shells, or continuous emitters are still live.
 * Untracked particles not counted, fixed margin in the caller covers the tail.
 */
export function isFireworksActivityInProgress(): boolean {
	return activePlayers.length > 0 || FireworksToExplode.length > 0 || FireworksToEmit.length > 0;
}

export function AddFireworksToBeShot(fireworks: Sequence | Shell, startTime: number = 0, endTime: number = Number.MAX_VALUE) {
	if (fireworks instanceof Shell) {
		LoadFireworks(fireworks);
		return;
	}

	LoadFireworks(fireworks, startTime, endTime);
}

let loopSubscription: any;
export function Play(testShot: boolean = false): void {
	if (!loopSubscription) {
		loopSubscription = context.subscribe("interval.tick", FireWorksLoop);		
	}
	if (testShot)
		persistent.setFireworkEffectsActive(true);
}
export function Pause(): void {
	persistent.setFireworkEffectsActive(false);
}
export function Stop(): void {
	activePlayers = [];
	FireworksToExplode = [];
	FireworksToEmit = [];
	if (loopSubscription) {
		loopSubscription.dispose();
		loopSubscription = undefined;
		persistent.setFireworkEffectsActive(false);
	}
}

/**
 * Returns a snapshot of all active players' pending shot queues, suitable for
 * inclusion in the park save file. Call this inside saveParkState().
 */
export function getPlayersSnapshot(): SerializedPlayerState[] {
	return activePlayers.map(player => ({
		fireworksToBeShot: player.fireworksToBeShot.map(entry => entry.toParkData()),
		inheritedPalette: player.inheritedPalette?.map(colour => colour ?? null),
		tickOffset: player.tickOffset,
		sequencePath: [...player.sequencePath]
	}));
}

/** Snapshot of active continuous emitters. */
export function getEmittersSnapshot(): any[] {
	return FireworksToEmit
		.map(e => e.toParkData());
}

/** Snapshot of shells already in-flight (particle entity IDs survive a park save). */
export function getExplosionsSnapshot(): SerializedExplosion[] {
	const result: SerializedExplosion[] = [];
	for (const sl of FireworksToExplode) {
		if (sl.particle == null) continue;
		result.push({ loadName: sl.loadName, timeTillExplode: sl.timeTillExplode, particleId: sl.particle.id ?? -1,
			loadAzimuth: sl.loadAzimuth, loadTilt: sl.loadTilt, siteOrientation: sl.siteOrientation,
			runtimeLoad: sl.runtimeLoad ? sl.runtimeLoad.toParkData() : undefined });
	}
	return result;
}

/**
 * Rebuilds active players from a saved playback state and (re-)starts the loop
 * subscription. Called from loadParkState() when restoring a running show.
 */
export function restorePlayersFromSnapshot(playback: PlaybackState): void {
	// Discard any existing state first.
	activePlayers = [];
	FireworksToExplode = [];
	FireworksToEmit = [];
	if (loopSubscription) {
		loopSubscription.dispose();
		loopSubscription = undefined;
	}

	if (playback.fireworkEffectsActive) {
		for (const playerData of asArray(playback.players)) {
			const player = new FireworksPlayer();
			player.inheritedPalette = Array.isArray(playerData?.inheritedPalette)
				? playerData.inheritedPalette.map((colour: Colour | null) => colour === null ? undefined : colour)
				: undefined;
			player.tickOffset = normalizeFrame(playerData?.tickOffset ?? 0);
			player.sequencePath = asArray(playerData?.sequencePath).map(name => String(name));
			for (const entryData of asArray(playerData?.fireworksToBeShot)) {
				const entry = SequenceEntry.fromParkData(entryData);
				if (entry.runtimeRebuild) {
					const source = decodeEffect(entry.runtimeRebuild.effect);
					if (source instanceof SequenceProducingEffect) {
						entry.runtimeItem = source.buildRuntimeItem(entry.runtimeRebuild.index, entry.runtimeRebuild.origin, entry.runtimeRebuild.shot);
					}
				}
				player.fireworksToBeShot.push(entry);
			}
			if (player.fireworksToBeShot.length > 0) {
				activePlayers.push(player);
			}
		}
	}

	if (typeof map !== "undefined") {
		for (const e of asArray(playback.pendingExplosions)) {
			if (typeof e?.particleId !== "number" || e.particleId < 0) continue;
			const entity = map.getEntity(e.particleId);
			if (!entity) {
				console.log(`Fireworks: the load "${e.loadName || "(inline)"}" of a shell saved in the air does not burst: its particle ${e.particleId} is not in the loaded park`);
				continue;
			}
			const runtimeLoad = e.runtimeLoad ? Load.fromParkData(e.runtimeLoad, decodeEffect) : undefined;
			const particle = entity as CrashedVehicleParticle;
			// Saves from before end bursts went by the particle hold a countdown to the particle's last tick instead
			const timeTillExplode = e.timeTillExplode >= particle.timeToLive - 1 ? ShellLoad.explodeAtEnd : e.timeTillExplode;
			FireworksToExplode.push(new ShellLoad(String(e.loadName ?? ""), timeTillExplode, particle, runtimeLoad, e.loadAzimuth, e.loadTilt, e.siteOrientation));
		}
	}

	for (const emitterData of asArray(playback.pendingEmitters)) {
		const effect = decodeEffect(emitterData);
		if (effect instanceof EmitterEffect) {
			const dynamic = effect as OrientedEmitter;
			if (emitterData.dynamicOrientation) {
				dynamic.dynamicOrientation = true;
				dynamic.orientationBasePhases = emitterData.orientationBasePhases;
				dynamic.orientationBaseAngle = emitterData.orientationBaseAngle;
			}
			// Re-link game-entity particles saved by ID (Tourbillion, SingularFish, etc.)
			if (typeof map !== "undefined" && typeof emitterData.particleId === "number" && emitterData.particleId >= 0) {
				const p = map.getEntity(emitterData.particleId);
				if (p) (effect as any).particle = p;
			}
			FireworksToEmit.push(effect);
		}
	}

	if (activePlayers.length > 0 || FireworksToExplode.length > 0 || FireworksToEmit.length > 0) {
		loopSubscription = context.subscribe("interval.tick", FireWorksLoop);
	}
}

/** Rotates an effect's own azimuth/tilt (if it has them, directly or per-item, like Precision Burst) by the shell's load orientation, without mutating the shared blueprint. */
function applyLoadRotation<T extends Effect>(effect: T, loadAzimuth: number, loadTilt: number, loadRoll: number = 0, skipSiteSequence: boolean = false): T {
	if (loadAzimuth === 0 && loadTilt === 0 && loadRoll === 0) return effect;
	// Shots of sequence effects follow their launch site and are oriented when they fire; rotating the effect too would apply it twice
	if (skipSiteSequence && effect instanceof SequenceProducingEffect && effect.launchSite) return effect;
	const angled = effect as unknown as { azimuth?: number; tilt?: number };
	const withItems = effect as unknown as { items?: { azimuth?: number; tilt?: number }[] };
	const withPhases = effect as unknown as { phases?: { azimuth?: number; tilt?: number }[] };
	const based = effect as unknown as { azimuthBase?: number; tiltBase?: number };
	const hasBaseAngle = typeof based.azimuthBase === "number" && typeof based.tiltBase === "number";
	const hasOwnAngle = typeof angled.azimuth === "number" || typeof angled.tilt === "number" || hasBaseAngle;
	const hasItemAngles = Array.isArray(withItems.items);
	const hasPhaseAngles = Array.isArray(withPhases.phases);
	if (!hasOwnAngle && !hasItemAngles && !hasPhaseAngles) return effect;

	const rotated = cloneEffect(effect);
	const rotatedAngled = rotated as unknown as { azimuth?: number; tilt?: number };
	if (!(rotated as unknown as { randomAngle?: boolean }).randomAngle
		&& typeof rotatedAngled.azimuth === "number" && typeof rotatedAngled.tilt === "number") {
		const angles = RotatePolarAngles(rotatedAngled.azimuth, rotatedAngled.tilt, loadAzimuth, loadTilt, loadRoll);
		rotatedAngled.azimuth = angles.azimuth;
		rotatedAngled.tilt = angles.tilt;
	}

	if (hasBaseAngle) {
		const rotatedBased = rotated as unknown as { azimuthBase: number; tiltBase: number };
		const angles = RotatePolarAngles(rotatedBased.azimuthBase, rotatedBased.tiltBase, loadAzimuth, loadTilt, loadRoll);
		rotatedBased.azimuthBase = angles.azimuth;
		rotatedBased.tiltBase = angles.tilt;
	}

	const rotatedItems = rotated as unknown as {
		items?: { azimuth?: number; tilt?: number; randomAngle?: boolean; loadAzimuth?: number; loadTilt?: number; loadRandomAngle?: boolean }[]
	};
	if (Array.isArray(rotatedItems.items)) {
		rotatedItems.items = rotatedItems.items.map(item => {
			const adjusted = { ...item };
			if (!(adjusted as { randomAngle?: boolean }).randomAngle) {
				const angles = RotatePolarAngles(item.azimuth ?? 0, item.tilt ?? 0, loadAzimuth, loadTilt, loadRoll);
				adjusted.azimuth = angles.azimuth;
				adjusted.tilt = angles.tilt;
			}
			if (!(adjusted as { loadRandomAngle?: boolean }).loadRandomAngle) {
				const loadAngles = RotatePolarAngles(item.loadAzimuth ?? 0, item.loadTilt ?? 0, loadAzimuth, loadTilt, loadRoll);
				adjusted.loadAzimuth = loadAngles.azimuth;
				adjusted.loadTilt = loadAngles.tilt;
			}
			return adjusted;
		});
	}

	const rotatedPhases = rotated as unknown as { phases?: { azimuth?: number; tilt?: number }[] };
	if (Array.isArray(rotatedPhases.phases)) {
		rotatedPhases.phases = rotatedPhases.phases.map(phase => {
			const angles = RotatePolarAngles(phase.azimuth ?? 0, phase.tilt ?? 0, loadAzimuth, loadTilt, loadRoll);
			return { ...phase, azimuth: angles.azimuth, tilt: angles.tilt };
		});
	}

	return rotated as unknown as T;
}

export function explodeLoad(load: Load, posOri: CoordsXYZ, velocity: CoordsXYZ, loadAzimuth: number = 0, loadTilt: number = 0, siteOrientation?: EntityOrientation): void {
	load.effects.forEach(effect => {
		const localEffect = applyLoadRotation(effect, loadAzimuth, loadTilt);
		const rotatedEffect = siteOrientation
			? applyLoadRotation(localEffect, siteOrientation.azimuth, siteOrientation.tilt, siteOrientation.roll, true)
			: localEffect;
		if (rotatedEffect instanceof EmitterEffect) {
			const emitter = cloneEffect(rotatedEffect) as EmitterEffect;
			if (siteOrientation && typeof emitter.position === "string" && emitter.position) {
				const local = localEffect as OrientedEmitter;
				const dynamic = emitter as OrientedEmitter;
				if (local.phases && local.phases.length > 0) {
					dynamic.dynamicOrientation = true;
					dynamic.orientationBasePhases = local.phases.map(phase => ({ ...phase }));
				}
				if (localEffect.type === EffectType.RomanCandle && !local.randomAngle && typeof local.azimuth === "number" && typeof local.tilt === "number") {
					dynamic.dynamicOrientation = true;
					dynamic.orientationBaseAngle = { azimuth: local.azimuth, tilt: local.tilt };
				}
				if (dynamic.dynamicOrientation) dynamic.orientationCurrent = { ...siteOrientation };
			}
			AddAnchoredEmitterToEmit(emitter, posOri, velocity);
			return;
		}
		rotatedEffect.Make(posOri, velocity);
	});
}

/** Says why a shell's load does not burst, which is never meant to happen. */
function logDroppedBurst(shellLoad: ShellLoad, reason: string): void {
	console.log(`Fireworks: the load "${shellLoad.loadName || "(inline)"}" of a shell in the air does not burst: ${reason}`);
}

function explodeShellLoad(shellLoad: ShellLoad): void {
	// Without its head particle the shell has no position to burst at, so the load is dropped.
	const particle = shellLoad.particle;
	const particleId = particle?.id;
	if (!isParticleInGame(particle)) {
		logDroppedBurst(shellLoad, `its particle ${particleId ?? "(none)"} is gone`);
		return;
	}
	const load = shellLoad.runtimeLoad ?? persistent.loadMap.get(shellLoad.loadName);
	if (!load) {
		logDroppedBurst(shellLoad, "there is no load of that name");
		return;
	}
	const velocity = particle.acceleration;
	if (!velocity) {
		logDroppedBurst(shellLoad, `its particle ${particle.id} has no velocity`);
		return;
	}
	const position = { x: particle.x, y: particle.y, z: particle.z };
	if (load.hasBurst()) fireworkAudio.playShellBurst(load.getSize(), position);
	explodeLoad(load, position, { x: velocity.x, y: velocity.y, z: velocity.z }, shellLoad.loadAzimuth, shellLoad.loadTilt, shellLoad.siteOrientation);
}

function lightShell(shell: Shell): boolean {
	return tryLightShell(shell) === ShotResult.Fired;
}

function tryLightShell(shell: Shell): ShotResult {
	let particle;
	const siteOrientation = getLaunchSiteOrientation(shell.position);
	let pos = withOffset(resolveLaunchSitePosition(shell.position), rotateOffset(shell.positionOffset, siteOrientation));
	if (shell.factorySource == ShellFactorySource.Ground) {
		if (siteOrientation) {
			const trajectory = RotatePolarAngles(shell.azimuth, shell.tilt, siteOrientation.azimuth, siteOrientation.tilt, siteOrientation.roll);
			shell.azimuth = trajectory.azimuth;
			shell.tilt = trajectory.tilt;
		}
		shell.CalculateVelocityVector();
	}
	if (!pos)
		return ShotResult.Invalid;
	if (shell.headType == ShotHeadType.Small)
		particle = SpawnLight(pos, shell.velocity, shell.shellColours.headColour.colour, shell.shellColours.headColour.colour, shell.delay + 1, true);
	else if (shell.headType == ShotHeadType.Big)
		particle = SpawnLightCluster(pos, shell.velocity, shell.shellColours.headColour.colour, shell.delay + 1, 5, true);
	else
		return ShotResult.Invalid;
	if (!particle){
		IncrementDelayedShotsCount();
		return ShotResult.TooManyParticles;
	}
	IncrementLaunchedShotsCount();
	// A shell that another effect bursts out in the air was never launched from the ground.
	if (shell.factorySource !== ShellFactorySource.Burst) {
		if (shell.isComet) {
			fireworkAudio.playSmallLaunch(shell.timeTillStall, pos);
		}
		else {
			const load = shell.load.runtimeLoad ?? persistent.loadMap.get(shell.load.loadName);
			fireworkAudio.playShellLaunch(shell.timeTillStall, load?.getSize() ?? Load.defaultSize, pos);
		}
	}
	if (shell.trail)
		AddTrailToEmit(shell.delay + 1, shell.trailWidth, shell.trailDensity, shell.shellColours.trail1Colour.colour, shell.shellColours.trail2Colour.colour, particle, shell.trailLength);

	// Roll a fresh load orientation for this launch; every load fired by this shell shares it.
	const loadAzimuth = shell.loadRandomAngle ? Math.random() * 360 : shell.loadAzimuth;
	const loadTilt = shell.loadRandomAngle ? Math.random() * 360 : shell.loadTilt;
	const loadSiteOrientation = shell.loadRandomAngle ? undefined : siteOrientation;

	for (let i = 0; i < shell.ascendEffects.length; i++) {
		const ascend = shell.ascendEffects[i];
		let ascendTime = ascend.timeTillExplode;
		if (ascendTime !== ShellLoad.explodeAtEnd && shell.randomness > 0) {
			// Scale explicit ascend-load delays by the same height factor rolled for the
			// launch, clamped so they still fire before the shell's own burst.
			const factor = shell.lastHeightRandomnessFactor || 1;
			ascendTime = Math.min(Math.max(0, Math.round(ascendTime * factor)), Math.max(0, particle.timeToLive - 1));
		}
		AddFireworkToExplode(new ShellLoad(ascend.loadName, ascendTime, particle, ascend.runtimeLoad, loadAzimuth, loadTilt, loadSiteOrientation));
	}
	AddFireworkToExplode(new ShellLoad(shell.load.loadName, ShellLoad.explodeAtEnd, particle, shell.load.runtimeLoad, loadAzimuth, loadTilt, loadSiteOrientation));
	return ShotResult.Fired;
}

// ==================== Main loop ====================

/**
 * Whether a shell's load bursts this tick. A load that bursts at the end of the flight goes by its particle's own
 * lifetime and bursts on the particle's last tick, so it cannot miss it when the game runs a tick or so without the
 * plugin, as after loading a park; other loads count down their own time.
 */
function isDueToBurst(shellLoad: ShellLoad): boolean {
	if (shellLoad.timeTillExplode === ShellLoad.explodeAtEnd) {
		const particle = shellLoad.particle;
		return !isParticleInGame(particle) || particle.timeToLive <= 1;
	}
	shellLoad.timeTillExplode--;
	return shellLoad.timeTillExplode <= 0;
}

export function MakeLaunchedFireworks(): void {
	for (let i = 0; i < FireworksToExplode.length; i++) {
		const firework = FireworksToExplode[i];
		if (isDueToBurst(firework)) {
			explodeShellLoad(firework);
			FireworksToExplode.splice(i, 1);
			i--;
		}
	}
}

/** Runs one tick of an emitter; returns whether it is finished and leaves the queue. */
function emitOnce(firework: EmitterEffect): boolean {
	// An emitter that rides on a particle ends with that particle.
	const carrier = (firework as unknown as { particle?: CrashedVehicleParticle | null }).particle;
	if (carrier && !isParticleInGame(carrier)) return true;
	if ((firework as OrientedEmitter).dynamicOrientation) followSiteOrientation(firework as OrientedEmitter);
	// An emitter whose launch site no longer exists has nowhere to emit from.
	const pos = resolveLaunchSitePosition(firework.position);
	if (!pos) return true;
	const vel = firework.baseVelocity ?? { x: 0, y: 0, z: counterGravity1sec };
	firework.Make(pos, vel);
	return firework.timeLeft <= 0;
}

export function MakeContinousFireworks(): void {
	for (let i = 0; i < FireworksToEmit.length; i++) {
		const firework = FireworksToEmit[i];
		if (emitOnce(firework)) {
			FireworksToEmit.splice(i, 1);
			i--;
		}
	}
}

export function RunShowOrSequence(): void {
	if (!persistent.fireworkEffectsActive) return;
	const count = activePlayers.length;
	for (let i = 0; i < count; i++) {
		activePlayers[i].playerTick();
	}
	persistent.incrementEffectTick();
}

//Main loop that makes fireworks work
export function FireWorksLoop(): void {
	MakeLaunchedFireworks();
	MakeContinousFireworks();

	if (persistent.fireworkEffectsActive) {
		// Snapshot count so child players spawned this tick start next frame.
		const playerCount = activePlayers.length;
		for (let i = 0; i < playerCount; i++) {
			activePlayers[i].playerTick();
		}
		// Remove players that have fired all their shots.
		for (let i = playerCount - 1; i >= 0; i--) {
			if (activePlayers[i].isIdle) {
				activePlayers.splice(i, 1);
			}
		}
	}

	persistent.incrementEffectTick();

}

setShellLauncher(lightShell);
setEmitterRuntime({ addEmitter: AddFireworkToEmit, addTrail: AddTrailToEmit });

function withOffset(pos: CoordsXYZ | undefined, offset: CoordsXYZ | undefined): CoordsXYZ | undefined {
	if (!pos || !offset) return pos;
	return { x: pos.x + offset.x, y: pos.y + offset.y, z: pos.z + offset.z };
}

function rotateOffset(offset: CoordsXYZ | undefined, orientation: EntityOrientation | undefined): CoordsXYZ | undefined {
	if (!offset || !orientation) return offset;
	return RotateVectorByPolarAngles(offset, orientation.azimuth, orientation.tilt, orientation.roll);
}

function lightGroundEffect(groundEffect: GroundEffect): boolean {
	return tryLightGroundEffect(groundEffect) === ShotResult.Fired;
}

function tryLightGroundEffect(groundEffect: GroundEffect): ShotResult {
	const orientation = getLaunchSiteOrientation(groundEffect.position);
	const pos = withOffset(groundEffect.positionCoords ?? resolveLaunchSitePosition(groundEffect.position), rotateOffset(groundEffect.positionOffset, orientation));
	if (pos) {
		// Sequence-producing effects follow the launch site (which may be attached to a moving entity) for every shot they generate
		const site = groundEffect.position;
		for (const effect of groundEffect.effects) {
			if (effect instanceof SequenceProducingEffect) effect.launchSite = site || undefined;
		}
	}
	if (!pos)
		return ShotResult.Invalid;
	explodeLoad(new Load(groundEffect.effects), pos, { x: 0, y: 0, z: 0 }, 0, 0, orientation);
	return ShotResult.Fired;
}

/** Orientation of the entity a named launch site is attached to, if any. */
export function getLaunchSiteOrientation(position: string | CoordsXYZ): EntityOrientation | undefined {
	if (typeof position !== "string" || typeof map === "undefined") return undefined;
	const site = persistent.getLaunchSiteByName(position);
	if (!site || site.entityId === undefined) return undefined;
	const entity = map.getEntity(site.entityId);
	return entity ? getEntityOrientation(entity) : undefined;
}

/** Re-aims an emitter that follows an entity once that entity's orientation differs from the one its angles reflect. */
function followSiteOrientation(effect: OrientedEmitter): void {
	const orientation = getLaunchSiteOrientation(effect.position);
	const current = effect.orientationCurrent;
	if (current !== undefined && (orientation
		? current !== null && current.azimuth === orientation.azimuth && current.tilt === orientation.tilt && current.roll === orientation.roll
		: current === null)) return;
	effect.orientationCurrent = orientation ? { ...orientation } : null;

	const rotate = (azimuth: number, tilt: number): { azimuth: number; tilt: number } => orientation
		? RotatePolarAngles(azimuth, tilt, orientation.azimuth, orientation.tilt, orientation.roll)
		: { azimuth, tilt };
	const basePhases = effect.orientationBasePhases;
	if (basePhases && basePhases.length > 0) {
		effect.phases = (effect.phases ?? basePhases).map((phase, index) => {
			const base = basePhases[Math.min(index, basePhases.length - 1)];
			return { ...phase, ...rotate(base.azimuth ?? 0, base.tilt ?? 0) };
		});
	}
	const baseAngle = effect.orientationBaseAngle;
	if (baseAngle) {
		const angles = rotate(baseAngle.azimuth, baseAngle.tilt);
		effect.azimuth = angles.azimuth;
		effect.tilt = angles.tilt;
	}
}

setGroundEffectLauncher(lightGroundEffect);

setSequenceLauncher(sequence => AddFireworksPlayer(sequence, persistent.effectTick));

/**
 * Called from startup() after all modules have initialised. Registers the
 * snapshot/restore callbacks with persistent.ts so saveParkState/loadParkState
 * can include active player queues. Must be called BEFORE the first loadParkState().
 */
export function initPlayerCallbacks(): void {
	persistent.registerPlayerCallbacks(getPlayersSnapshot, restorePlayersFromSnapshot);
	persistent.registerExplosionsCallback(getExplosionsSnapshot);
	persistent.registerEmittersCallback(getEmittersSnapshot);
}

// A manual palette slot marked "overridable" itself pulls its colour from the ancestor sequence's palette (nested sequences).
function resolveOverrideSlotColour(slot: ColourOverrideSlot, inheritedPalette?: (Colour | undefined)[]): Colour {
	if (slot.overridable && inheritedPalette) {
		const replacement = inheritedPalette[slot.index - 1];
		if (replacement !== undefined) return replacement;
	}
	return slot.colour;
}

// Builds the 10-colour palette this entry hands to its own effects (manual mode) or its children (nested sequences).
function resolveEntryColourPalette(entry: SequenceEntry, inheritedPalette?: (Colour | undefined)[]): (Colour | undefined)[] {
	if (entry.colourOverrideMode === "colour sequence") {
		return persistent.GetConfiguredColourSequence(entry.colourOverrideSequenceName, false) ?? [];
	}
	// Disabled manual slots leave the effect's own colour untouched rather than forcing Colour.Invisible.
	return entry.colourOverrides.map(value => value.enabled ? resolveOverrideSlotColour(value, inheritedPalette) : undefined);
}

function applyEntryColourOverrides(item: Shell | GroundEffect, entry: SequenceEntry, inheritedPalette?: (Colour | undefined)[], overrideEmitterPosition: boolean = false): void {
	const selected = resolveEntryColourPalette(entry, inheritedPalette);
	const hasSelectedColour = selected.some(colour => colour !== undefined);
	const positionOverride = entry.positionOverride;
	if (!hasSelectedColour && !(overrideEmitterPosition && positionOverride)) return;
	const resolve = (value: ColourOverridable): ColourOverridable => {
		if (!value.overridable) return value;
		const replacement = selected[Math.min(Math.max(0, value.index - 1), selected.length - 1)];
		return replacement === undefined ? value : new ColourOverridable(replacement, value.overridable, value.index);
	};
	const applyingLoads = new Set<Load>();
	const applyToLoad = (source: Load): Load => {
		const overriddenLoad = cloneLoad(source);
		if (applyingLoads.has(source)) return overriddenLoad;
		applyingLoads.add(source);
		overriddenLoad.effects.forEach(applyToEffect);
		applyingLoads.delete(source);
		return overriddenLoad;
	};
	const applyToEffect = (effect: Effect): void => {
		if (overrideEmitterPosition && positionOverride && effect instanceof EmitterEffect) effect.position = positionOverride;
		if (hasSelectedColour || (overrideEmitterPosition && positionOverride)) effect.applyNestedLoadOverrides(persistent.resolveLoad, applyToLoad);
		if (hasSelectedColour) {
			effect.applyColourOverride(resolve);
		}
	};
	// Shells resolve their burst load by name at explosion time, so give them an overridden runtime copy instead.
	const applyToShellLoad = (shellLoad: ShellLoad): void => {
		const resolvedLoad = shellLoad.runtimeLoad ?? persistent.resolveLoad(shellLoad.loadName);
		if (!resolvedLoad) return;
		shellLoad.runtimeLoad = applyToLoad(resolvedLoad);
	};
	if (item instanceof Shell) {
		if (hasSelectedColour) {
			item.shellColours.headColour = resolve(item.shellColours.headColour);
			item.shellColours.trail1Colour = resolve(item.shellColours.trail1Colour);
			item.shellColours.trail2Colour = resolve(item.shellColours.trail2Colour);
		}
		applyToShellLoad(item.load);
		item.ascendEffects.forEach(applyToShellLoad);
		return;
	}
	item.effects.forEach(applyToEffect);
}

export function getSequenceEntrySprite(entry: SequenceEntry): string {
	if (entry.itemType === SequenceItemType.Shell) {
		const shell = entry.runtimeItem instanceof Shell ? entry.runtimeItem : persistent.shellMap.get(entry.itemName);
		if (!shell) return "";
		const clone = cloneShellBlueprint(shell);
		applyEntryColourOverrides(clone, entry);
		return clone.GetSpriteString();
	}
	if (entry.itemType === SequenceItemType.GroundEffect) {
		const effect = entry.runtimeItem instanceof GroundEffect ? entry.runtimeItem : persistent.groundEffectMap.get(entry.itemName);
		if (!effect) return "";
		const clone = cloneGroundEffect(effect);
		applyEntryColourOverrides(clone, entry, undefined, true);
		return clone.GetSpriteString();
	}
	return "";
}