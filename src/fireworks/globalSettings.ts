// Settings of the plugin that hold for every park, kept in the game's shared storage.

const scareDucksKey = "fireworks.scareDucks";

/** Read once and kept, as it is asked for with every firework sound. */
let scareDucks: boolean | undefined;

/** Whether ducks near a firework fly away from it when they hear it; on unless switched off. */
export function getScareDucks(): boolean {
	if (scareDucks === undefined) {
		scareDucks = context.sharedStorage.get<boolean>(scareDucksKey) !== false;
	}
	return scareDucks;
}

export function setScareDucks(value: boolean): void {
	scareDucks = value;
	context.sharedStorage.set(scareDucksKey, value);
}
