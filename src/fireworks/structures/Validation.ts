import type { ColourSequence } from "./ColourStructures";
import type { GroundEffect, Shell } from "./Firework";
import type { LaunchSite } from "./LaunchSite";
import type { Load } from "./Load";
import type { Sequence } from "./Sequence";

// What the definitions check themselves against, in a module of its own so the definitions need not import the
// usage checker, which works on the stored definitions.

export interface ValidationContext {
	colourSequences: ColourSequence[];
	loadMap: Map<string, Load>;
	shellMap: Map<string, Shell>;
	groundEffectMap: Map<string, GroundEffect>;
	sequenceMap: Map<string, Sequence>;
	launchSites: LaunchSite[];
	/** Internal: cycle guard used by Sequence.isValid – do not set manually. */
	_visitedSequences?: Set<string>;
}

export interface ValidationIssue {
	path: string;
	problem: string;
}
