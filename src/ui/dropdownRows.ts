// Rows of the launch site and ride dropdowns. A stored name or id that no longer matches anything
// keeps its own row, so the dropdown does not silently switch to another one.

const NO_LAUNCH_SITE_LABEL = "[None]";

/** Dropdown rows for a launch-site picker; a selected name without a matching site gets its own row. */
export function launchSiteDropdownItems(siteNames: string[], selectedName: string): string[] {
	const items = [NO_LAUNCH_SITE_LABEL, ...siteNames];
	if (selectedName && siteNames.indexOf(selectedName) < 0) {
		items.push(`${selectedName} [missing]`);
	}
	return items;
}

export function launchSiteDropdownIndex(siteNames: string[], selectedName: string): number {
	if (!selectedName) {
		return 0;
	}
	const index = siteNames.indexOf(selectedName);
	return index >= 0 ? index + 1 : siteNames.length + 1;
}

/** Launch-site name a dropdown row stands for; the extra "missing" row keeps the selected name. */
export function launchSiteDropdownSelection(siteNames: string[], selectedName: string, index: number): string {
	if (index <= 0) {
		return "";
	}
	return index <= siteNames.length ? siteNames[index - 1] : selectedName;
}

export interface RideChoice {
	id: number;
	name: string;
}

const NO_RIDE_LABEL = "[No ride selected]";

function rideIsListed(rides: RideChoice[], selectedId: number): boolean {
	return rides.some(ride => ride.id === selectedId);
}

/** Dropdown rows for a ride picker; a selected id without a matching ride gets a leading placeholder row. */
export function rideDropdownItems(rides: RideChoice[], selectedId: number): string[] {
	const names = rides.map(ride => ride.name);
	return rideIsListed(rides, selectedId) ? names : [NO_RIDE_LABEL, ...names];
}

export function rideDropdownIndex(rides: RideChoice[], selectedId: number): number {
	for (let index = 0; index < rides.length; index++) {
		if (rides[index].id === selectedId) {
			return index;
		}
	}
	return 0;
}

/** Ride id a dropdown row stands for, or undefined for the placeholder row. */
export function rideDropdownSelection(rides: RideChoice[], selectedId: number, index: number): number | undefined {
	const rideIndex = rideIsListed(rides, selectedId) ? index : index - 1;
	const ride = rides[rideIndex];
	return ride ? ride.id : undefined;
}
