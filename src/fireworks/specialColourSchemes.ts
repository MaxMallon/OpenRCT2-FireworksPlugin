// The editor holds the special colour schemes cheat on while it is open, so every colour can be picked.

/** The player's own setting, while the cheat is held. */
let playerSetting: boolean | undefined;

export const isHoldingSpecialColourSchemes = (): boolean => playerSetting !== undefined;

/** Holds the cheat on, or releases it and puts the player's own setting back. */
export function toggleSpecialColourSchemes(on: boolean): void {
	if (on === isHoldingSpecialColourSchemes()) return;
	if (on) {
		playerSetting = cheats.allowSpecialColourSchemes;
		cheats.allowSpecialColourSchemes = true;
	}
	else {
		cheats.allowSpecialColourSchemes = playerSetting!;
		playerSetting = undefined;
	}
}
