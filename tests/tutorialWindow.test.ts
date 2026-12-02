import { describe, expect, it, vi } from "vitest";

// As in the game when the plugin starts: the images are not loaded yet, so asking for one fails
vi.mock("../src/img/images", () => ({ customImageFor: () => { throw new Error("asked before loadCustomSprites"); } }));

import { overridesHelpPage, tutorialPages } from "../src/ui/tutorialWindow";

// The longest paragraph and line of the tutorial of v1.0, which are known to show in full in the game.
const maxParagraphLength = 368;
const maxLineLength = 80;

describe("the tutorial's texts", () => {
	const paragraphs = [...tutorialPages.map(({ page }) => page), overridesHelpPage].flat();

	it("keeps every paragraph within the string length the game shows", () => {
		const tooLong = paragraphs.map(lines => lines.join("\n")).filter(text => text.length > maxParagraphLength);
		expect(tooLong).toEqual([]);
	});

	it("keeps every line within the width of the window", () => {
		const tooLong = paragraphs.flat().filter(line => line.length > maxLineLength);
		expect(tooLong).toEqual([]);
	});
});
