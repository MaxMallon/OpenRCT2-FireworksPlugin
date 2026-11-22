import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LaunchSite } from "../src/fireworks/structures/LaunchSite";

vi.mock("../src/img/images", () => ({
	GetColouredEffectSprite: () => 0,
	sprite: () => "",
	customImageFor: () => 0
}));

vi.mock("../src/ui/newerPluginVersionWarningWindow", () => ({
	openNewerPluginVersionWarningWindow: () => {}
}));

const KEY = "fireworks-plugin-state";
const UNREADABLE_KEY = "fireworks-plugin-state-unreadable";

type Persistent = typeof import("../src/fireworks/persistent");

describe("park state load and save", () => {
	let persistent: Persistent;
	let storage: Map<string, unknown>;
	let showError: ReturnType<typeof vi.fn>;

	beforeEach(async () => {
		vi.resetModules();
		storage = new Map();
		showError = vi.fn();
		vi.stubGlobal("context", {
			getParkStorage: () => ({
				get: (key: string) => storage.get(key),
				set: (key: string, value: unknown) => { storage.set(key, value); }
			})
		});
		vi.stubGlobal("ui", { showError });
		vi.spyOn(console, "log").mockImplementation(() => {});
		persistent = await import("../src/fireworks/persistent");
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("leaves stored data that cannot be read untouched, tells the user once, and keeps a copy when it is replaced", () => {
		const unreadable = "{ this is not the plugin's data";
		storage.set(KEY, unreadable);

		expect(() => persistent.loadParkState()).not.toThrow();
		expect(showError).toHaveBeenCalledTimes(1);

		persistent.saveParkState();
		persistent.saveParkState();
		expect(storage.get(KEY)).toBe(unreadable);
		expect(storage.has(UNREADABLE_KEY)).toBe(false);
		expect(showError).toHaveBeenCalledTimes(1);

		persistent.setLaunchSites([new LaunchSite("pad", { x: 1, y: 2, z: 3 }, undefined)]);
		persistent.saveParkState();
		expect(JSON.parse(storage.get(KEY) as string).launchSites).toHaveLength(1);
		expect(storage.get(UNREADABLE_KEY)).toBe(unreadable);
	});

	it("survives a load that fails as a whole and starts from an empty state", () => {
		const stored = JSON.stringify({ version: "1.0", launchSites: [{ name: "pad", position: { x: 1, y: 2, z: 3 } }] });
		storage.set(KEY, stored);
		persistent.registerEditorCallbacks(() => ({}), () => {}, () => {});
		const brokenStore = vi.spyOn(persistent.definedLoads, "set").mockImplementationOnce(() => {}).mockImplementationOnce(() => { throw new Error("boom"); });

		expect(() => persistent.loadParkState()).not.toThrow();
		brokenStore.mockRestore();

		expect(persistent.launchSites).toHaveLength(0);
		expect(showError).toHaveBeenCalledTimes(1);
		persistent.saveParkState();
		expect(storage.get(KEY)).toBe(stored);
	});

	it("loads readable data without a warning and saves it back, including data without playback state", () => {
		storage.set(KEY, JSON.stringify({ version: "1.0", launchSites: [{ name: "pad", position: { x: 1, y: 2, z: 3 } }] }));

		persistent.loadParkState();

		expect(showError).not.toHaveBeenCalled();
		expect(persistent.launchSites.map(site => site.name)).toEqual(["pad"]);
		persistent.saveParkState();
		expect(JSON.parse(storage.get(KEY) as string).launchSites).toHaveLength(1);
		expect(storage.has(UNREADABLE_KEY)).toBe(false);
	});

	it("still clears the stored state of a park where nothing was ever defined", () => {
		persistent.loadParkState();
		persistent.saveParkState();

		expect(storage.get(KEY)).toBe("");
	});
});
