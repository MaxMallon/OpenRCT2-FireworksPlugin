import { describe, expect, it, vi } from "vitest";

// As in the game when the plugin starts: the images are not loaded yet, so asking for one fails
vi.mock("../src/img/images", () => ({ customImageFor: () => { throw new Error("asked before loadCustomSprites"); } }));

import { overridesHelpPage, tutorialPages } from "../src/ui/tutorialWindow";

// The longest paragraph of the tutorial of v1.0, which is known to show in full in the game.
const maxParagraphLength = 368;

// The game's font is not as wide for every character, so a line is measured with rough widths, an ordinary lowercase
// letter being 1. Lines measuring 68.4 to 69.1 ran past the window in the game; every line up to 67.8 fits.
const maxLineWidth = 68;
const narrow = "il.,':;!|I";
const semiNarrow = "fjrt()- ";
const wide = "mwMW";

function lineWidth(line: string): number {
	let width = 0;
	for (const character of line) {
		if (narrow.indexOf(character) >= 0) width += 0.4;
		else if (semiNarrow.indexOf(character) >= 0) width += 0.7;
		else if (wide.indexOf(character) >= 0) width += 1.4;
		else if (character !== character.toLowerCase()) width += 1.15;
		else width += 1;
	}
	return width;
}

describe("the tutorial's texts", () => {
	const paragraphs = [...tutorialPages, overridesHelpPage].flat();

	it("keeps every paragraph within the string length the game shows", () => {
		const tooLong = paragraphs.map(lines => lines.join("\n")).filter(text => text.length > maxParagraphLength);
		expect(tooLong).toEqual([]);
	});

	it("keeps every line within the width of the window", () => {
		const tooWide = paragraphs.flat().filter(line => lineWidth(line) > maxLineWidth);
		expect(tooWide).toEqual([]);
	});

	it("measures the lines that ran past the window as too wide", () => {
		expect(lineWidth("fireworks, such as balloons and money effects. Keep that in mind when creating")).toBeGreaterThan(maxLineWidth);
		expect(lineWidth("and whether they're active. The show needs a sequence, the master-sequence if")).toBeGreaterThan(maxLineWidth);
		expect(lineWidth("Colour-sequences, which are used by some effects such as the spray burst, and")).toBeGreaterThan(maxLineWidth);
	});
});
