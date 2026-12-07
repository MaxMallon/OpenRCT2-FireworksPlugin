import { describe, expect, it } from "vitest";
import {
	launchSiteDropdownIndex,
	launchSiteDropdownItems,
	launchSiteDropdownSelection,
	rideDropdownIndex,
	rideDropdownItems,
	rideDropdownSelection
} from "../src/ui/dropdownRows";

describe("launch site dropdown", () => {
	const sites = ["Left", "Right"];

	it("maps existing sites to their rows", () => {
		expect(launchSiteDropdownItems(sites, "Right")).toEqual(["[None]", "Left", "Right"]);
		expect(launchSiteDropdownIndex(sites, "Right")).toBe(2);
		expect(launchSiteDropdownIndex(sites, "")).toBe(0);
		expect(launchSiteDropdownSelection(sites, "Right", 1)).toBe("Left");
		expect(launchSiteDropdownSelection(sites, "Right", 0)).toBe("");
	});

	it("shows a kept name whose site no longer exists instead of [None]", () => {
		expect(launchSiteDropdownItems(sites, "Tower")).toEqual(["[None]", "Left", "Right", "Tower [missing]"]);
		expect(launchSiteDropdownIndex(sites, "Tower")).toBe(3);
		expect(launchSiteDropdownSelection(sites, "Tower", 3)).toBe("Tower");
		expect(launchSiteDropdownSelection(sites, "Tower", 2)).toBe("Right");
	});
});

describe("ride dropdown", () => {
	const rides = [{ id: 7, name: "Carousel" }, { id: 3, name: "Wild Mouse" }];

	it("lists only rides when the stored ride exists", () => {
		expect(rideDropdownItems(rides, 3)).toEqual(["Carousel", "Wild Mouse"]);
		expect(rideDropdownIndex(rides, 3)).toBe(1);
		expect(rideDropdownSelection(rides, 3, 0)).toBe(7);
	});

	it("shows a placeholder instead of a ride that is not the stored one", () => {
		expect(rideDropdownItems(rides, 0)).toEqual(["[No ride selected]", "Carousel", "Wild Mouse"]);
		expect(rideDropdownIndex(rides, 0)).toBe(0);
		expect(rideDropdownSelection(rides, 0, 0)).toBeUndefined();
		expect(rideDropdownSelection(rides, 0, 2)).toBe(3);
		expect(rideDropdownItems([], 0)).toEqual(["[No ride selected]"]);
	});
});
