import { handlesPerSound, soundNames } from "./sounds";
import { ReceiveSoundsArgs, receiveSoundsAction, sendSoundsAction } from "./soundPackLoader";
import { getFireworkVolume, getScareDucks } from "../fireworks/globalSettings";

// The sounds of the fireworks. A sound is chosen by how big the firework is (its tier) and how far the view is zoomed
// out (its band), from the sounds named <event><Tier><number>, ex. launchSmall1 or burstHuge2; rockets, screamers and
// fountains have no tiers. The file is the Near variant. The Fireworks Sounds plugin makes the muffled Mid and Far
// variants, loads everything once, and gives this plugin the handles: see sounds.ts.

/** How big a firework sounds, smallest first. */
export enum SoundTier {
	Tiny = "Tiny",
	Small = "Small",
	Medium = "Medium",
	Large = "Large",
	Huge = "Huge",
	Biggest = "Biggest"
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

const tiers = [SoundTier.Tiny, SoundTier.Small, SoundTier.Medium, SoundTier.Large, SoundTier.Huge, SoundTier.Biggest];
const bands = [ZoomBand.Near, ZoomBand.Mid, ZoomBand.Far];


// Where each tier above Tiny starts. The presets fall in Small to Huge: the S, M, L and XL load sizes (1.5, 2.5, 4, 5)
// and the shell heights (55, 75, 95, 115). Biggest starts at 6, the biggest Size an effect can have, past the XL preset.
const sizeTierStarts = [1, 2, 3.25, 4.5, 6];
const stallTierStarts = [45, 65, 85, 105, 125];

/** How much the playback rate changes across a tier: its small end plays this much faster, its big end this much slower. */
const tierRateSpread = 0.08;
/** A random change of the rate either way, so fireworks of the same size do not all sound alike. */
const randomRateSpread = 0.04;

function clamp01(value: number): number {
	return Math.min(1, Math.max(0, value));
}

function tierIndex(value: number, starts: number[]): number {
	let index = 0;
	while (index < starts.length && value >= starts[index]) index++;
	return index;
}

/** How far a value is through the tiers, ex. 1.5 is halfway through Small. The top tier is taken as wide as the one below. */
function tierLevel(value: number, starts: number[]): number {
	const index = tierIndex(value, starts);
	const lower = index === 0 ? 0 : starts[index - 1];
	const upper = index < starts.length ? starts[index] : lower + starts[starts.length - 1] - starts[starts.length - 2];
	return index + clamp01((value - lower) / (upper - lower));
}

/** The tier a level is in. */
export function tierOf(level: number): SoundTier {
	return tiers[Math.min(tiers.length - 1, Math.floor(level))];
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

/** The playback rate at the level: faster at the small end of its tier, slower at the big end, and `random` (0 to 1) adds a little either way. */
export function playbackRate(level: number, random: number): number {
	const position = clamp01(level - tiers.indexOf(tierOf(level)));
	return 1 + tierRateSpread * (1 - 2 * position) + randomRateSpread * (2 * random - 1);
}

/** The level that plays loudest and carries furthest: the top of Huge, so Biggest plays as loud for now. */
const loudestLevel = tiers.indexOf(SoundTier.Biggest);

/** How many times the loudest sound is played at once by default. */
export const defaultMaxAmpCopies = 10;
/** The highest volume the game takes: 4 times normal, which only boosts sounds the game made quieter by distance. */
export const fullVolume = 4;
/** How many decibels quieter the Firework volume setting makes the sounds at 1 than at 100; at 0 they are silent. */
const volumeRangeDb = 40;

/** The share of their loudness the sounds play at with the Firework volume setting (0 to 100): the same step in decibels for every step, ex. a tenth at 50. */
export function volumeGain(setting: number): number {
	return setting <= 0 ? 0 : Math.pow(10, volumeRangeDb / 20 * (Math.min(100, setting) / 100 - 1));
}

/** The Max Height of a fountain that plays its sound at full volume: the top of its range. */
export const fountainFullHeight = 65;

const tileSize = 32;

/** In tiles, how far away ducks hear a sound, from the bottom of Tiny to the loudest level: a burst high up carries far. */
const burstDuckRange = { smallest: 8, biggest: 100 };
/** Launches, comets, sprays and crackles carry less far than bursts. */
const launchDuckRange = { smallest: 4, biggest: 30 };
/** Rockets and screamers have no tiers; screamers are loud by nature. */
const rocketDuckRange = 4;
const screamerDuckRange = 10;
/** The chance that a duck startled by a firework quacks, at about one and a half times the normal pitch, give or take. */
const quackChance = 1 / 40;
const quackRate = 1.5;
const quackRateSpread = 0.1;
/** A fountain from no height to its full height. */
const fountainDuckRange = { smallest: 3, biggest: 8 };

/** From the smallest to the biggest range by level, growing by the same factor per tier up to the loudest level. */
function rangeByLevel(range: { smallest: number; biggest: number }, level: number): number {
	return range.smallest * Math.pow(range.biggest / range.smallest, clamp01(level / loudestLevel));
}

/** How far away, in tiles across the map, ducks hear a sound of the event at the level and fly away. */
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
	return fountainDuckRange.smallest + clamp01(maxHeight / fountainFullHeight) * (fountainDuckRange.biggest - fountainDuckRange.smallest);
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
	return Math.max(1, Math.round(1 + clamp01(level / loudestLevel) * (Math.floor(maxCopies) - 1)));
}

/** The band for a zoom level, where 0 is 1:1, 1 is 2:1, 2 is 4:1 and so on. */
export function zoomBand(zoom: number): ZoomBand {
	if (zoom <= 0) return ZoomBand.Near;
	return zoom === 1 ? ZoomBand.Mid : ZoomBand.Far;
}

/** Zoom level of the main view, or undefined without one (a headless server), where nothing is played. */
function mainViewZoom(): number | undefined {
	return typeof ui === "undefined" ? undefined : ui.mainViewport.zoom;
}

const soundNamePattern = /^(launch|burst|crackle)(Tiny|Small|Medium|Large|Huge|Biggest)\d*$/;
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
	/** The sounds that play once per tick however often they are asked for, played in the tick of playedTick. */
	private playedThisTick: string[] = [];
	private playedTick: number | undefined;

	/** maxCopies is how many times the biggest sounds are played at once; smaller ones are played fewer times. */
	constructor(private readonly maxCopies: number = defaultMaxAmpCopies) {}

	playShellLaunch(timeTillStall: number, loadSize: number, position: CoordsXYZ): void {
		this.play(FireworkSoundEvent.Launch, launchLevel(timeTillStall, loadSize), position);
	}

	/**
	 * Plays the launch of a comet or spray: Small or Medium, by how high it flies. Launches from the same spot in the
	 * same tick, like the layers of a spray fan or the comets of a fan from one site, play one sound together.
	 */
	playSmallLaunch(timeTillStall: number, position: CoordsXYZ): void {
		if (!this.firstThisTick(`launch ${Math.round(position.x)},${Math.round(position.y)},${Math.round(position.z)}`)) return;
		this.play(FireworkSoundEvent.Launch, smallLaunchLevel(timeTillStall), position);
	}

	playShellBurst(loadSize: number, position: CoordsXYZ): void {
		this.play(FireworkSoundEvent.Burst, burstLevel(loadSize), position);
	}

	/** Plays a crackle, sized like a burst. Crackles that start in the same tick, like those at the ends of a palm's comets, play one sound together. */
	playCrackle(size: number, position: CoordsXYZ): void {
		if (!this.firstThisTick("crackle")) return;
		this.play(FireworkSoundEvent.Crackle, burstLevel(size), position, singleCopy);
	}

	/** Plays the tiny pop of a roman candle firing a star. */
	playTinyLaunch(position: CoordsXYZ): void {
		this.play(FireworkSoundEvent.Launch, tiers.indexOf(SoundTier.Tiny) + 0.5, position);
	}

	/** Plays the rush of a fountain, louder the higher it sprays. The sound loops and is played again every half second, so the plays overlap. */
	playFountain(maxHeight: number, position: CoordsXYZ): void {
		const volume = fullVolume * clamp01(maxHeight / fountainFullHeight);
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

	/** A random sound of the event, tier and band; from the nearest tier that has one (the smaller first), so a partial set still plays. */
	pickSound(event: FireworkSoundEvent, tier: SoundTier, band: ZoomBand): number | undefined {
		const catalogue = this.getCatalogue();
		const wanted = tiers.indexOf(tier);
		for (let distance = 0; distance < tiers.length; distance++) {
			for (const index of [wanted - distance, wanted + distance]) {
				// A tier outside the list gives a key no sound has
				const ids = catalogue.get(catalogueKey(event, tiers[index], band));
				if (ids) return ids[Math.floor(Math.random() * ids.length)];
			}
		}
		return undefined;
	}

	/**
	 * Asks the Fireworks Sounds plugin for the sounds, the first time; until they arrive through receiveSounds() nothing is
	 * played. Called when the plugin starts with fireworks going, otherwise when the editor first opens.
	 */
	requestSounds(): void {
		if (this.requested || mainViewZoom() === undefined) return;
		this.requested = true;
		context.executeAction(sendSoundsAction, {}, result => {
			if (result.error) {
				console.log(`Fireworks: no firework sounds, as the Fireworks Sounds plugin did not answer (${result.errorMessage ?? result.error}). Install Fireworks_Sounds.js next to Fireworks_Plugin.js.`);
			}
		});
	}

	/** Takes the handles of the sounds: for every sound the Near one, then its Mid and Far variants, one after the other. */
	receiveSounds(firstHandle: number, count: number): void {
		if (count !== soundNames.length * handlesPerSound) {
			throw new Error(`Fireworks: got ${count} sound handles for ${soundNames.length} sounds; install the Fireworks Sounds plugin of the same version`);
		}
		const catalogue = new Map<string, number[]>();
		const add = (key: string, id: number): void => { catalogue.set(key, [...(catalogue.get(key) ?? []), id]); };
		soundNames.forEach((name, index) => {
			const match = soundNamePattern.exec(name);
			const untiered = untieredSoundPattern.exec(name);
			if (!match && !untiered) return;
			const event = (match ? match[1] : untiered![1]) as FireworkSoundEvent;
			const tier = match ? match[2] as SoundTier : untieredTier;
			bands.forEach((band, variant) => add(catalogueKey(event, tier, band), firstHandle + index * handlesPerSound + variant));
		});
		this.catalogue = catalogue;
	}

	/** Whether this is the first time in this tick the key is asked for. */
	private firstThisTick(key: string): boolean {
		const tick = date.ticksElapsed;
		if (tick !== this.playedTick) {
			this.playedTick = tick;
			this.playedThisTick = [];
		}
		if (this.playedThisTick.indexOf(key) >= 0) return false;
		this.playedThisTick.push(key);
		return true;
	}

	/** Plays a sound without tiers in the middle of its tier, so only the random change of rate applies. */
	private playUntiered(event: FireworkSoundEvent, position: CoordsXYZ, loudness?: Loudness, duckTiles?: number): void {
		this.play(event, tiers.indexOf(untieredTier) + 0.5, position, loudness, duckTiles);
	}

	/** Plays a sound of the event at the level; unless told otherwise with more copies for bigger fireworks, and heard by ducks as far as duckRangeTiles() gives. */
	private play(event: FireworkSoundEvent, level: number, position: CoordsXYZ, loudness: Loudness = { copies: ampCopies(level, this.maxCopies), volume: fullVolume }, duckTiles: number = duckRangeTiles(event, level)): void {
		const zoom = mainViewZoom();
		if (zoom === undefined) return;
		if (getScareDucks()) this.scareDucks(position, duckTiles * tileSize);
		// Asked for but not arrived yet: the Fireworks Sounds plugin is still loading them
		if (!this.catalogue && this.requested) return;
		const id = this.pickSound(event, tierOf(level), zoomBand(zoom));
		if (id === undefined) return;
		const rate = playbackRate(level, Math.random());
		// The game's volume only goes so far, so louder sounds are played several times at once. The Firework volume
		// setting plays fewer copies, and the rest of it as volume. Near the view the game caps a sound at volume 1, so
		// on its last copy a sound only gets quieter there below 1; it then loses the boost that lifts far sounds.
		const wanted = loudness.copies * volumeGain(getFireworkVolume());
		if (wanted <= 0) return;
		const copies = Math.max(1, Math.round(wanted));
		const volume = wanted < 1 ? Math.min(1, loudness.volume) * wanted : loudness.volume * wanted / copies;
		for (let copy = 0; copy < copies; copy++) {
			audio.playSound(id, position, rate, volume);
		}
	}

	/** Makes the ducks within the range (world units across the map) fly away, unless they do already or their position is frozen; now and then one quacks. */
	private scareDucks(position: CoordsXYZ, range: number): void {
		const tick = date.ticksElapsed;
		if (tick !== this.ducksTick) {
			this.ducksTick = tick;
			this.ducksOfTick = map.getAllEntities("duck");
		}
		for (const duck of this.ducksOfTick) {
			if (duck.positionFrozen || duck.animation === "flyAway") continue;
			const dx = duck.x - position.x;
			const dy = duck.y - position.y;
			if (dx * dx + dy * dy > range * range) continue;
			duck.orientation = awayOrientation(position, duck);
			duck.animation = "flyAway";
			if (Math.random() < quackChance) {
				audio.playSound("quack", { x: duck.x, y: duck.y, z: duck.z }, quackRate + quackRateSpread * (2 * Math.random() - 1));
			}
		}
	}

	private getCatalogue(): Map<string, number[]> {
		if (!this.catalogue) {
			throw new Error("Fireworks: a firework sound was played before the sounds were asked for");
		}
		return this.catalogue;
	}
}

export const fireworkAudio = new FireworkAudio();

/** Registers the action the Fireworks Sounds plugin answers with; called when the plugin starts, before any sound is asked for. */
export function registerSoundReceiver(): void {
	context.registerAction<ReceiveSoundsArgs>(receiveSoundsAction, () => ({}), event => {
		fireworkAudio.receiveSounds(event.args.firstHandle, event.args.count);
		return {};
	});
}
