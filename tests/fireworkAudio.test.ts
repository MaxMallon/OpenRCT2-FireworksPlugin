import { afterEach, describe, expect, it, vi } from "vitest";
import { awayOrientation, burstLevel, duckRangeTiles, fountainDuckRangeTiles, FireworkAudio, FireworkSoundEvent, fountainFullHeight, fullVolume, launchLevel, playbackRate, smallLaunchLevel, SoundTier, tierOf, volumeGain, ZoomBand, zoomBand } from "../src/audio/fireworkAudio";

const state = vi.hoisted(() => ({ names: [] as string[], scaring: true, volume: 100 }));

vi.mock("../src/audio/sounds", () => ({ soundNames: state.names, handlesPerSound: 3 }));
vi.mock("../src/fireworks/globalSettings", () => ({ getScareDucks: () => state.scaring, getFireworkVolume: () => state.volume }));

interface Game {
	/** One entry for every sound played, however many copies of it. */
	played: { id: number | string; position: CoordsXYZ; rate: number }[];
	loudness: { copies: number; volume: number }[];
	/** How often the Fireworks Sounds plugin was asked for the sounds. */
	requests: number;
	ticks: number;
	duckList: Duck[];
	duckLookups: number;
}

/** The game as the audio class sees it: its sounds, main view, clock and ducks, with what was played. */
function output(names: string[], zoom: number | null = 0, random = 0): Game {
	const game: Game = { played: [], loudness: [], requests: 0, ticks: 0, duckList: [], duckLookups: 0 };
	state.names.splice(0, state.names.length, ...names);
	state.scaring = true;
	state.volume = 100;
	vi.stubGlobal("ui", zoom === null ? undefined : { mainViewport: { zoom } });
	vi.stubGlobal("date", { get ticksElapsed() { return game.ticks; } });
	vi.stubGlobal("map", { getAllEntities: () => { game.duckLookups++; return game.duckList; } });
	vi.stubGlobal("context", { executeAction: () => { game.requests++; } });
	vi.stubGlobal("audio", {
		playSound: (id: number | string, position: CoordsXYZ, rate: number, volume: number) => {
			// The copies of one sound follow each other with the same rate
			const last = game.played[game.played.length - 1];
			if (last && last.id === id && last.position === position && last.rate === rate && game.loudness[game.loudness.length - 1].volume === volume) {
				game.loudness[game.loudness.length - 1].copies++;
				return;
			}
			game.played.push({ id, position, rate });
			game.loudness.push({ copies: 1, volume });
		}
	});
	vi.spyOn(Math, "random").mockReturnValue(random);
	return game;
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const at = { x: 1, y: 2, z: 3 };

/**
 * The audio class with the handles of its sounds received, as in the game once the Fireworks Sounds plugin answers.
 * The handles start at 1 and every sound has three: Near, Mid and Far, so sound i is 1 + 3i, 2 + 3i and 3 + 3i.
 */
function prepared(): FireworkAudio {
	const audio = new FireworkAudio();
	audio.requestSounds();
	audio.receiveSounds(1, state.names.length * 3);
	return audio;
}

describe("sound tiers", () => {
	it("puts the burst size presets S, M, L and XL in Small to Huge", () => {
		expect(tierOf(burstLevel(0.5))).toBe(SoundTier.Tiny);
		expect(tierOf(burstLevel(1.5))).toBe(SoundTier.Small);
		expect(tierOf(burstLevel(2.5))).toBe(SoundTier.Medium);
		expect(tierOf(burstLevel(4))).toBe(SoundTier.Large);
		expect(tierOf(burstLevel(5))).toBe(SoundTier.Huge);
		expect(tierOf(burstLevel(5.5))).toBe(SoundTier.Huge);
		expect(tierOf(burstLevel(5.9))).toBe(SoundTier.Huge);
		expect(tierOf(burstLevel(6))).toBe(SoundTier.Biggest);
		expect(tierOf(burstLevel(10))).toBe(SoundTier.Biggest);
	});

	it("launches halfway between the shell's height and its load's size", () => {
		expect(tierOf(launchLevel(55, 1.5))).toBe(SoundTier.Small);
		expect(tierOf(launchLevel(115, 5))).toBe(SoundTier.Huge);
		expect(tierOf(launchLevel(115, 0.5))).toBe(SoundTier.Medium);
		expect(tierOf(launchLevel(20, 0.5))).toBe(SoundTier.Tiny);
		expect(tierOf(launchLevel(95, 2.5))).toBe(SoundTier.Medium);
		expect(tierOf(launchLevel(95, 4))).toBe(SoundTier.Large);
	});

	it("bands zoom levels into near, mid and far", () => {
		expect(zoomBand(-1)).toBe(ZoomBand.Near);
		expect(zoomBand(0)).toBe(ZoomBand.Near);
		expect(zoomBand(1)).toBe(ZoomBand.Mid);
		expect(zoomBand(2)).toBe(ZoomBand.Far);
		expect(zoomBand(3)).toBe(ZoomBand.Far);
	});
});

describe("playback rate", () => {
	it("plays the small end of a tier faster and the big end slower", () => {
		expect(playbackRate(burstLevel(1), 0.5)).toBeCloseTo(1.08);
		expect(playbackRate(burstLevel(1.5), 0.5)).toBeCloseTo(1);
		expect(playbackRate(burstLevel(1.99), 0.5)).toBeCloseTo(0.92, 1);
		expect(playbackRate(burstLevel(4), 0.5)).toBeLessThan(playbackRate(burstLevel(3.5), 0.5));
	});

	it("adds up to 4% either way at random, and stays between 0.88 and 1.12", () => {
		expect(playbackRate(burstLevel(1.5), 0)).toBeCloseTo(0.96);
		expect(playbackRate(burstLevel(1.5), 1)).toBeCloseTo(1.04);
		for (const size of [0, 0.5, 2, 3, 4.5, 6, 20]) {
			for (const random of [0, 0.5, 1]) {
				const rate = playbackRate(burstLevel(size), random);
				expect(rate).toBeGreaterThanOrEqual(0.88 - 1e-9);
				expect(rate).toBeLessThanOrEqual(1.12 + 1e-9);
			}
		}
	});

	it("places a launch halfway between its height and its load's size", () => {
		expect(launchLevel(55, 1.5)).toBeCloseTo(1.5);
		expect(launchLevel(95, 1.5)).toBeCloseTo(2.5);
		const rate = playbackRate(launchLevel(115, 0.5), 0.5);
		expect(rate).toBeGreaterThan(0.88);
		expect(rate).toBeLessThan(1.12);
	});
});

describe("getting the sounds", () => {
	it("asks the Fireworks Sounds plugin once, and finds every sound and variant from the first handle", () => {
		const game = output(["crowdCheer", "burstLarge1"]);
		const audio = new FireworkAudio();

		audio.requestSounds();
		audio.requestSounds();
		audio.receiveSounds(1, 6);

		expect(game.requests).toBe(1);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(4);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Mid)).toBe(5);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Far)).toBe(6);
	});

	it("plays nothing while the sounds are on their way", () => {
		const game = output(["burstHuge1"]);
		const audio = new FireworkAudio();
		audio.requestSounds();

		audio.playShellBurst(6, at);

		expect(game.played).toEqual([]);
	});

	it("is an error to get a different number of handles than there are sounds and variants", () => {
		output(["burstHuge1", "burstSmall1"]);
		const audio = new FireworkAudio();
		expect(() => audio.receiveSounds(1, 3)).toThrow("got 3 sound handles for 2 sounds");
	});

	it("asks for nothing without a main view", () => {
		const headless = output(["burstMedium1"], null);

		new FireworkAudio().requestSounds();
		new FireworkAudio().playShellBurst(2.5, at);

		expect(headless.requests).toBe(0);
		expect(headless.played).toEqual([]);
	});
});

describe("picking a sound", () => {
	it("picks randomly among the sounds of a tier", () => {
		const names = ["burstLarge1", "burstLarge2", "launchLarge1"];
		expect((output(names, 0, 0), prepared()).pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(1);
		expect((output(names, 0, 0.99), prepared()).pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(4);
	});

	it("falls back to the nearest tier, the smaller one first", () => {
		output(["burstSmall1", "burstHuge1"]);
		const audio = prepared();
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Large, ZoomBand.Near)).toBe(4);
		expect(audio.pickSound(FireworkSoundEvent.Burst, SoundTier.Medium, ZoomBand.Near)).toBe(1);
		expect(audio.pickSound(FireworkSoundEvent.Launch, SoundTier.Medium, ZoomBand.Near)).toBeUndefined();
	});

	it("ignores sounds that do not follow the naming", () => {
		const game = output(["crowdCheer", "burstMediumNear1"]);
		expect(prepared().pickSound(FireworkSoundEvent.Burst, SoundTier.Medium, ZoomBand.Near)).toBeUndefined();
	});
});

describe("playing", () => {
	it("plays a launch and a burst at the given position, in the band of the main view's zoom", () => {
		const game = output(["launchSmall1", "burstHuge1"], 1);
		const audio = prepared();

		audio.playShellLaunch(55, 1.5, at);
		audio.playShellBurst(5.7, at);

		// Mid variants: launchSmall1 -> 2, burstHuge1 -> 5.
		// The launch is in the middle of Small, the burst near the big end of Huge; random 0 takes 0.04 off both.
		expect(game.played).toEqual([{ id: 2, position: at, rate: 0.96 }, { id: 5, position: at, rate: expect.closeTo(0.912, 4) }]);
	});

	it("plays a crackle sized like a burst, once for all crackles starting in the same tick", () => {
		const game = output(["crackleSmall1", "crackleLarge1"]);
		const audio = prepared();
		const elsewhere = { x: 5, y: 6, z: 7 };

		audio.playCrackle(4, at);
		audio.playCrackle(4, elsewhere);
		game.ticks++;
		audio.playCrackle(1.5, elsewhere);

		expect(game.played).toEqual([{ id: 4, position: at, rate: expect.any(Number) }, { id: 1, position: elsewhere, rate: 0.96 }]);
	});

	it("plays a rocket taking off at a rate of 1, give or take the random change, in the band of the zoom", () => {
		const game = output(["rocketLaunch1", "rocketLaunchSmall1", "launchMedium1"], 2, 0.5);
		const audio = prepared();

		audio.playRocketLaunch(at);

		// rocketLaunch1 -> 3 (Far); rocketLaunchSmall1 does not follow the naming.
		expect(game.played).toEqual([{ id: 3, position: at, rate: 1 }]);
		expect(audio.pickSound(FireworkSoundEvent.Launch, SoundTier.Medium, ZoomBand.Near)).toBe(7);
	});

	it("plays a screamer's whistle like a rocket, from its own sounds", () => {
		const game = output(["rocketLaunch1", "screamer1", "screamerSmall1"], 0, 0);
		const audio = prepared();

		audio.playScreamer(at);

		expect(game.played).toEqual([{ id: 4, position: at, rate: 0.96 }]);
	});

	it("launches comets and sprays as Small or Medium by their height, once per spot and tick", () => {
		expect(smallLaunchLevel(10)).toBe(1);
		expect(smallLaunchLevel(55)).toBeCloseTo(1.5);
		expect(smallLaunchLevel(75)).toBeCloseTo(2.5);
		expect(smallLaunchLevel(200)).toBeLessThan(3);

		const game = output(["launchTiny1", "launchSmall1", "launchMedium1", "launchHuge1"]);
		const audio = prepared();
		const elsewhere = { x: 5, y: 6, z: 7 };

		audio.playSmallLaunch(10, at);
		audio.playSmallLaunch(10, at);
		audio.playSmallLaunch(200, elsewhere);
		game.ticks++;
		audio.playSmallLaunch(10, at);

		expect(game.played.map(sound => sound.id)).toEqual([4, 7, 4]);
	});

	it("amplifies bigger fireworks with more copies at full volume, but plays crackles once", () => {
		const game = output(["burstTiny1", "burstHuge1", "crackleLarge1"]);
		const audio = prepared();

		audio.playShellBurst(0.5, at);
		audio.playShellBurst(8, at);
		audio.playCrackle(4, at);

		expect(game.loudness[0].volume).toBe(fullVolume);
		expect(game.loudness[1].volume).toBe(fullVolume);
		expect(game.loudness[1].copies).toBeGreaterThan(game.loudness[0].copies);
		expect(game.loudness[2]).toEqual({ copies: 1, volume: fullVolume });
	});

	it("turns the firework volume down in decibels: a tenth at 50, about a hundredth at 1, silent at 0", () => {
		expect(volumeGain(100)).toBe(1);
		expect(volumeGain(75)).toBeCloseTo(0.3162);
		expect(volumeGain(50)).toBeCloseTo(0.1);
		expect(volumeGain(1)).toBeCloseTo(0.0105);
		expect(volumeGain(0)).toBe(0);
	});

	it("plays fewer copies, and the rest as volume, with the firework volume turned down, and nothing at 0", () => {
		const game = output(["burstHuge1", "rocketLaunch1"]);
		const audio = prepared();
		state.volume = 75;

		audio.playShellBurst(6, at);
		audio.playRocketLaunch(at);
		state.volume = 0;
		audio.playShellBurst(6, at);

		expect(game.loudness.length).toBe(2);
		expect(game.loudness[0].copies).toBe(3);
		expect(game.loudness[0].copies * game.loudness[0].volume).toBeCloseTo(fullVolume * 10 * volumeGain(75));
		// On its last copy a sound plays below volume 1, the most the game plays it at near the view
		expect(game.loudness[1].copies).toBe(1);
		expect(game.loudness[1].volume).toBeCloseTo(volumeGain(75));
	});

	it("plays a rocket's launch once and a screamer's whistle twice, at full volume", () => {
		const game = output(["rocketLaunch1", "screamer1"]);
		const audio = prepared();

		audio.playRocketLaunch(at);
		audio.playScreamer(at);

		expect(game.loudness).toEqual([{ copies: 1, volume: fullVolume }, { copies: 2, volume: fullVolume }]);
	});

	it("plays a roman candle's pop as a Tiny launch", () => {
		const game = output(["launchTiny1", "launchSmall1"]);
		prepared().playTinyLaunch(at);
		expect(game.played.map(sound => sound.id)).toEqual([1]);
	});

	it("plays a fountain once, louder the higher it sprays, and not at all when it sprays nothing", () => {
		const game = output(["fountain1"]);
		const audio = prepared();

		audio.playFountain(fountainFullHeight / 2, at);
		audio.playFountain(fountainFullHeight * 2, at);
		audio.playFountain(0, at);

		expect(game.played.map(sound => sound.id)).toEqual([1, 1]);
		expect(game.loudness).toEqual([{ copies: 1, volume: fullVolume / 2 }, { copies: 1, volume: fullVolume }]);
	});

	it("is an error to play a sound before the sounds are asked for", () => {
		output(["burstHuge1"]);
		expect(() => new FireworkAudio().playShellBurst(6, at)).toThrow("before the sounds were asked for");
	});

	it("plays nothing without sounds", () => {
		const silent = output([]);
		prepared().playShellBurst(2.5, at);
		expect(silent.played).toEqual([]);
	});
});

describe("ducks", () => {
	const duck = (x: number, y: number, extra: Partial<Duck> = {}): Duck =>
		({ x, y, z: 0, orientation: 0, animation: "swim", positionFrozen: false, ...extra }) as Duck;
	const origin = { x: 1000, y: 1000, z: 300 };

	it("fly away in the one of their four directions most away from the firework", () => {
		expect(awayOrientation(origin, { x: 900, y: 1010 })).toBe(0);
		expect(awayOrientation(origin, { x: 1010, y: 1100 })).toBe(8);
		expect(awayOrientation(origin, { x: 1100, y: 990 })).toBe(16);
		expect(awayOrientation(origin, { x: 990, y: 900 })).toBe(24);
	});

	it("hear bursts from 8 tiles for the smallest to 100 for the biggest, launches and crackles less far", () => {
		expect(duckRangeTiles(FireworkSoundEvent.Burst, 0)).toBeCloseTo(8);
		expect(duckRangeTiles(FireworkSoundEvent.Burst, 5)).toBeCloseTo(100);
		expect(duckRangeTiles(FireworkSoundEvent.Burst, burstLevel(4))).toBeGreaterThan(duckRangeTiles(FireworkSoundEvent.Burst, burstLevel(2.5)));
		expect(duckRangeTiles(FireworkSoundEvent.Launch, 0)).toBeCloseTo(4);
		expect(duckRangeTiles(FireworkSoundEvent.Launch, 5)).toBeCloseTo(30);
		expect(duckRangeTiles(FireworkSoundEvent.Crackle, 2.5)).toBe(duckRangeTiles(FireworkSoundEvent.Launch, 2.5));
	});

	it("hear rockets from 4 tiles, screamers from 10, and fountains from 3 to 8 by their height", () => {
		expect(duckRangeTiles(FireworkSoundEvent.RocketLaunch, 2.5)).toBe(4);
		expect(duckRangeTiles(FireworkSoundEvent.Screamer, 2.5)).toBe(10);
		expect(fountainDuckRangeTiles(0)).toBe(3);
		expect(fountainDuckRangeTiles(fountainFullHeight)).toBe(8);
	});

	it("within range fly away from a firework sound, unless frozen or flying away already", () => {
		const game = output(["burstHuge1"]);
		const near = duck(1100, 1000);
		const frozen = duck(1000, 1100, { positionFrozen: true });
		const flying = duck(900, 1000, { animation: "flyAway", orientation: 8 });
		const far = duck(1000 + 32 * duckRangeTiles(FireworkSoundEvent.Burst, burstLevel(8)) + 10, 1000);
		game.duckList = [near, frozen, flying, far];

		prepared().playShellBurst(8, origin);

		expect(near).toMatchObject({ animation: "flyAway", orientation: 16 });
		expect(frozen.animation).toBe("swim");
		expect(flying.orientation).toBe(8);
		expect(far.animation).toBe("swim");
	});

	it("only fly away from a quiet sound when they are close", () => {
		const game = output(["crackleTiny1"]);
		const range = 32 * duckRangeTiles(FireworkSoundEvent.Crackle, burstLevel(0.5));
		const close = duck(1000 + range - 10, 1000);
		const further = duck(1000, 1000 + range + 10);
		game.duckList = [close, further];

		prepared().playCrackle(0.5, origin);

		expect(close.animation).toBe("flyAway");
		expect(further.animation).toBe("swim");
	});

	it("now and then quack as they fly away, higher than normal", () => {
		const game = output([], 0, 0);
		const near = duck(1100, 1000);
		game.duckList = [near];
		prepared().playShellBurst(8, origin);
		// Random 0: always quacks, at the low end of 1.4 give or take 0.1
		expect(game.played).toEqual([{ id: "quack", position: { x: 1100, y: 1000, z: near.z }, rate: expect.closeTo(1.3, 10) }]);

		const quiet = output([], 0, 1 / 40);
		quiet.duckList = [duck(1100, 1000)];
		prepared().playShellBurst(8, origin);
		expect(quiet.played).toEqual([]);
	});

	it("are left alone when the setting is off", () => {
		const game = output(["burstHuge1"]);
		state.scaring = false;
		const near = duck(1010, 1000);
		game.duckList = [near];

		prepared().playShellBurst(8, origin);

		expect(near.animation).toBe("swim");
		expect(game.duckLookups).toBe(0);
	});

	it("are looked up once for all the sounds of a tick", () => {
		const game = output(["burstHuge1"]);
		const audio = prepared();

		audio.playShellBurst(8, origin);
		audio.playShellBurst(8, origin);
		game.ticks++;
		audio.playShellBurst(8, origin);

		expect(game.duckLookups).toBe(2);
	});
});
