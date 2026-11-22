import type { Sequence } from "./Sequence";

/** The kinds of definitions that other definitions refer to by name. */
export type ReferenceKind = "load" | "launchSite" | "colourSequence" | "shell" | "groundEffect" | "sequence";

/** A definition referred to by name, as used when asking another definition whether it uses it. */
export interface Reference
{
	kind: ReferenceKind;
	/** Trimmed name of the definition. */
	name: string;
}

/** Builds a reference with a trimmed name. */
export function referenceTo(kind: ReferenceKind, name: string): Reference
{
	return { kind, name: name.trim() };
}

/** Whether a stored name refers to the referenced definition. An empty name refers to nothing. */
export function refersTo(storedName: string | undefined, ref: Reference): boolean
{
	return ref.name !== "" && (storedName ?? "").trim() === ref.name;
}

/** A definition that can tell whether it uses another one, and clear that use when the other one is deleted. */
export interface ReferenceHolder
{
	name: string;
	uses(ref: Reference): boolean;
	/** Whether the reference is named anywhere, also where it is not in use, such as a fan's site list outside multi-site mode. */
	mentions(ref: Reference): boolean;
	/** How the reference is used, for the delete prompt; undefined when there is nothing to add. */
	describeUse(ref: Reference): string | undefined;
	/**
	 * Clears the reference. Returns whether the definition is lost without it, so a cascading delete removes it as well.
	 * `lookup` finds sequences by name, for sequences that keep their timing while entries are removed.
	 */
	removeReference(ref: Reference, lookup?: (sequenceName: string) => Sequence | undefined): boolean;
}
