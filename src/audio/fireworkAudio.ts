import { customSounds } from "./sounds";

// Sounds of shells being launched and bursting. A sound is chosen by how big the firework is (its tier)
// and how far the view is zoomed out (its band), from the loaded sounds named
// <event><Tier><Band><number>, ex. launchSmallNear1.wav or burstHugeFar2.wav: see sounds.ts for adding one.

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
	Burst = "burst"
}

const tiers = [SoundTier.Tiny, SoundTier.Small, SoundTier.Medium, SoundTier.Large, SoundTier.Huge];
const bands = [ZoomBand.Near, ZoomBand.Mid, ZoomBand.Far];

/** Where each tier above Tiny starts, by load size: the S, M, L and XL presets (1.5, 2.5, 4, 5) fall in Small to Huge. */
const sizeTierStarts = [1, 2, 3.25, 4.5];
/** Where each tier above Tiny starts, by time till stall: the shell presets (55, 75, 95, 115) fall in Small to Huge. */
const stallTierStarts = [45, 65, 85, 105];

function tierIndex(value: number, starts: number[]): number {
	let index = 0;
	while (index < starts.length && value >= starts[index]) index++;
	return index;
}

/** The tier of a load bursting, from its size. */
export function burstTier(loadSize: number): SoundTier {
	return tiers[tierIndex(loadSize, sizeTierStarts)];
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
	/** Every loaded sound by name. */
	sounds(): { name: string; id: number }[];
	/** Zoom level of the main view, or undefined without one (a headless server), when nothing is played. */
	zoom(): number | undefined;
	play(id: number, position: CoordsXYZ): void;
	random(): number;
}

const gameAudioOutput: AudioOutput = {
	sounds: customSounds,
	zoom: () => typeof ui === "undefined" ? undefined : ui.mainViewport.zoom,
	// The audio API is newer than some OpenRCT2 versions the plugin runs on.
	play: (id, position) => { if (typeof audio !== "undefined") audio.playSound(id, position); },
	random: Math.random
};

const soundNamePattern = /^(launch|burst)(Tiny|Small|Medium|Large|Huge)(Near|Mid|Far)\d*$/;

function catalogueKey(event: FireworkSoundEvent, tier: SoundTier, band: ZoomBand): string {
	return `${event}${tier}${band}`;
}

export class FireworkAudio {
	/** Ids of the loaded sounds by event, tier and band; read from the loaded sounds on first use. */
	private catalogue: Map<string, number[]> | undefined;

	constructor(private readonly output: AudioOutput = gameAudioOutput) {}

	/** Plays the sound of a shell leaving its launch site. */
	playShellLaunch(timeTillStall: number, loadSize: number, position: CoordsXYZ): void {
		this.play(FireworkSoundEvent.Launch, launchTier(timeTillStall, loadSize), position);
	}

	/** Plays the sound of a shell's load bursting. */
	playShellBurst(loadSize: number, position: CoordsXYZ): void {
		this.play(FireworkSoundEvent.Burst, burstTier(loadSize), position);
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

	private play(event: FireworkSoundEvent, tier: SoundTier, position: CoordsXYZ): void {
		const zoom = this.output.zoom();
		if (zoom === undefined) return;
		const id = this.pickSound(event, tier, zoomBand(zoom));
		if (id !== undefined) this.output.play(id, position);
	}

	private getCatalogue(): Map<string, number[]> {
		if (!this.catalogue) {
			this.catalogue = new Map();
			for (const sound of this.output.sounds()) {
				const match = soundNamePattern.exec(sound.name);
				if (!match) continue;
				const key = catalogueKey(match[1] as FireworkSoundEvent, match[2] as SoundTier, match[3] as ZoomBand);
				this.catalogue.set(key, [...(this.catalogue.get(key) ?? []), sound.id]);
			}
		}
		return this.catalogue;
	}
}

/** The firework sounds of the game. */
export const fireworkAudio = new FireworkAudio();
