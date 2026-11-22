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
import { EmitterEffect, Effect, EffectType, SequenceProducingEffect, setSequenceLauncher } from "./structures/Effect";
import { Shell, GroundEffect, ShellFactorySource, ShotHeadType, setShellLauncher, setGroundEffectLauncher } from "./structures/Firework";
import { SequenceEntry, Sequence, SequenceItemType } from "./structures/Sequence";
import { ShellLoad } from "./structures/ShellLoad";
import { Load } from "./structures/Load";

// ==================== FireworksPlayer class ====================

let FireworksToExplode: ShellLoad[] = []; //fireworks in air, counting down to explode
let FireworksToEmit: EmitterEffect[] = []; //fireworks emitting constant effects
let activePlayers: FireworksPlayer[] = []; //players playing stuff
let orientedEffectOrigin: CoordsXYZ | undefined;

type OrientedEmitter = EmitterEffect & {
	orientationApplied?: boolean;
	dynamicOrientation?: boolean;
	orientationBasePhases?: { azimuth?: number; tilt?: number }[];
	orientationBaseAngle?: { azimuth: number; tilt: number };
	phases?: { azimuth?: number; tilt?: number }[];
	azimuth?: number;
	tilt?: number;
	randomAngle?: boolean;
};

class FireworksPlayer {
	readonly fireworksToBeShot: SequenceEntry[] = [];
	/** Accumulated tick delay from failed shots. All planned times are shifted forward by this amount. */
	tickOffset: number = 0;
	/** Palette handed down from the outer sequence entry that spawned this player, for chained nested overrides. */
	inheritedPalette?: (Colour | undefined)[];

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
	loadSequenceItems(sequence: Sequence, offset: number): void {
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
				const seq = scheduledEntry.runtimeItem instanceof Sequence
					? scheduledEntry.runtimeItem as Sequence
					: persistent.resolveSequence(scheduledEntry.itemName);
				if (seq) {
					const ownPalette = resolveEntryColourPalette(scheduledEntry, this.inheritedPalette);
					const childPalette = ownPalette.some(colour => colour !== undefined) ? ownPalette : this.inheritedPalette;
					AddFireworksPlayer(seq, scheduledEntry.cumulativeTimeTillLight + this.tickOffset, childPalette);
				}
				continue;
			}

			let success = false;
			const positionOverride = scheduledEntry.positionOverride.trim();
			if (scheduledEntry.runtimeItem instanceof Shell) {
				const shellClone = cloneShellBlueprint(scheduledEntry.runtimeItem as Shell);
				if (positionOverride) shellClone.position = positionOverride;
				applyEntryColourOverrides(shellClone, scheduledEntry, this.inheritedPalette);
				success = lightShell(shellClone);
			} else if (scheduledEntry.runtimeItem instanceof GroundEffect) {
				const groundEffectClone = cloneGroundEffect(scheduledEntry.runtimeItem as GroundEffect);
				if (positionOverride) groundEffectClone.position = positionOverride;
				applyEntryColourOverrides(groundEffectClone, scheduledEntry, this.inheritedPalette, true);
				success = lightGroundEffect(groundEffectClone);
			} else if (scheduledEntry.itemType === SequenceItemType.Shell) {
				const shell = persistent.shellMap.get(scheduledEntry.itemName.trim());
				if (shell) {
					const shellClone = cloneShellBlueprint(shell);
					if (positionOverride) shellClone.position = positionOverride;
					applyEntryColourOverrides(shellClone, scheduledEntry, this.inheritedPalette);
					success = lightShell(shellClone);
				}
			} else if (scheduledEntry.itemType === SequenceItemType.GroundEffect) {
				const ge = persistent.groundEffectMap.get(scheduledEntry.itemName.trim());
				if (ge) {
					const geToLight = cloneGroundEffect(ge);
					if (positionOverride) geToLight.position = positionOverride;
					applyEntryColourOverrides(geToLight, scheduledEntry, this.inheritedPalette, true);
					success = lightGroundEffect(geToLight);
				}
			}
			if (!success && persistent.interruptWhenTooManyParticles) {
				// Put the failed shot back and push all of this player's remaining shots
				// forward by one tick so it retries next frame without skipping anything.
				this.fireworksToBeShot.unshift(scheduledEntry);
				this.tickOffset++;
				IncrementDelayedShotsCount();
				return;
			}
			else if (!success) {
				IncrementSkippedShotsCount();
			}
		}
	}
}

function normalizeFrame(value: number): number {
	if (!isFinite(value)) {
		return 0;
	}

	return Math.max(0, Math.floor(value));
}

// ==================== Sequence flattening utilities ====================
// Only for displaying a flattened shot list.

export function collectShotsInRange(sequence: Sequence, startTime: number, endTime: number, collected: SequenceEntry[], offset: number = 0): void {
	for (let index = 0; index < sequence.items.length; index++) {
		const entry = sequence.items[index];
		const absoluteTime = normalizeFrame(entry.cumulativeTimeTillLight) + offset;

		if (entry.itemType === SequenceItemType.Sequence) {
			const nested = persistent.resolveSequence(entry.itemName);
			if (nested) {
				collectShotsInRange(nested, startTime, endTime, collected, absoluteTime);
			}
			continue;
		}

		if (absoluteTime >= startTime && absoluteTime <= endTime) {
			collected.push(new SequenceEntry(entry.itemName, entry.itemType, 0, absoluteTime, entry.nextItemAfterEnd, entry.runtimeItem, entry.positionOverride, entry.colourOverrides.map((value, index) => ColourOverrideSlot.fromParkData(value, index + 1)), entry.colourOverrideMode, entry.colourOverrideSequenceName));
		}
	}
}

export function flattenScheduledEntryToShots(entry: SequenceEntry, cumulativeOverride?: number, inheritedPalette?: (Colour | undefined)[]): SequenceEntry[] {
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

	const sequence = persistent.resolveSequence(entry.itemName);
	if (!sequence) return [];

	const sequenceOffset = absoluteCumulativeTime;
	const flattenedEntries: SequenceEntry[] = [];
	const ownPalette = resolveEntryColourPalette(entry, inheritedPalette);
	const childPalette = ownPalette.some(colour => colour !== undefined) ? ownPalette : inheritedPalette;

	for (let index = 0; index < sequence.items.length; index++) {
		const child = sequence.items[index];
		const childAbsoluteTime = normalizeFrame(child.cumulativeTimeTillLight) + sequenceOffset;
		const childShots = flattenScheduledEntryToShots(child, childAbsoluteTime, childPalette);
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
	const runtimeEffect = effect as OrientedEmitter;
	if (!runtimeEffect.orientationApplied) {
		const orientation = getLaunchSiteOrientation(posOri);
		if (orientation) {
			const phases = (effect as EmitterEffect & { phases?: { azimuth?: number; tilt?: number }[] }).phases;
			effect = applyLoadRotation(effect, orientation.azimuth, orientation.tilt, orientation.roll);
			const rotatedRuntimeEffect = effect as OrientedEmitter;
			rotatedRuntimeEffect.orientationApplied = true;
			if (phases) {
				rotatedRuntimeEffect.dynamicOrientation = true;
				rotatedRuntimeEffect.orientationBasePhases = phases.map(phase => ({ ...phase }));
			}
		}
	}
	if (!(typeof effect.position === "string" && effect.position.trim()))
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
export function AddFireworksPlayer(sequence: Sequence, offset: number = 0, inheritedPalette?: (Colour | undefined)[]): void {
	const player = new FireworksPlayer();
	player.inheritedPalette = inheritedPalette;
	player.loadSequenceItems(sequence, offset);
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
		inheritedPalette: player.inheritedPalette?.map(colour => colour ?? null)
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
			loadAzimuth: sl.loadAzimuth, loadTilt: sl.loadTilt, siteOrientation: sl.siteOrientation });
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

	if (playback.fireworkEffectsActive && playback.players && playback.players.length > 0) {
		for (const playerData of playback.players) {
			const player = new FireworksPlayer();
			player.inheritedPalette = playerData.inheritedPalette?.map(colour => colour === null ? undefined : colour);
			player.fireworksToBeShot.length = 0;
			for (const entryData of playerData.fireworksToBeShot ?? []) {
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
		for (const e of playback.pendingExplosions ?? []) {
			const entity = map.getEntity(e.particleId);
			if (!entity || e.particleId < 0) continue;
			FireworksToExplode.push(new ShellLoad(e.loadName, e.timeTillExplode, entity as CrashedVehicleParticle, undefined, e.loadAzimuth, e.loadTilt, e.siteOrientation));
		}
	}

	for (const emitterData of playback.pendingEmitters ?? []) {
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

	(rotated as T & { orientationApplied?: boolean }).orientationApplied = true;
	console.log(`[Fireworks orientation] rotated effect=${effect.className} azimuth=${loadAzimuth} tilt=${loadTilt} roll=${loadRoll} own=${hasOwnAngle} items=${hasItemAngles} phases=${hasPhaseAngles}`);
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
			const local = localEffect as OrientedEmitter;
			if (siteOrientation && typeof emitter.position === "string" && emitter.position.trim()) {
				const dynamic = emitter as OrientedEmitter;
				dynamic.orientationApplied = true;
				if (local.phases && local.phases.length > 0) {
					dynamic.dynamicOrientation = true;
					dynamic.orientationBasePhases = local.phases.map(phase => ({ ...phase }));
				}
				if (localEffect.type === EffectType.RomanCandle && !local.randomAngle && typeof local.azimuth === "number" && typeof local.tilt === "number") {
					dynamic.dynamicOrientation = true;
					dynamic.orientationBaseAngle = { azimuth: local.azimuth, tilt: local.tilt };
				}
			}
			AddAnchoredEmitterToEmit(emitter, posOri, velocity);
			return;
		}
		const previousOrigin = orientedEffectOrigin;
		if (siteOrientation) orientedEffectOrigin = posOri;
		try {
			rotatedEffect.Make(posOri, velocity);
		} finally {
			orientedEffectOrigin = previousOrigin;
		}
	});
}

function explodeShellLoad(shellLoad: ShellLoad): void {
	const particle = shellLoad.particle!;
	const load = shellLoad.runtimeLoad ?? persistent.loadMap.get(shellLoad.loadName.trim());
	if (!load) return;
	explodeLoad(load, { x: particle.x, y: particle.y, z: particle.z }, { x: particle.acceleration.x, y: particle.acceleration.y, z: particle.acceleration.z }, shellLoad.loadAzimuth, shellLoad.loadTilt, shellLoad.siteOrientation);
}

function lightShell(shell: Shell): boolean {
	let particle;
	const alreadyOriented = orientedEffectOrigin && typeof shell.position !== "string"
		&& shell.position.x === orientedEffectOrigin.x && shell.position.y === orientedEffectOrigin.y && shell.position.z === orientedEffectOrigin.z;
	const siteOrientation = alreadyOriented ? undefined : getLaunchSiteOrientation(shell.position);
	let pos = withOffset(resolveLaunchSitePosition(shell.position), rotateOffset(shell.positionOffset, siteOrientation));
	if (shell.factorySource == ShellFactorySource.Ground)
		if (siteOrientation) {
			const trajectory = RotatePolarAngles(shell.azimuth, shell.tilt, siteOrientation.azimuth, siteOrientation.tilt, siteOrientation.roll);
			shell.azimuth = trajectory.azimuth;
			shell.tilt = trajectory.tilt;
		}
	if (shell.factorySource == ShellFactorySource.Ground)
		shell.CalculateVelocityVector();
	if (!pos)
		return false;
	if (shell.headType == ShotHeadType.Small)
		particle = SpawnLight(pos, shell.velocity, shell.shellColours.headColour.colour, shell.shellColours.headColour.colour, shell.delay + 1, true);
	else if (shell.headType == ShotHeadType.Big)
		particle = SpawnLightCluster(pos, shell.velocity, shell.shellColours.headColour.colour, shell.delay + 1, 5, true);
	if (!particle){
		IncrementDelayedShotsCount();
		return false;
	}
	IncrementLaunchedShotsCount();
	if (shell.trail)
		AddTrailToEmit(shell.delay + 1, shell.trailWidth, shell.trailDensity, shell.shellColours.trail1Colour.colour, shell.shellColours.trail2Colour.colour, particle, shell.trailLength);

	// Roll a fresh load orientation for this launch; every load fired by this shell shares it.
	const loadAzimuth = shell.loadRandomAngle ? Math.random() * 360 : shell.loadAzimuth;
	const loadTilt = shell.loadRandomAngle ? Math.random() * 360 : shell.loadTilt;
	const loadSiteOrientation = shell.loadRandomAngle ? undefined : siteOrientation;

	for (let i = 0; i < shell.ascendEffects.length; i++) {
		const ascend = shell.ascendEffects[i];
		let ascendTime = ascend.timeTillExplode;
		if (ascendTime === ShellLoad.explodeAtEnd) {
			ascendTime = particle.timeToLive - 1;
		}
		else if (shell.randomness > 0) {
			// Scale explicit ascend-load delays by the same height factor rolled for the
			// launch, clamped so they still fire before the shell's own burst.
			const factor = shell.lastHeightRandomnessFactor || 1;
			ascendTime = Math.min(Math.max(0, Math.round(ascendTime * factor)), Math.max(0, particle.timeToLive - 1));
		}
		AddFireworkToExplode(new ShellLoad(ascend.loadName, ascendTime, particle, ascend.runtimeLoad, loadAzimuth, loadTilt, loadSiteOrientation));
	}
	AddFireworkToExplode(new ShellLoad(shell.load.loadName, particle.timeToLive - 1, particle, shell.load.runtimeLoad, loadAzimuth, loadTilt, loadSiteOrientation));
	return true;
}

// ==================== Main loop ====================

export function MakeLaunchedFireworks(): void {
	for (let i = 0; i < FireworksToExplode.length; i++) {
		const firework = FireworksToExplode[i];
		firework.timeTillExplode--;
		if (firework.timeTillExplode <= 0) {
			explodeShellLoad(firework);
			FireworksToExplode.splice(i, 1);
			i--;
		}
	}
}

export function MakeContinousFireworks(): void {
	for (let i = 0; i < FireworksToEmit.length; i++) {
		const firework = FireworksToEmit[i];
		const dynamicEffect = firework as OrientedEmitter;
		if (dynamicEffect.dynamicOrientation) {
			const orientation = getLaunchSiteOrientation(firework.position);
			const basePhases = dynamicEffect.orientationBasePhases;
			if (basePhases && basePhases.length > 0) {
				dynamicEffect.phases = (dynamicEffect.phases ?? basePhases).map((phase, index) => {
					const base = basePhases[Math.min(index, basePhases.length - 1)];
					const angles = orientation
						? RotatePolarAngles(base.azimuth ?? 0, base.tilt ?? 0, orientation.azimuth, orientation.tilt, orientation.roll)
						: { azimuth: base.azimuth ?? 0, tilt: base.tilt ?? 0 };
					return { ...phase, azimuth: angles.azimuth, tilt: angles.tilt };
				});
			}
			const baseAngle = dynamicEffect.orientationBaseAngle;
			if (baseAngle) {
				const angles = orientation
					? RotatePolarAngles(baseAngle.azimuth, baseAngle.tilt, orientation.azimuth, orientation.tilt, orientation.roll)
					: baseAngle;
				dynamicEffect.azimuth = angles.azimuth;
				dynamicEffect.tilt = angles.tilt;
			}
		}
		const pos = resolveLaunchSitePosition(firework.position);
		const vel = firework.baseVelocity ?? { x: 0, y: 0, z: counterGravity1sec };
		firework.Make(pos ? pos : { x: 0, y: 0, z: 0 }, vel);
		if (firework.timeLeft <= 0) {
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

function withOffset(pos: CoordsXYZ | undefined, offset: CoordsXYZ | undefined): CoordsXYZ | undefined {
	if (!pos || !offset) return pos;
	return { x: pos.x + offset.x, y: pos.y + offset.y, z: pos.z + offset.z };
}

function rotateOffset(offset: CoordsXYZ | undefined, orientation: EntityOrientation | undefined): CoordsXYZ | undefined {
	if (!offset || !orientation) return offset;
	return RotateVectorByPolarAngles(offset, orientation.azimuth, orientation.tilt, orientation.roll);
}

function lightGroundEffect(groundEffect: GroundEffect): boolean {
	const orientation = getLaunchSiteOrientation(groundEffect.position);
	const pos = withOffset(groundEffect.positionCoords ?? resolveLaunchSitePosition(groundEffect.position), rotateOffset(groundEffect.positionOffset, orientation));
	if (pos) {
		// Sequence-producing effects follow the launch site (which may be attached to a moving entity) for every shot they generate
		const site = groundEffect.position.trim();
		for (const effect of groundEffect.effects) {
			if (effect instanceof SequenceProducingEffect) effect.launchSite = site || undefined;
		}
	}
	if (!pos)
		return false;
	explodeLoad(new Load(groundEffect.effects), pos, { x: 0, y: 0, z: 0 }, 0, 0, orientation);
	return true;
}

function getLaunchSiteOrientation(position: string | CoordsXYZ): EntityOrientation | undefined {
	if (typeof map === "undefined") {
		console.log(`[Fireworks orientation] no entity lookup map=missing`);
		return undefined;
	}
	let site = typeof position === "string" ? persistent.getLaunchSiteByName(position) : undefined;
	if (!site && typeof position !== "string") {
		for (const candidate of persistent.launchSites) {
			if (candidate.entityId === undefined) continue;
			const livePosition = persistent.resolveLaunchSitePosition(candidate.name);
			if (livePosition
				&& livePosition.x === position.x
				&& livePosition.y === position.y
				&& livePosition.z === position.z) {
				site = candidate;
				console.log(`[Fireworks orientation] matched coordinates to launch site=${candidate.name} entityId=${candidate.entityId}`);
				break;
			}
		}
	}
	if (!site) {
		console.log(`[Fireworks orientation] launch site not found position=${typeof position === "string" ? position : "coordinates"}`);
		return undefined;
	}
	if (site.entityId === undefined) {
		console.log(`[Fireworks orientation] launch site=${site.name} has no entityId`);
		return undefined;
	}
	const entity = map.getEntity(site.entityId);
	if (!entity) {
		console.log(`[Fireworks orientation] launch site=${site.name} entityId=${site.entityId} entity not found`);
		return undefined;
	}
	console.log(`[Fireworks orientation] launch site=${site.name} entityId=${site.entityId} entity type=${String(entity.type)}`);
	return getEntityOrientation(entity);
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
	const positionOverride = entry.positionOverride.trim();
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
		const shell = entry.runtimeItem instanceof Shell ? entry.runtimeItem : persistent.shellMap.get(entry.itemName.trim());
		if (!shell) return "";
		const clone = cloneShellBlueprint(shell);
		applyEntryColourOverrides(clone, entry);
		return clone.GetSpriteString();
	}
	if (entry.itemType === SequenceItemType.GroundEffect) {
		const effect = entry.runtimeItem instanceof GroundEffect ? entry.runtimeItem : persistent.groundEffectMap.get(entry.itemName.trim());
		if (!effect) return "";
		const clone = cloneGroundEffect(effect);
		applyEntryColourOverrides(clone, entry, undefined, true);
		return clone.GetSpriteString();
	}
	return "";
}