import { handlesPerSound } from "./sounds";

/** The custom game action the Fireworks plugin calls to ask the Fireworks Sounds plugin for its sounds. */
export const sendSoundsAction = "SendFireworkAudioID";
/** The custom game action the Fireworks Sounds plugin calls with the handle of the first sound, and how many handles there are. */
export const receiveSoundsAction = "ReceiveFireworkAudioID";

/** What the Fireworks plugin gets: the handle of the first sound, the others following one after the other. */
export interface ReceiveSoundsArgs {
	firstHandle: number;
	count: number;
}

/** What the loader needs from the game; tests replace it. */
export interface SoundPackHost {
	/** The names of the sounds with the base64 .wav of the sound and of its Mid and Far variants, in the order they are loaded. */
	sounds(): { name: string; data: string[] }[];
	loadSound(base64Wav: string): number;
	/** Runs the function on a later frame, outside whatever runs now. */
	later(run: () => void): void;
	/** Runs the function once the game has drawn what is on screen now, like a window just opened. */
	afterDraw(run: () => void): void;
	isPaused(): boolean;
	setPaused(paused: boolean): void;
	showLoading(): void;
	closeLoading(): void;
	send(args: ReceiveSoundsArgs): void;
	now(): number;
	log(message: string): void;
}

/**
 * Loads the sounds once, for as long as the game runs, and hands them to the Fireworks plugin when it asks. The first
 * time it pauses the game, shows a window, and loads every sound and its variants in one go, so the handles follow one
 * another.
 */
export class SoundPackLoader {
	private handles: ReceiveSoundsArgs | undefined;
	private loading = false;

	constructor(private readonly host: SoundPackHost) {}

	/** Sends the handles, loading the sounds first if they are not loaded yet. */
	request(): void {
		if (this.handles) {
			const handles = this.handles;
			this.host.later(() => this.host.send(handles));
			return;
		}
		if (this.loading) return;
		this.loading = true;
		// Started on a later frame, outside the game action that asked for it
		this.host.later(() => this.load());
	}

	private load(): void {
		const wasPaused = this.host.isPaused();
		this.host.setPaused(true);
		this.host.showLoading();
		// The game draws nothing while the sounds load, so the window has to be on screen first
		this.host.afterDraw(() => {
			// const started = this.host.now();
			const sounds = this.host.sounds();
			this.handles = this.loadAll(sounds.map(sound => sound.data));
			this.loading = false;
			this.host.closeLoading();
			this.host.setPaused(wasPaused);
			// this.host.log(`Fireworks Sounds: loaded ${sounds.length} sound${sounds.length === 1 ? "" : "s"} in ${this.host.now() - started} ms`);
			this.host.send(this.handles);
		});
	}

	/** Loads all sounds and variants in one go, so their handles follow one another. */
	private loadAll(variants: string[][]): ReceiveSoundsArgs {
		let firstHandle = 0;
		let count = 0;
		for (const sound of variants) {
			for (const data of sound) {
				const handle = this.host.loadSound(data);
				if (count === 0) {
					firstHandle = handle;
				}
				else if (handle !== firstHandle + count) {
					throw new Error(`Fireworks Sounds: sound handle ${handle} does not follow on from ${firstHandle + count - 1}`);
				}
				count++;
			}
		}
		if (count !== variants.length * handlesPerSound) {
			throw new Error(`Fireworks Sounds: loaded ${count} handles for ${variants.length} sounds`);
		}
		return { firstHandle, count };
	}
}
