import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/ui/windowState", () => ({ getMainWindowBounds: () => undefined }));

const EDITING = "rct2.water.wtrcyan";
const NIGHT = "custom.water.night";
const DAY = "custom.water.day";

type Helpers = typeof import("../src/fireworks/helpers");

/** A stand-in for the game's object manager with a single water slot. */
function createGame(loaded: string | undefined, installed: string[]) {
	const game = {
		loaded,
		installed: new Set(installed)
	};
	vi.stubGlobal("objectManager", {
		getObject: () => game.loaded === undefined ? null : { identifier: game.loaded },
		unload: () => { game.loaded = undefined; },
		load: (identifier: string) => {
			if (!game.installed.has(identifier) || game.loaded !== undefined) return null;
			game.loaded = identifier;
			return { identifier };
		}
	});
	return game;
}

describe("editing palette", () => {
	let helpers: Helpers;

	beforeEach(async () => {
		vi.resetModules();
		helpers = await import("../src/fireworks/helpers");
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("puts the park's own palette back for a save and the editing palette back afterwards", () => {
		const game = createGame(NIGHT, [EDITING, NIGHT]);

		helpers.loadDefaultPalette();
		expect(game.loaded).toBe(EDITING);

		expect(helpers.suspendEditingPaletteForSave()).toBe(true);
		expect(game.loaded).toBe(NIGHT);

		helpers.resumeEditingPaletteAfterSave();
		expect(game.loaded).toBe(EDITING);
	});

	it("leaves the park's own palette in place after a save once the editing palette is no longer wanted", () => {
		const game = createGame(NIGHT, [EDITING, NIGHT]);

		helpers.loadDefaultPalette();
		expect(helpers.suspendEditingPaletteForSave()).toBe(true);
		helpers.restorePalette();
		helpers.resumeEditingPaletteAfterSave();

		expect(game.loaded).toBe(NIGHT);
		expect(helpers.canRestorePalette()).toBe(false);
	});

	it("has nothing to suspend while the park's own palette is showing", () => {
		const game = createGame(NIGHT, [EDITING, NIGHT]);

		expect(helpers.suspendEditingPaletteForSave()).toBe(false);
		helpers.loadDefaultPalette();
		helpers.restorePalette();
		expect(helpers.suspendEditingPaletteForSave()).toBe(false);
		expect(game.loaded).toBe(NIGHT);
	});

	it("takes the park's water as it is now each time the editing palette is shown", () => {
		const game = createGame(NIGHT, [EDITING, NIGHT, DAY]);

		helpers.loadDefaultPalette();
		helpers.restorePalette();
		game.loaded = DAY;

		helpers.loadDefaultPalette();
		expect(game.loaded).toBe(EDITING);
		helpers.restorePalette();
		expect(game.loaded).toBe(DAY);
	});

	it("changes nothing for a park whose own palette is the editing palette", () => {
		const game = createGame(EDITING, [EDITING, NIGHT]);

		helpers.loadDefaultPalette();
		expect(helpers.canRestorePalette()).toBe(false);
		expect(helpers.suspendEditingPaletteForSave()).toBe(false);
		helpers.restorePalette();
		expect(game.loaded).toBe(EDITING);
	});

	it("keeps the park's own palette when the editing palette is not installed", () => {
		const game = createGame(NIGHT, [NIGHT]);

		helpers.loadDefaultPalette();
		expect(game.loaded).toBe(NIGHT);
		expect(helpers.suspendEditingPaletteForSave()).toBe(false);
	});
});
