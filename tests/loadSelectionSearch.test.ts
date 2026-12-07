import { beforeEach, describe, expect, it, vi } from "vitest";

const controls = vi.hoisted(() => ({
	textbox: vi.fn((params: { onChange: (value: string) => void }) => params),
	listview: vi.fn((params: { items: { get: () => string[][] }, onClick: (row: number) => void }) => params)
}));

vi.mock("openrct2-flexui", async importOriginal => {
	const actual = await importOriginal<typeof import("openrct2-flexui")>();
	return {
		...actual,
		textbox: controls.textbox,
		listview: controls.listview,
		label: vi.fn(),
		flexible: vi.fn(),
		window: () => ({ open: () => ({ close: vi.fn() }) })
	};
});
vi.mock("../src/ui/popupWindows", () => ({
	isPopupOpen: () => false,
	openPopupCustom: (_key: string, factory: (onClose: () => void) => unknown) => factory(() => {})
}));
vi.mock("../src/ui/ColouredButton", () => ({ colouredButton: vi.fn() }));
vi.mock("../src/ui/EffectDefineWindows/effectWindowTemplate", () => ({ EFFECT_SUB_WINDOW_GROUP: "effect-sub-window" }));
vi.mock("../src/fireworks/cloneHelpers", () => ({ cloneLoad: (load: unknown) => load }));
vi.mock("../src/fireworks/usageChecker", () => ({
	loadContainsShellOfShellsEffect: () => false,
	loadReferencesLoadByName: () => false
}));

import { Load } from "../src/fireworks/structures/Load";
import { openShellOfShellsLoadSelectionWindow } from "../src/ui/EffectDefineWindows/shellOfShellsSelectionWindow";

describe("load selection search", () => {
	beforeEach(() => {
		controls.textbox.mockClear();
		controls.listview.mockClear();
	});

	it("filters the picker by a substring without showing excluded loads", () => {
		const ball = new Load([], "big_ball_4");
		const excluded = new Load([], "small_ball");
		const other = new Load([], "comet");
		const onSelect = vi.fn();
		openShellOfShellsLoadSelectionWindow([ball, excluded, other], [excluded.name], onSelect);
		const search = controls.textbox.mock.calls[0][0];
		const list = controls.listview.mock.calls[0][0];

		expect(list.items.get().map(row => row[0])).toEqual(["big_ball_4", "comet"]);
		search.onChange(" BALL ");
		expect(list.items.get().map(row => row[0])).toEqual(["big_ball_4"]);
		list.onClick(0);
		expect(onSelect).toHaveBeenCalledWith(ball);
		search.onChange("missing");
		expect(list.items.get()).toEqual([]);
		search.onChange("  ");
		expect(list.items.get().map(row => row[0])).toEqual(["big_ball_4", "comet"]);
	});
});
