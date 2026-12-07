import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	showRunning: true,
	paletteSuspended: false,
	cheatDuringSave: undefined as boolean | undefined,
	saveParkState: vi.fn(),
	addNews: vi.fn(),
	removeNews: vi.fn(),
	resumePalette: vi.fn(),
	loadSounds: vi.fn(),
	registerSoundReceiver: vi.fn(),
	fireworksActive: false
}));

vi.mock("../src/ui/fireworksEditorWindow", () => ({ showFireworksWindow: () => {} }));
vi.mock("../src/ui/tutorialWindow", () => ({ openTutorialWindow: () => {} }));
vi.mock("../src/audio/fireworkAudio", () => ({ fireworkAudio: { requestSounds: mocks.loadSounds }, registerSoundReceiver: mocks.registerSoundReceiver }));
vi.mock("../src/fireworks/fireworksEffectsPlayer", () => ({
	initPlayerCallbacks: () => {},
	isFireworksActivityInProgress: () => mocks.fireworksActive
}));
vi.mock("../src/fireworks/showPlayer", () => ({
	initShowPlayerCallbacks: () => {},
	isShowProgrammeRunning: () => mocks.showRunning
}));
vi.mock("../src/fireworks/persistent", () => ({
	loadParkState: () => {},
	saveParkState: mocks.saveParkState,
	showPositionTarget: 0,
	getHasSeenTutorial: () => true,
	setHasSeenTutorial: () => {},
	UpdateLaunchSiteMapResize: () => {}
}));
vi.mock("../src/fireworks/helpers", () => ({
	AddNewsMessage: mocks.addNews,
	RemoveNewsMessageIfMessageCorrect: mocks.removeNews,
	resumeEditingPaletteAfterSave: mocks.resumePalette,
	suspendEditingPaletteForSave: () => mocks.paletteSuspended
}));

type Startup = typeof import("../src/startup");

describe("startup save handling and cheat toggle", () => {
	let startupModule: Startup;
	let cheatModule: typeof import("../src/fireworks/specialColourSchemes");
	let hooks: { [hook: string]: (() => void)[] };
	let timeouts: (() => void)[];
	let cheatsStub: { allowSpecialColourSchemes: boolean };

	const save = () => hooks["map.save"].forEach(callback => callback());
	const runTimeouts = () => timeouts.splice(0).forEach(callback => callback());

	beforeEach(async () => {
		vi.resetModules();
		mocks.showRunning = true;
		mocks.paletteSuspended = false;
		mocks.cheatDuringSave = undefined;
		mocks.addNews.mockReset();
		mocks.removeNews.mockReset();
		mocks.resumePalette.mockReset();
		mocks.loadSounds.mockReset();
		mocks.fireworksActive = false;
		hooks = {};
		timeouts = [];
		cheatsStub = { allowSpecialColourSchemes: false };
		mocks.saveParkState.mockReset().mockImplementation(() => { mocks.cheatDuringSave = cheatsStub.allowSpecialColourSchemes; });
		vi.stubGlobal("cheats", cheatsStub);
		vi.stubGlobal("ui", { registerMenuItem: () => {} });
		vi.stubGlobal("context", {
			subscribe: (hook: string, callback: () => void) => {
				(hooks[hook] = hooks[hook] ?? []).push(callback);
				return { dispose: () => { hooks[hook].splice(hooks[hook].indexOf(callback), 1); } };
			},
			setTimeout: (callback: () => void) => { timeouts.push(callback); return timeouts.length; }
		});
		startupModule = await import("../src/startup");
		cheatModule = await import("../src/fireworks/specialColourSchemes");
		startupModule.startup();
		mocks.removeNews.mockClear();
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("loads the sounds at startup only when a show programme runs or fireworks are still going", async () => {
		// beforeEach started with a show programme running
		expect(mocks.loadSounds).toHaveBeenCalledTimes(1);
		// The Fireworks Sounds plugin answers through an action that has to be there before the sounds are asked for
		expect(mocks.registerSoundReceiver.mock.invocationCallOrder[0]).toBeLessThan(mocks.loadSounds.mock.invocationCallOrder[0]);

		const cases: [boolean, boolean, number][] = [[false, false, 0], [false, true, 1], [true, false, 1]];
		for (const [showRunning, fireworksActive, loads] of cases) {
			mocks.loadSounds.mockReset();
			mocks.showRunning = showRunning;
			mocks.fireworksActive = fireworksActive;
			vi.resetModules();
			(await import("../src/startup")).startup();
			expect(mocks.loadSounds).toHaveBeenCalledTimes(loads);
		}
	});

	it("posts one news message for saves that follow each other directly and removes it once", () => {
		save();
		save();
		expect(mocks.saveParkState).toHaveBeenCalledTimes(2);
		expect(mocks.addNews).toHaveBeenCalledTimes(1);
		expect(timeouts).toHaveLength(1);

		runTimeouts();
		expect(mocks.removeNews).toHaveBeenCalledTimes(1);
		expect(hooks["interval.tick"] ?? []).toHaveLength(0);
		expect(timeouts).toHaveLength(0);

		save();
		runTimeouts();
		expect(mocks.addNews).toHaveBeenCalledTimes(2);
		expect(mocks.removeNews).toHaveBeenCalledTimes(2);
	});

	it("posts no news message when no show programme is running", () => {
		mocks.showRunning = false;
		save();
		runTimeouts();

		expect(mocks.addNews).not.toHaveBeenCalled();
		expect(mocks.removeNews).not.toHaveBeenCalled();
	});

	it("shows the editing palette again after a save that suspended it", () => {
		save();
		runTimeouts();
		expect(mocks.resumePalette).not.toHaveBeenCalled();

		mocks.paletteSuspended = true;
		save();
		expect(mocks.resumePalette).not.toHaveBeenCalled();
		runTimeouts();
		expect(mocks.resumePalette).toHaveBeenCalledTimes(1);
	});

	it("does not switch off a cheat the player enabled when released without being held", () => {
		cheatsStub.allowSpecialColourSchemes = true;
		cheatModule.toggleSpecialColourSchemes(false);
		expect(cheatsStub.allowSpecialColourSchemes).toBe(true);
	});

	it("restores the setting captured when the cheat was first held", () => {
		cheatModule.toggleSpecialColourSchemes(true);
		cheatModule.toggleSpecialColourSchemes(true);
		expect(cheatsStub.allowSpecialColourSchemes).toBe(true);
		cheatModule.toggleSpecialColourSchemes(false);
		expect(cheatsStub.allowSpecialColourSchemes).toBe(false);

		cheatsStub.allowSpecialColourSchemes = true;
		cheatModule.toggleSpecialColourSchemes(true);
		cheatModule.toggleSpecialColourSchemes(false);
		cheatModule.toggleSpecialColourSchemes(false);
		expect(cheatsStub.allowSpecialColourSchemes).toBe(true);
	});

	it("saves the park with the player's own cheat setting while the plugin holds the cheat on", () => {
		cheatModule.toggleSpecialColourSchemes(true);
		save();
		expect(mocks.cheatDuringSave).toBe(false);
		runTimeouts();
		expect(cheatsStub.allowSpecialColourSchemes).toBe(true);

		cheatModule.toggleSpecialColourSchemes(false);
		expect(cheatsStub.allowSpecialColourSchemes).toBe(false);
	});
});
