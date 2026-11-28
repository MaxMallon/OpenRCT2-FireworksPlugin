import { handlesPerSound, soundNames } from "./sounds";
import { ReceiveSoundsArgs, receiveSoundsAction, sendSoundsAction } from "./soundPackLoader";
import { getScareDucks } from "../fireworks/globalSettings";

// Sounds of shells being launched and bursting, of crackles starting and of rockets and screamers taking off. A sound is chosen by how big the firework is (its tier)
// and how far the view is zoomed out (its band), from the loaded sounds named <event><Tier><number>,
// ex. launchSmall1.wav, burstHuge2.wav or crackleMedium1.wav, and rocketLaunch<number> for a rocket and
// screamer<number> for a screamer, which have no tiers: see sounds.ts for adding one. The file is the Near variant;
// the muffled Mid and Far variants are made from it with a lowpass filter. The sounds are loaded by the separate
// Fireworks Sounds plugin, once for as long as the game runs; this plugin asks it for their handles.

/** How big a firework sounds, smallest first. */
export enum SoundTier {
	Tiny = "Tiny",
	Small = "Small",
	Medium = "Medium",
	Large = "Large",
	Huge = "Huge"
}

/** How far the main view is zoomed out, which picks the variant of a sound. */
export enum ZoomBand {
	Near = "Near",
	Mid = "Mid",
	Far = "Far"
}

export enum FireworkSoundEvent {
	Launch = "launch",
	Burst = "burst",
	Crackle = "crackle",
	RocketLaunch = "rocketLaunch",
	Screamer = "screamer",
	Fountain = "fountain"
}

const tiers = [SoundTier.Tiny, SoundTier.Small, SoundTier.Medium, SoundTier.Large, SoundTier.Huge];
const bands = [ZoomBand.Near, ZoomBand.Mid, ZoomBand.Far];


/** Where each tier above Tiny starts, by load size: the S, M, L and XL presets (1.5, 2.5, 4, 5) fall in Small to Huge. */
const sizeTierStarts = [1, 2, 3.25, 4.5];
/** Where each tier above Tiny starts, by time till stall: the shell presets (55, 75, 95, 115) fall in Small to Huge. */
const stallTierStarts = [45, 65, 85, 105];

/** How much the playback rate changes across a tier: its small end plays this much faster, its big end this much slower. */
const tierRateSpread = 0.08;
/** A random change of the rate either way, so fireworks of the same size do not all sound alike. */
const randomRateSpread = 0.04;

function tierIndex(value: number, starts: number[]): number {
	let index = 0;
	while (index < starts.length && value >= starts[index]) index++;
	return index;
}

/** How far a value is through the tiers, ex. 1.5 is halfway through Small. Huge is taken as wide as Large. */
function tierLevel(value: number, starts: number[]): number {
	const index = tierIndex(value, starts);
	const lower = index === 0 ? 0 : starts[index - 1];
	const upper = index < starts.length ? starts[index] : lower + starts[starts.length - 1] - starts[starts.length - 2];
	return index + Math.min(1, Math.max(0, (value - lower) / (upper - lower)));
}

/** How far a load bursting is through the tiers. */
export function burstLevel(loadSize: number): number {
	return tierLevel(loadSize, sizeTierStarts);
}

/** How far a shell being launched is through the tiers: halfway between its height and its load's size. */
export function launchLevel(timeTillStall: number, loadSize: number): number {
	return (tierLevel(timeTillStall, stallTierStarts) + tierLevel(loadSize, sizeTierStarts)) / 2;
}

/** How far a comet or spray being launched is through the tiers, by its height, kept within Small and Medium. */
export function smallLaunchLevel(timeTillStall: number): number {
	const small = tiers.indexOf(SoundTier.Small);
	return Math.min(small + 1.999, Math.max(small, tierLevel(timeTillStall, stallTierStarts)));
}

/**
 * The playback rate of a sound of the tier, for a firework at the level: a firework at the small end of its tier
 * plays faster and higher, one at the big end slower and lower, and `random` (0 to 1) adds a little either way.
 */
export function playbackRate(level: number, tier: SoundTier, random: number): number {
	const position = Math.min(1, Math.max(0, level - tiers.indexOf(tier)));
	return 1 + tierRateSpread * (1 - 2 * position) + randomRateSpread * (2 * random - 1);
}

/** The tier of a load bursting, from its size. */
export function burstTier(loadSize: number): SoundTier {
	return tiers[tierIndex(loadSize, sizeTierStarts)];
}

/** How many times the loudest sound (the top of the Huge tier) is played at once by default. */
export const defaultMaxAmpCopies = 10;
/** The highest volume the game takes: 4 times normal, which only boosts sounds the game made quieter by distance. */
export const fullVolume = 4;
/** The Max Height of a fountain that plays its sound at full volume: the top of its range. */
export const fountainFullHeight = 65;

const tileSize = 32;

/** In tiles, how far away ducks hear a sound, from the bottom of Tiny to the top of Huge: a burst high up carries far. */
const burstDuckRange = { smallest: 8, biggest: 100 };
/** Launches, comets, sprays and crackles carry less far than bursts. */
const launchDuckRange = { smallest: 4, biggest: 30 };
/** Rockets and screamers have no tiers; screamers are loud by nature. */
const rocketDuckRange = 4;
const screamerDuckRange = 10;
/** A fountain from no height to its full height. */
const fountainDuckRange = { smallest: 3, biggest: 8 };

/** From the smallest to the biggest range by level (0 to 5 across the tiers), growing by the same factor per tier. */
function rangeByLevel(range: { smallest: number; biggest: number }, level: number): number {
	const share = Math.min(1, Math.max(0, level / tiers.length));
	return range.smallest * Math.pow(range.biggest / range.smallest, share);
}

/**
 * How far away, in tiles across the map, ducks hear a sound of the event at the level and fly away: by the tiers
 * from Tiny to Huge for bursts, launches and crackles, fixed for rockets and screamers.
 */
export function duckRangeTiles(event: FireworkSoundEvent, level: number): number {
	switch (event) {
		case FireworkSoundEvent.Burst:
			return rangeByLevel(burstDuckRange, level);
		case FireworkSoundEvent.RocketLaunch:
			return rocketDuckRange;
		case FireworkSoundEvent.Screamer:
			return screamerDuckRange;
		case FireworkSoundEvent.Fountain:
			return fountainDuckRange.biggest;
		default:
			return rangeByLevel(launchDuckRange, level);
	}
}

/** How far away, in tiles, ducks hear a fountain spraying to the height. */
export function fountainDuckRangeTiles(maxHeight: number): number {
	const share = Math.min(1, Math.max(0, maxHeight / fountainFullHeight));
	return fountainDuckRange.smallest + share * (fountainDuckRange.biggest - fountainDuckRange.smallest);
}

/**
 * The orientation (0 to 31) of a duck flying away from the position. A duck flies in one of four directions, its
 * orientation divided by 8: 0 towards -x, 8 towards +y, 16 towards +x, 24 towards -y; this is the one most away.
 */
export function awayOrientation(from: CoordsXY, duck: CoordsXY): number {
	const dx = duck.x - from.x;
	const dy = duck.y - from.y;
	if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 0 : 16;
	return dy > 0 ? 8 : 24;
}

/** How many copies of a sound to play at once: 1 for the quietest, up to maxCopies for the biggest, by level. */
export function ampCopies(level: number, maxCopies: number): number {
	const share = Math.min(1, Math.max(0, level / tiers.length));
	return Math.max(1, Math.round(1 + share * (Math.floor(maxCopies) - 1)));
}

/** The tier of a shell being launched: halfway between how high it flies and how big its load is. */
export function launchTier(timeTillStall: number, loadSize: number): SoundTier {
	const index = Math.round((tierIndex(timeTillStall, stallTierStarts) + tierIndex(loadSize, sizeTierStarts)) / 2);
	return tiers[index];
}

/** The band for a zoom level, where 0 is 1:1, 1 is 2:1, 2 is 4:1 and so on. */
export function zoomBand(zoom: number): ZoomBand {
	if (zoom <= 0) return ZoomBand.Near;
	return zoom === 1 ? ZoomBand.Mid : ZoomBand.Far;
}

/** What the audio needs from the game; tests replace it. */
export interface AudioOutput {
	/** The names of the sounds, in the order the Fireworks Sounds plugin loads them. */
	soundNames(): string[];
	/** Asks the Fireworks Sounds plugin for the handles of the sounds, which come back through receiveSounds(). */
	requestSounds(): void;
	/** Zoom level of the main view, or undefined without one (a headless server), when nothing is played. */
	zoom(): number | undefined;
	/** Plays the sound `copies` times at once, which makes it louder, at the volume (0 to 4, 1 is normal). */
	play(id: number, position: CoordsXYZ, rate: number, copies: number, volume: number): void;
	/** Whether ducks fly away from firework sounds, a setting for every park. */
	scaresDucks(): boolean;
	/** The ducks in the park. */
	ducks(): Duck[];
	random(): number;
	/** The game tick, to tell which crackles start together. */
	tick(): number;
	now(): number;
	log(message: string): void;
}

const gameAudioOutput: AudioOutput = {
	soundNames: () => soundNames,
	requestSounds: () => context.executeAction(sendSoundsAction, {}, result => {
		if (result.error) {
			console.log(`Fireworks: no firework sounds, as the Fireworks Sounds plugin did not answer (${result.errorMessage ?? result.error}). Install Fireworks_Sounds.js next to Fireworks_Plugin.js.`);
		}
	}),
	zoom: () => typeof ui === "undefined" ? undefined : ui.mainViewport.zoom,
	play: (id, position, rate, copies, volume) => { for (let i = 0; i < copies; i++) { audio.playSound(id, position, rate, volume); } },
	scaresDucks: () => getScareDucks(),
	ducks: () => map.getAllEntities("duck"),
	random: Math.random,
	tick: () => date.ticksElapsed,
	now: () => Date.now(),
	log: message => console.log(message)
};

const soundNamePattern = /^(launch|burst|crackle)(Tiny|Small|Medium|Large|Huge)\d*$/;
const untieredSoundPattern = /^(rocketLaunch|screamer|fountain)\d*$/;
/** The tier the sounds without tiers, of rockets, screamers and fountains, are kept and played in. */
const untieredTier = SoundTier.Medium;

/** How loud a sound is played: how many copies at once, at which volume. */
interface Loudness {
	copies: number;
	volume: number;
}

/** Played once, at full volume but without the copies on top, for sounds that should not stand out, like crackles. */
const singleCopy: Loudness = { copies: 1, volume: fullVolume };

function catalogueKey(event: FireworkSoundEvent, tier: SoundTier, band: ZoomBand): string {
	return `${event}${tier}${band}`;
}

export class FireworkAudio {
	/** Ids of the loaded sounds by event, tier and band; made by receiveSounds(). */
	private catalogue: Map<string, number[]> | undefined;
	/** Whether the sounds were asked for; until they arrive, nothing is played. */
	private requested = false;
	/** The ducks of the park, looked up once in the tick of ducksTick for all the sounds of that tick. */
	private ducksOfTick: Duck[] = [];
	private ducksTick: number | undefined;
	/** The tick a crackle sound was last played in. */
	private lastCrackleTick: number | undefined;
	/** Where small launch sounds were played in the tick of lastSmallLaunchTick. */
	private smallLaunchesThisTick: string[] = [];
	private lastSmallLaunchTick: number | undefined;

	/** maxCopies is how many times the biggest sounds are played at once; smaller ones are played fewer times. */
	constructor(private readonly output: AudioOutput = gameAudioOutput, private readonly maxCopies: number = defaultMaxAmpCopies) {}

	/** Plays the sound of a shell leaving its launch site. */
	playShellLaunch(timeTillStall: number, loadSize: number, position: CoordsXYZ): void {
		this.play(FireworkSoundEvent.Launch, launchTier(timeTillStall, loadSize), launchLevel(timeTillStall, loadSize), position);
	}

	/**
	 * Plays the launch of a comet or spray: Small or Medium, by how high it flies. Launches from the same spot in the
	 * same tick, like the layers of a spray fan or the comets of a fan from one site, play one sound together.
	 */
	playSmallLaunch(timeTillStall: number, position: CoordsXYZ): void {
		const tick = this.output.tick();
		if (tick !== this.lastSmallLaunchTick) {
			this.lastSmallLaunchTick = tick;
			this.smallLaunchesThisTick = [];
		}
		const spot = `${Math.round(position.x)},${Math.round(position.y)},${Math.round(position.z)}`;
		if (this.smallLaunchesThisTick.indexOf(spot) >= 0) return;
		this.smallLaunchesThisTick.push(spot);
		const level = smallLaunchLevel(timeTillStall);
		this.play(FireworkSoundEvent.Launch, tiers[Math.floor(level)], level, position);
	}

	/** Plays the sound of a shell's load bursting. */
	playShellBurst(loadSize: number, position: CoordsXYZ): void {
		this.play(FireworkSoundEvent.Burst, burstTier(loadSize), burstLevel(loadSize), position);
	}

	/**
	 * Plays the sound of a crackle as its first particles appear; sized like a burst, and muffled with the zoom like the others.
	 * Crackles that start in the same tick, like those at the ends of a palm's comets, play one sound together.
	 */
	playCrackle(size: number, position: CoordsXYZ): void {
		const tick = this.output.tick();
		if (tick === this.lastCrackleTick) return;
		this.lastCrackleTick = tick;
		this.play(FireworkSoundEvent.Crackle, burstTier(size), burstLevel(size), position, singleCopy);
	}

	/** Plays the tiny pop of a roman candle firing a star. */
	playTinyLaunch(position: CoordsXYZ): void {
		this.play(FireworkSoundEvent.Launch, SoundTier.Tiny, tiers.indexOf(SoundTier.Tiny) + 0.5, position);
	}

	/**
	 * Plays the rush of a fountain, at a volume by how high it sprays right now. The sound is meant to loop and is
	 * played again every half second, so the plays overlap. A fountain that sprays nothing plays nothing.
	 */
	playFountain(maxHeight: number, position: CoordsXYZ): void {
		const volume = fullVolume * Math.min(1, Math.max(0, maxHeight / fountainFullHeight));
		if (volume <= 0) return;
		this.playUntiered(FireworkSoundEvent.Fountain, position, { copies: 1, volume }, fountainDuckRangeTiles(maxHeight));
	}

	/** Plays the sound of a rocket taking off, once; every rocket sounds the same size, with only the random change of rate. */
	playRocketLaunch(position: CoordsXYZ): void {
		this.playUntiered(FireworkSoundEvent.RocketLaunch, position, { copies: 1, volume: fullVolume });
	}

	/** Plays the whistle of a screamer taking off, two copies at once; like a rocket, without tiers. */
	playScreamer(position: CoordsXYZ): void {
		this.playUntiered(FireworkSoundEvent.Screamer, position, { copies: 2, volume: fullVolume });
	}

	/**
	 * A random sound of the event, tier and band. When there is none, the same tier at the nearest other band,
	 * then the nearest tiers (the smaller one first), so a partial set of sounds still plays something fitting.
	 * Undefined when no sound of the event is loaded.
	 */
	pickSound(event: FireworkSoundEvent, tier: SoundTier, band: ZoomBand): number | undefined {
		const catalogue = this.getCatalogue();
		const tierIndex = tiers.indexOf(tier);
		const bandIndex = bands.indexOf(band);
		for (let tierDistance = 0; tierDistance < tiers.length; tierDistance++) {
			for (const candidateTier of [tierIndex - tierDistance, tierIndex + tierDistance]) {
				if (candidateTier < 0 || candidateTier >= tiers.length) continue;
				for (let bandDistance = 0; bandDistance < bands.length; bandDistance++) {
					for (const candidateBand of [bandIndex - bandDistance, bandIndex + bandDistance]) {
						if (candidateBand < 0 || candidateBand >= bands.length) continue;
						const ids = catalogue.get(catalogueKey(event, tiers[candidateTier], bands[candidateBand]));
						if (ids && ids.length > 0) {
							return ids[Math.floor(this.output.random() * ids.length) % ids.length];
						}
					}
				}
			}
		}
		return undefined;
	}

	/**
	 * Asks the Fireworks Sounds plugin for the sounds, the first time; they arrive through receiveSounds(), and until
	 * then nothing is played. Done before any show (see loadFireworkSounds()); a sound played before it is asked for is
	 * an error. Does nothing without a main view (a headless server), where no sound is played.
	 */
	requestSounds(): void {
		if (this.requested || this.output.zoom() === undefined) return;
		this.requested = true;
		this.output.requestSounds();
	}

	/**
	 * Takes the handles of the sounds from the Fireworks Sounds plugin, which loads them one after the other: for every
	 * sound the Near one, then its Mid and Far variants. Sorts the firework sounds by event, tier and band.
	 */
	receiveSounds(firstHandle: number, count: number): void {
		const names = this.output.soundNames();
		if (count !== names.length * handlesPerSound) {
			throw new Error(`Fireworks: got ${count} sound handles for ${names.length} sounds; install the Fireworks Sounds plugin of the same version`);
		}
		const catalogue = new Map<string, number[]>();
		const add = (key: string, id: number): void => { catalogue.set(key, [...(catalogue.get(key) ?? []), id]); };
		names.forEach((name, index) => {
			const match = soundNamePattern.exec(name);
			const untiered = untieredSoundPattern.exec(name);
			if (!match && !untiered) return;
			const event = (match ? match[1] : untiered![1]) as FireworkSoundEvent;
			const tier = match ? match[2] as SoundTier : untieredTier;
			bands.forEach((band, variant) => add(catalogueKey(event, tier, band), firstHandle + index * handlesPerSound + variant));
		});
		this.catalogue = catalogue;
	}

	/** Plays a sound without tiers in the middle of its tier, so only the random change of rate applies. */
	private playUntiered(event: FireworkSoundEvent, position: CoordsXYZ, loudness?: Loudness, duckTiles?: number): void {
		this.play(event, untieredTier, tiers.indexOf(untieredTier) + 0.5, position, loudness, duckTiles);
	}

	/**
	 * Plays a sound of the event and tier; unless told otherwise amplified by its level, more copies for bigger fireworks,
	 * and heard by ducks as far as duckRangeTiles() gives.
	 */
	private play(event: FireworkSoundEvent, tier: SoundTier, level: number, position: CoordsXYZ, loudness: Loudness = { copies: ampCopies(level, this.maxCopies), volume: fullVolume }, duckTiles: number = duckRangeTiles(event, level)): void {
		const zoom = this.output.zoom();
		if (zoom === undefined) return;
		if (this.output.scaresDucks()) this.scareDucks(position, duckTiles * tileSize);
		// Asked for but not arrived yet: the Fireworks Sounds plugin is still loading them
		if (!this.catalogue && this.requested) return;
		const id = this.pickSound(event, tier, zoomBand(zoom));
		if (id !== undefined) this.output.play(id, position, playbackRate(level, tier, this.output.random()), loudness.copies, loudness.volume);
	}

	/**
	 * Makes the ducks that hear the sound fly away from it: those within the range, in world units across the map, that
	 * are not flying away already and whose position is not frozen.
	 */
	private scareDucks(position: CoordsXYZ, range: number): void {
		const tick = this.output.tick();
		if (tick !== this.ducksTick) {
			this.ducksTick = tick;
			this.ducksOfTick = this.output.ducks();
		}
		for (const duck of this.ducksOfTick) {
			if (duck.positionFrozen || duck.animation === "flyAway") continue;
			const dx = duck.x - position.x;
			const dy = duck.y - position.y;
			if (dx * dx + dy * dy > range * range) continue;
			duck.orientation = awayOrientation(position, duck);
			duck.animation = "flyAway";
		}
	}

	private getCatalogue(): Map<string, number[]> {
		if (!this.catalogue) {
			throw new Error("Fireworks: a firework sound was played before loadFireworkSounds()");
		}
		return this.catalogue;
	}
}

/** The firework sounds of the game. */
export const fireworkAudio = new FireworkAudio();

/**
 * Asks the Fireworks Sounds plugin for the sounds, the first time it is called.
 * Called when the plugin starts with a show or fireworks still going, and otherwise when the editor first opens.
 */
export function loadFireworkSounds(): void {
	fireworkAudio.requestSounds();
}

/** Registers the action the Fireworks Sounds plugin answers with; called when the plugin starts, before any sound is asked for. */
export function registerSoundReceiver(): void {
	context.registerAction<ReceiveSoundsArgs>(receiveSoundsAction, () => ({}), event => {
		fireworkAudio.receiveSounds(event.args.firstHandle, event.args.count);
		return {};
	});
}
