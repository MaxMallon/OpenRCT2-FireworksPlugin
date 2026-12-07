import { describe, expect, it } from "vitest";
import { Colour } from "openrct2-flexui";
// Loaded first: the effect classes and the persistent state import each other, and only resolve in this order.
import "../src/fireworks/persistent";
import { ColourOverridable, LoadColours } from "../src/fireworks/structures/ColourStructures";
import { FountainEffectPhase } from "../src/fireworks/structures/effects/EmitterEffects/fountainEffect";
import { applyLoadColoursEditor, createLoadColoursEditor } from "../src/ui/EffectDefineWindows/effectWindowTemplate";
import { CrackleEffect } from "../src/fireworks/structures/effects/EmitterEffects/crackleEffect";
import { SprayEffectFromGround } from "../src/fireworks/structures/effects/burstEffects/sprayEffect";
import { replacePhase } from "../src/ui/EffectDefineWindows/fountainEffectWindow";
import { formatListNumber } from "../src/ui/EffectDefineWindows/precisionBurstEffectWindow";
import { isNewerVersion, parseExport } from "../src/ui/importExportWindow";

function phase(duration: number): FountainEffectPhase {
	return new FountainEffectPhase(2, 40, Colour.BrightYellow, Colour.Invisible, Colour.Invisible, Colour.White, false, 10, 0, 0, duration);
}

describe("effect window helpers", () => {
	it("gives crackle and spray an overridable colour, also when made with a plain one", () => {
		const fromPlain = new CrackleEffect(40, 2.5, 1, 1, Colour.BrightRed, 20);
		expect(fromPlain.colour).toEqual(new ColourOverridable(Colour.BrightRed, false, 1));

		const spray = new SprayEffectFromGround(20, 0, 0, 45, 0.8, 0, new ColourOverridable(Colour.BrightGreen, true, 3));
		expect(spray.colour).toEqual(new ColourOverridable(Colour.BrightGreen, true, 3));

		// Older saves stored a plain colour number
		expect(CrackleEffect.fromParkData({ colour: Colour.BrightRed }).colour.colour).toBe(Colour.BrightRed);
		expect(SprayEffectFromGround.fromParkData({ colour: { colour: Colour.BrightGreen, overridable: true, index: 2 } }).colour.index).toBe(2);
	});

	it("lets a sequence entry override the colour of crackle and spray", () => {
		const fromSlot = (value: ColourOverridable) => value.overridable ? new ColourOverridable(Colour.White, true, value.index) : value;
		const crackle = new CrackleEffect(40, 2.5, 1, 1, new ColourOverridable(Colour.BrightRed, true, 1), 20);
		const fixed = new SprayEffectFromGround(20, 0, 0, 45, 0.8, 0, Colour.BrightGreen);

		crackle.applyColourOverride(fromSlot);
		fixed.applyColourOverride(fromSlot);

		expect(crackle.colour.colour).toBe(Colour.White);
		expect(fixed.colour.colour).toBe(Colour.BrightGreen);
	});

	it("keeps the sequence name only when the pattern uses a colour sequence", () => {
		const source = new LoadColours([], "Rainbow", false, "solid", { head: Colour.BrightRed });

		const kept = createLoadColoursEditor(source, ["head"]);
		applyLoadColoursEditor(kept, true);
		expect(kept.colours.sequenceName).toBe("Rainbow");

		const cleared = createLoadColoursEditor(source, ["head"]);
		applyLoadColoursEditor(cleared, false);
		expect(cleared.colours.sequenceName).toBe("");
		expect(cleared.colours.getColour("head")).toBe(Colour.BrightRed);
	});

	it("formats list numbers without floating-point noise and keeps real decimals", () => {
		expect(formatListNumber(8.2 + 0.1)).toBe("8.3");
		expect(formatListNumber(0.1 + 0.2)).toBe("0.3");
		expect(formatListNumber(0.25)).toBe("0.25");
		expect(formatListNumber(33.333)).toBe("33.333");
		expect(formatListNumber(37.4764)).toBe("37.476");
		expect(formatListNumber(90)).toBe("90");
	});
});

describe("fountain phase editing", () => {
	it("replaces the edited phase wherever it has moved to", () => {
		const a = phase(40), b = phase(80), c = phase(120), updated = phase(200);
		expect(replacePhase([b, c, a], a, updated)).toEqual([b, c, updated]);
	});

	it("drops the edit when the phase is no longer in the list", () => {
		const a = phase(40), b = phase(80), updated = phase(200);
		const remaining = [b];
		const result = replacePhase(remaining, a, updated);
		expect(result).toBe(remaining);
		expect(Object.keys(result)).toEqual(["0"]);
	});
});

describe("import of exported data", () => {
	it("compares plugin versions by their numeric parts", () => {
		expect(isNewerVersion("1.2", "1.1-{BABYBLUE}BETA")).toBe(true);
		expect(isNewerVersion("2.0", "1.9.9")).toBe(true);
		expect(isNewerVersion("1.1", "1.1-{BABYBLUE}BETA")).toBe(false);
		expect(isNewerVersion("1.0", "1.1")).toBe(false);
		expect(isNewerVersion("unknown", "1.1")).toBe(false);
	});

	it("reads the version of a valid export", () => {
		const parsed = parseExport(JSON.stringify({ version: "9.3", launchSites: [{ name: "Site 1", position: { x: 1, y: 2, z: 3 } }] }));
		expect(parsed?.version).toBe("9.3");
		expect(parsed?.launchSites.map(site => site.name)).toEqual(["Site 1"]);
	});

	it("rejects text that is not an export", () => {
		expect(parseExport("not json")).toBeUndefined();
		expect(parseExport("{}")).toBeUndefined();
		expect(parseExport("null")).toBeUndefined();
	});

	it("never throws on data of the wrong shape", () => {
		const malformed = [
			{ version: "1.1", launchSites: 5 },
			{ version: "1.1", loadList: [null, { name: "Broken", effects: [{ className: "FountainEffect" }, 7] }] },
			{ version: "1.1", sequenceList: [{ name: "Broken", items: 5 }] },
			{ version: "1.1", shotShow: "none", colourSequences: [null] }
		];
		for (const data of malformed) {
			expect(() => parseExport(JSON.stringify(data))).not.toThrow();
		}
	});
});
