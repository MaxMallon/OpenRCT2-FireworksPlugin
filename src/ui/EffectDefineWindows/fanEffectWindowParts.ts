import { button, checkbox, Colour, compute, dropdown, flexible, groupbox, label, LayoutDirection, listview, store, type FlexibleLayoutContainer } from "openrct2-flexui";
import { DEFAULT_FAN_SETTINGS, FAN_FREE_PROFILE_MAX_ANGLE, FanEffect, FanFireOrder, FanLaunchMode, FanProfile, FanSettings, normalizeFanSettings } from "../../fireworks/structures/effects/sequenceEffects/fanEffect";
import { launchSites, launchSitesRevision } from "../../fireworks/persistent";
import { colouredButton } from "../ColouredButton";
import { customImageFor } from "../../img/images";
import { createNumberRow, ExplanationParagraph } from "./effectWindowTemplate";

const launchModes: FanLaunchMode[] = [FanLaunchMode.OneSite, FanLaunchMode.Offsets, FanLaunchMode.MultiSite];
const launchModeLabels = ["One site", "Offsets", "Multi-site"];
const fireOrders: FanFireOrder[] = [FanFireOrder.LeftToRight, FanFireOrder.RightToLeft, FanFireOrder.MiddleOut, FanFireOrder.OutsideIn, FanFireOrder.Random];
const profiles: FanProfile[] = [FanProfile.Flat, FanProfile.Concave, FanProfile.Convex, FanProfile.DiagonalLeft, FanProfile.DiagonalRight];
// Button images for the profiles above, in the same order, for a fan from one site and from several sites.
const oneSiteProfileImages = ["fanOneSiteFlat", "fanOneSiteConcave", "fanOneSiteConvex", "fanOneSiteDiagonalLeft", "fanOneSiteDiagonalRight"] as const;
const multiSiteProfileImages = ["fanMultiSiteFlat", "fanMultiSiteConcave", "fanMultiSiteConvex", "fanMultiSiteDiagonalLeft", "fanMultiSiteDiagonalRight"] as const;

/** Explanation of the settings shared by all fan effects; `shotsLabel` is the label of the window's shots row. */
export const createFanExplanation = (shotsLabel: string): ExplanationParagraph[] => [
	{ term: "Launch Sites", description: "Where the fan is launched from", height: 14 },
	{ term: "   One site", description: "All shots come from the launch site", height: 14 },
	{ term: "   Offsets", description: "Virtual sites are spread out in a line\naround the launch site, along the fan\norientation. Each one fires one shot.", height: 42 },
	{ term: "   Multi-site", description: "Pick several launch sites, ordered left\nto right. Each one fires one shot.", height: 28 },
	{ term: shotsLabel, description: "Shots in the fan. With Offsets or\nMulti-site: the number of sites.", height: 28 },
	{ term: "Fan Angle", description: "How wide the fan is. 0 gives parallel shots", height: 14 },
	{ term: "Fan Azimuth", description: "Horizontal direction the centre of the\nfan points towards, like a single shot", height: 28 },
	{ term: "Fan Tilt", description: "Tilt of the centre of the fan. 0 = up", height: 14 },
	{ term: "Fan Orientation", description: "Rotates the plane the fan spreads out in,\naround the axis made by azimuth and tilt", height: 28 },
	{ term: "Invert fan", description: "Makes the edge trajectories point\ntoward the centre", height: 28 },
	{ term: "Fire Order", description: "Order of the shots, as seen along the fan.\nMiddle/outwards orders fire two shots at once,\nexcept for the middle one of an odd fan.", height: 42 },
	{ term: "Delay", description: "Ticks between firings.\n0 fires everything at once", height: 28 },
	{ term: "Profile", description: "The shape drawn by the top of the fan. Above\n30 degrees only convex-top is available", height: 28 },
	{ term: "   flat-top", description: "All shots reach the same height", height: 14 },
	{ term: "   concave-top", description: "Highest at the edges, lowest in the middle", height: 14 },
	{ term: "   convex-top", description: "Highest in the middle, lowest at the edges", height: 14 },
	{ term: "   diagonal-left-top", description: "Rises from the left to the rightmost shot", height: 14 },
	{ term: "   diagonal-right-top", description: "Rises from the right to the leftmost shot", height: 14 },
	{ term: "Profile Depth", description: "Percentage of height lost by the lowest shots", height: 14 },
	{ term: "Site list", description: "Add launch sites, remove the selected one, or\nmove it left or right with the arrows", height: 28 },
];

export interface FanModel {
	numberShots: ReturnType<typeof store<number>>;
	fanAngle: ReturnType<typeof store<number>>;
	fanOrientation: ReturnType<typeof store<number>>;
	azimuth: ReturnType<typeof store<number>>;
	tilt: ReturnType<typeof store<number>>;
	invert: ReturnType<typeof store<boolean>>;
	siteSpacing: ReturnType<typeof store<number>>;
	siteCount: ReturnType<typeof store<number>>;
	delay: ReturnType<typeof store<number>>;
	profileDepth: ReturnType<typeof store<number>>;
	launchModeIndex: ReturnType<typeof store<number>>;
	fireOrderIndex: ReturnType<typeof store<number>>;
	profileIndex: ReturnType<typeof store<number>>;
	siteNames: ReturnType<typeof store<string[]>>;
	selectedSite: ReturnType<typeof store<number | undefined>>;
	addSiteIndex: ReturnType<typeof store<number>>;
	profileRestricted: boolean; // whether the window currently offers only the convex profile
	toSettings: () => FanSettings;
}

/** Creates the stores for the shared fan settings, taking the effect's values or the given defaults. */
export function createFanModel(effect: FanEffect | undefined, defaults: Partial<FanSettings> = {}): FanModel {
	const d: FanSettings = { ...DEFAULT_FAN_SETTINGS, ...defaults };
	const model: FanModel = {
		numberShots: store(effect?.numberShots ?? d.numberShots),
		fanAngle: store(effect?.fanAngle ?? d.fanAngle),
		fanOrientation: store(effect?.fanOrientation ?? d.fanOrientation),
		azimuth: store(effect?.azimuth ?? d.azimuth),
		tilt: store(effect?.tilt ?? d.tilt),
		invert: store(effect?.invert ?? d.invert),
		siteSpacing: store(effect?.siteSpacing ?? d.siteSpacing),
		siteCount: store(effect?.siteCount ?? d.siteCount),
		delay: store(effect?.delay ?? d.delay),
		profileDepth: store(effect?.profileDepth ?? d.profileDepth),
		launchModeIndex: store(Math.max(0, launchModes.indexOf(effect?.launchMode ?? d.launchMode))),
		fireOrderIndex: store(Math.max(0, fireOrders.indexOf(effect?.fireOrder ?? d.fireOrder))),
		profileIndex: store(Math.max(0, profiles.indexOf(effect?.profile ?? d.profile))),
		siteNames: store<string[]>((effect?.siteNames ?? d.siteNames).slice()),
		selectedSite: store<number | undefined>(undefined),
		addSiteIndex: store(0),
		profileRestricted: false,
		toSettings: () => ({
			numberShots: model.numberShots.get(),
			fanAngle: model.fanAngle.get(),
			fanOrientation: model.fanOrientation.get(),
			azimuth: model.azimuth.get(),
			tilt: model.tilt.get(),
			invert: model.invert.get(),
			launchMode: launchModes[model.launchModeIndex.get()] ?? FanLaunchMode.OneSite,
			siteSpacing: model.siteSpacing.get(),
			siteCount: model.siteCount.get(),
			siteNames: model.siteNames.get().slice(),
			fireOrder: fireOrders[model.fireOrderIndex.get()] ?? FanFireOrder.LeftToRight,
			delay: model.delay.get(),
			profile: profiles[model.profileIndex.get()] ?? FanProfile.Flat,
			profileDepth: model.profileDepth.get()
		})
	};
	const rawToSettings = model.toSettings;
	model.toSettings = () => normalizeFanSettings(rawToSettings());
	return model;
}

function dropdownRow(labelText: string, items: string[], selectedIndex: ReturnType<typeof store<number>>, onChange: (index: number) => void)
{
	return flexible({
		direction: LayoutDirection.Horizontal,
		height: 14,
		content: [
			label({ text: labelText, width: 140, height: 14 }),
			dropdown({ items, selectedIndex, onChange, width: 160, height: 14 })
		]
	});
}

function createSiteListEditor(model: FanModel)
{
	const moveSelected = (delta: number): void => {
		const idx = model.selectedSite.get();
		if (typeof idx !== "number") return;
		const target = idx + delta;
		const next = model.siteNames.get().slice();
		if (target < 0 || target >= next.length) return;
		[next[idx], next[target]] = [next[target], next[idx]];
		model.siteNames.set(next);
		model.selectedSite.set(target);
	};

	const addSite = (): void => {
		const site = launchSites[model.addSiteIndex.get()];
		if (!site) return;
		const next = [...model.siteNames.get(), site.name];
		model.siteNames.set(next);
		model.selectedSite.set(next.length - 1);
	};

	const removeSelected = (): void => {
		const idx = model.selectedSite.get();
		if (typeof idx !== "number") return;
		model.siteNames.set(model.siteNames.get().filter((_, i) => i !== idx));
		model.selectedSite.set(undefined);
	};

	return groupbox({
		text: "Launch sites (left to right)",
		height: 150,
		content: [
			listview({
				items: compute(model.siteNames, names => names.map((name, i) => [`${i + 1}`, name])),
				columns: [
					{ header: "#", width: "1w" },
					{ header: "Launch site", width: "4w" }
				],
				height: 70,
				canSelect: true,
				selectedCell: compute(model.selectedSite, index => index === undefined ? null : { row: index, column: 0 }),
				onClick: row => model.selectedSite.set(row)
			}),
			flexible({
				direction: LayoutDirection.Horizontal,
				height: 14,
				content: [
					dropdown({
						items: compute(launchSitesRevision, () => launchSites.map(site => site.name)),
						selectedIndex: model.addSiteIndex,
						onChange: index => model.addSiteIndex.set(index),
						height: 14,
						autoDisable: "never"
					})
				]
			}),
			flexible({
				direction: LayoutDirection.Horizontal,
				height: 14,
				content: [
					colouredButton({ text: "{WHITE}Add", width: 65, height: 28, colour: Colour.SaturatedGreen, colourDark: Colour.GrassGreenDark, colourLight: Colour.BrightGreen, onClick: addSite }),
					colouredButton({ text: "{WHITE}Remove", width: 65, height: 28, colour: Colour.SaturatedRed, colourDark: Colour.BordeauxRedDark, colourLight: Colour.BrightRed, onClick: removeSelected }),
					button({ image: "arrow_up", width: 28, height: 28, onClick: () => moveSelected(-1) }),
					button({ image: "arrow_down", width: 28, height: 28, onClick: () => moveSelected(1) })
				]
			})
		]
	});
}

/**
 * Sets the fan angle. When that changes which profiles are available, the profile is reset to match
 * and the window is rebuilt through `onLayoutChange`.
 */
export function setFanAngle(model: FanModel, value: number, onLayoutChange: () => void): void
{
	model.fanAngle.set(value);
	const restricted = value > FAN_FREE_PROFILE_MAX_ANGLE;
	if (restricted === model.profileRestricted) return;
	model.profileRestricted = restricted;
	model.profileIndex.set(profiles.indexOf(restricted ? FanProfile.Convex : FanProfile.Flat));
	onLayoutChange();
}

export interface FanRowOptions {
	shotsLabel: string;
	shotsMin: number;
	shotsMax: number;
	onLayoutChange: () => void; // rebuilds the window, as the launch mode changes which rows exist
}

/** The rows for all shared fan settings. */
export function createFanRows(model: FanModel, options: FanRowOptions): FlexibleLayoutContainer
{
	const mode = launchModes[model.launchModeIndex.get()] ?? FanLaunchMode.OneSite;
	const restrictedProfile = model.fanAngle.get() > FAN_FREE_PROFILE_MAX_ANGLE;
	model.profileRestricted = restrictedProfile;
	const profileImages = mode === FanLaunchMode.OneSite ? oneSiteProfileImages : multiSiteProfileImages;
	const modeRows: FlexibleLayoutContainer =
		mode === FanLaunchMode.OneSite ? [createNumberRow(options.shotsLabel, model.numberShots, options.shotsMin, options.shotsMax)]
		: mode === FanLaunchMode.Offsets ? [
			createNumberRow("Number of sites", model.siteCount, 1, 40),
			createNumberRow("Site spacing", model.siteSpacing, 0, 64)
		]
		: [createSiteListEditor(model)];

	return [
		dropdownRow("Launch Sites", launchModeLabels, model.launchModeIndex, index => {
			model.launchModeIndex.set(index);
			options.onLayoutChange();
		}),
		...modeRows,
		createNumberRow("Fan Angle", model.fanAngle, mode === FanLaunchMode.OneSite ? 10 : 0, 150, 1, 90, undefined, value => setFanAngle(model, value, options.onLayoutChange)),
		createNumberRow("Fan Azimuth", model.azimuth, -360, 360, 5),
		createNumberRow("Fan Tilt", model.tilt, 0, 90, 1),
		createNumberRow("Fan Orientation", model.fanOrientation, -360, 360, 5),
		checkbox({ text: "Invert fan", isChecked: model.invert, onChange: value => model.invert.set(value), height: 14 }),
		dropdownRow("Fire Order", fireOrders.map(o => o as string), model.fireOrderIndex, index => model.fireOrderIndex.set(index)),
		createNumberRow("Delay (ticks)", model.delay, 0, 100),
		label({ text: restrictedProfile ? `Profile (only convex-top above ${FAN_FREE_PROFILE_MAX_ANGLE} degrees)` : "Profile", height: 14 }),
		flexible({
			direction: LayoutDirection.Horizontal,
			height: 50,
			content: profiles.map((profile, index) => button({
				image: customImageFor(profileImages[index]),
				border: true,
				width: 74,
				height: 50,
				tooltip: profile,
				isPressed: compute(model.profileIndex, selected => selected === index),
				disabled: restrictedProfile && profile !== FanProfile.Convex,
				onClick: () => model.profileIndex.set(index)
			}))
		}),
		createNumberRow("Profile Depth (%)", model.profileDepth, 0, 90, 5)
	];
}
