/** The kinds of definitions that other definitions refer to by name. */
export enum ReferenceKind {
	Load = "load",
	LaunchSite = "launchSite",
	ColourSequence = "colourSequence",
	Shell = "shell",
	GroundEffect = "groundEffect",
	Sequence = "sequence"
}

/** A definition referred to by name. */
export interface Reference
{
	kind: ReferenceKind;
	name: string;
}

/** Whether a stored name refers to the referenced definition. An empty name refers to nothing. */
export function refersTo(storedName: string | undefined, ref: Reference): boolean
{
	return ref.name !== "" && storedName === ref.name;
}
