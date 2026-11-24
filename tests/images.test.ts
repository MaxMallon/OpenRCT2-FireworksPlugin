import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("loading the custom sprites", () => {
	const allocate = vi.fn((count: number) => ({ start: 1000, count }));
	const setPixelData = vi.fn();

	beforeEach(() => {
		vi.resetModules();
		allocate.mockClear();
		setPixelData.mockClear();
		vi.stubGlobal("ui", { imageManager: { allocate, setPixelData } });
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("loads nothing until asked, and only once", async () => {
		const images = await import("../src/img/images");
		expect(allocate).not.toHaveBeenCalled();

		images.loadCustomSprites();
		images.loadCustomSprites();

		expect(allocate).toHaveBeenCalledTimes(1);
		expect(setPixelData).toHaveBeenCalledTimes(allocate.mock.calls[0][0]);
	});

	it("loads them when an image is asked for before any window opened", async () => {
		const images = await import("../src/img/images");

		expect(images.customImageFor("showTab")).toBeGreaterThanOrEqual(1000);
		images.customImageFor("loadTab");

		expect(allocate).toHaveBeenCalledTimes(1);
	});
});
