import type { Colour } from "openrct2-flexui";
import type { GroundEffect, Shell } from "./Firework";
import type { Load } from "./Load";

// The named definitions the definitions refer to, ex. the load a shell bursts into, looked up by name. Kept apart from
// persistent.ts, which stores them and imports every definition class to read and write the park, so the definitions
// do not import it back: persistent.ts registers its lookups here when it is loaded.

export interface NamedDefinitions {
	load(name: string): Load | undefined;
	shell(name: string): Shell | undefined;
	groundEffect(name: string): GroundEffect | undefined;
	/** The colours of a colour sequence, reversed when asked. */
	colourSequence(name: string, reverse: boolean): Colour[] | undefined;
}

let definitions: NamedDefinitions | undefined;

export function setNamedDefinitions(value: NamedDefinitions): void {
	definitions = value;
}

function current(): NamedDefinitions {
	if (!definitions) {
		throw new Error("Fireworks: a definition was looked up by name before persistent.ts registered the lookups");
	}
	return definitions;
}

export function getLoad(name: string): Load | undefined {
	return current().load(name);
}

export function getShell(name: string): Shell | undefined {
	return current().shell(name);
}

export function getGroundEffect(name: string): GroundEffect | undefined {
	return current().groundEffect(name);
}

export function getColourSequenceColours(name: string, reverse: boolean = false): Colour[] | undefined {
	return current().colourSequence(name, reverse);
}
