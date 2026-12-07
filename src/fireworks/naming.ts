// Names of definitions: the editors' default names, and finding or searching by name.

export function createNameSearch(query: string): (name: string) => boolean {
	const normalizedQuery = query.trim().toLowerCase();
	return name => name.toLowerCase().indexOf(normalizedQuery) >= 0;
}

/** First unused "<prefix> <n>" name, counting up from 1. */
export function nextFreeName(prefix: string, existingNames: string[]): string {
	let index = 1;
	while (existingNames.indexOf(`${prefix} ${index}`) >= 0) {
		index++;
	}
	return `${prefix} ${index}`;
}

/** Index of the item with the given name, or -1 when the name is empty or no longer in the list. */
export function findIndexByName<T extends { name: string }>(items: T[], name: string | undefined): number {
	if (!name) {
		return -1;
	}
	for (let index = 0; index < items.length; index++) {
		if (items[index].name === name) {
			return index;
		}
	}
	return -1;
}

/**
 * A name read from stored data. Names are trimmed once here and when an editor saves them,
 * so everywhere else a name can be compared and looked up as it is.
 */
export function readName(value: unknown): string {
	return String(value ?? "").trim();
}
