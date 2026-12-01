// The special colour schemes cheat, which the editor switches on while it is open so every colour can be picked,
// and puts back to the player's own setting when it closes and for the duration of every save.

/** The player's own setting of the cheat, captured while the plugin holds it switched on; undefined when not held. */
let beforeHold: boolean | undefined = undefined;

/** Switches the special colour schemes cheat on for as long as it is held; releasing puts the captured setting back. */
export function toggleSpecialColourSchemes(on: boolean = true): void
{
	if (on)
	{
		if (beforeHold === undefined)
		{
			beforeHold = cheats.allowSpecialColourSchemes;
		}
		cheats.allowSpecialColourSchemes = true;
	}
	else if (beforeHold !== undefined)
	{
		cheats.allowSpecialColourSchemes = beforeHold;
		beforeHold = undefined;
	}
}

/** Puts the player's own setting back for a save, while the cheat is held; returns whether it was held. */
export function releaseSpecialColourSchemesForSave(): boolean
{
	if (beforeHold === undefined) return false;
	cheats.allowSpecialColourSchemes = beforeHold;
	return true;
}

/** Switches the cheat on again after a save, if it is still held. */
export function holdSpecialColourSchemesAgain(): void
{
	if (beforeHold !== undefined)
	{
		cheats.allowSpecialColourSchemes = true;
	}
}
