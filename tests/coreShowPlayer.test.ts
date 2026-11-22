import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Sequence, SequenceEntry, SequenceItemType } from "../src/fireworks/structures/Sequence";
import { InGameRecurringPeriod, Show, ShowTriggerKind } from "../src/fireworks/structures/Show";
import {
	getScheduledShowsStatus, getShowPlayerSnapshot, restoreShowPlayerFromSnapshot, StartAllEnabledShowProgrammes, StopShowProgramme
} from "../src/fireworks/showPlayer";

const state = vi.hoisted(() => ({
	shows: new Map(),
	sequences: new Map(),
	started: vi.fn()
}));

vi.mock("../src/img/images", () => ({
	GetColouredEffectSprite: () => 0,
	sprite: () => "",
	customImageFor: () => 0
}));

vi.mock("../src/fireworks/persistent", () => ({
	showMap: state.shows,
	sequenceMap: state.sequences,
	effectTick: 0,
	showPositionTarget: 0,
	externalShowTriggerActive: false,
	resolveSequence: () => undefined,
	GetShellByName: () => undefined,
	GetGroundEffectByName: () => undefined,
	GetConfiguredColourSequence: () => undefined,
	loadMap: new Map(),
	setShowTick: () => {},
	incrementShowTick: () => {},
	setInterruptWhenTooManyParticles: () => {},
	setExternalShowTriggerActive: () => {},
	registerShowPlayerCallbacks: () => {}
}));

vi.mock("../src/fireworks/fireworksEffectsPlayer", () => ({
	AddFireworksPlayer: state.started,
	ClearFireworksEffects: () => {},
	Play: () => {},
	Stop: () => {}
}));

vi.mock("../src/fireworks/particleSpawner", () => ({ ResetCounts: () => {} }));

function nested(name: string, delay: number): SequenceEntry {
	return new SequenceEntry(name, SequenceItemType.Sequence, delay);
}

function shot(delay: number): SequenceEntry {
	return new SequenceEntry("shell", SequenceItemType.Shell, delay);
}

describe("show scheduling status", () => {
	let hooks: { [hook: string]: () => void };
	let today: { day: number; month: number; year: number; ticksElapsed: number };

	beforeEach(() => {
		state.shows.clear();
		state.sequences.clear();
		state.started.mockReset();
		hooks = {};
		today = { day: 3, month: 0, year: 1, ticksElapsed: 1000 };
		vi.stubGlobal("date", today);
		vi.stubGlobal("context", {
			subscribe: (hook: string, callback: () => void) => {
				hooks[hook] = callback;
				return { dispose: () => { delete hooks[hook]; } };
			}
		});
		state.shows.set("nightly", new Show("nightly", "finale", true, "", "", { kind: ShowTriggerKind.InGameRecurring, period: InGameRecurringPeriod.Daily }, false, 0, undefined, true));
	});
	afterEach(() => {
		StopShowProgramme();
		vi.unstubAllGlobals();
	});

	it("reports a date-triggered show as playing for the length of its sequence after it fired", () => {
		state.sequences.set("finale", new Sequence("finale", [shot(0), shot(150)]));
		StartAllEnabledShowProgrammes();
		expect(getScheduledShowsStatus()).toEqual([{ name: "nightly", status: "Today", isPlaying: false }]);

		hooks["interval.day"]();
		expect(state.started).toHaveBeenCalledTimes(1);

		today.ticksElapsed = 1100;
		expect(getScheduledShowsStatus()[0].isPlaying).toBe(true);
		today.ticksElapsed = 1150;
		expect(getScheduledShowsStatus()[0]).toEqual({ name: "nightly", status: "1 day", isPlaying: false });
		today.ticksElapsed = 1000 + 528 + 50;
		expect(getScheduledShowsStatus()[0].isPlaying).toBe(false);
	});

	it("keeps the moment a date-triggered show fired across a save and reload", () => {
		state.sequences.set("finale", new Sequence("finale", [shot(0), shot(150)]));
		StartAllEnabledShowProgrammes();
		hooks["interval.day"]();

		const saved = JSON.parse(JSON.stringify(getShowPlayerSnapshot()));
		expect(saved[0].lastFireTicksElapsed).toBe(1000);

		restoreShowPlayerFromSnapshot({ ticks: 0, fireworkEffectsActive: true, interruptWhenTooManyParticles: true, players: [], showPlayers: saved });
		today.ticksElapsed = 1100;
		expect(getScheduledShowsStatus()[0].isPlaying).toBe(true);
	});

	it("does not report a show from a save without a fire moment as playing", () => {
		state.sequences.set("finale", new Sequence("finale", [shot(0), shot(150)]));
		restoreShowPlayerFromSnapshot({
			ticks: 0, fireworkEffectsActive: true, interruptWhenTooManyParticles: true, players: [],
			showPlayers: [{ showName: "nightly", lastFireTicksElapsed: -1, lastFireDay: 3, lastFireMonth: 0, lastFireYear: 1, announcementSent: false }]
		});

		expect(getScheduledShowsStatus()[0]).toEqual({ name: "nightly", status: "1 day", isPlaying: false });
	});

	it("works out a show's length when its sequences contain each other", () => {
		state.sequences.set("finale", new Sequence("finale", [shot(0), nested("loop", 100)]));
		state.sequences.set("loop", new Sequence("loop", [shot(30), nested("finale", 20), nested("loop", 10)]));
		StartAllEnabledShowProgrammes();
		hooks["interval.day"]();

		// finale: its nested "loop" starts at 100 and loop's last item is lit 60 ticks in.
		today.ticksElapsed = 1159;
		expect(() => getScheduledShowsStatus()).not.toThrow();
		expect(getScheduledShowsStatus()[0].isPlaying).toBe(true);
		today.ticksElapsed = 1160;
		expect(getScheduledShowsStatus()[0].isPlaying).toBe(false);
	});

	it("ignores unusable entries in saved scheduler state", () => {
		const broken: any = { ticks: 0, fireworkEffectsActive: false, interruptWhenTooManyParticles: true, players: [], showPlayers: [null, { showName: "gone" }, "nonsense"] };
		expect(() => restoreShowPlayerFromSnapshot(broken)).not.toThrow();
		expect(getShowPlayerSnapshot()).toEqual([]);

		broken.showPlayers = "nonsense";
		expect(() => restoreShowPlayerFromSnapshot(broken)).not.toThrow();
	});
});
