import { showFireworksWindow } from "./ui/fireworksEditorWindow";
import { loadParkState, saveParkState, showPositionTarget, getHasSeenTutorial, setHasSeenTutorial } from "./fireworks/persistent";
import { AddNewsMessage, RemoveNewsMessageIfMessageCorrect, resumeEditingPaletteAfterSave, suspendEditingPaletteForSave } from "./fireworks/helpers";
import { initPlayerCallbacks, isFireworksActivityInProgress } from "./fireworks/fireworksEffectsPlayer";
import { initShowPlayerCallbacks, isShowProgrammeRunning } from "./fireworks/showPlayer";
import { UpdateLaunchSiteMapResize } from "./fireworks/persistent";
import { openTutorialWindow } from "./ui/tutorialWindow";
import { downloadURL } from "./pluginInfo";
import { loadFireworkSounds, registerSoundReceiver } from "./audio/fireworkAudio";

// The player's own setting of the cheat, captured while the plugin holds it switched on; undefined when not held.
let specialColourSchemesBeforeHold: boolean | undefined = undefined;
function onClickMenuItem()
{
	showFireworksWindow();
}

/** Switches the special colour schemes cheat on for as long as it is held; releasing puts the captured setting back. */
export function toggleSpecialColourSchemes(on: boolean = true)
{
	if (on)
	{
		if (specialColourSchemesBeforeHold === undefined)
		{
			specialColourSchemesBeforeHold = cheats.allowSpecialColourSchemes;
		}
		cheats.allowSpecialColourSchemes = true;
	}
	else if (specialColourSchemesBeforeHold !== undefined)
	{
		cheats.allowSpecialColourSchemes = specialColourSchemesBeforeHold;
		specialColourSchemesBeforeHold = undefined;
	}
}

const GetPluginMessage : string = "This park has been made with a Fireworks Show currently playing, made with the Fireworks Plugin. Please download the plugin to view the show at: " + downloadURL;
// Whether the message above is in the park's news list, waiting to be taken out after the save.
let pluginMessagePosted = false;
function addParkMessageIfShowsRunning()
{
	if (isShowProgrammeRunning() && !pluginMessagePosted) {
		AddNewsMessage(GetPluginMessage, showPositionTarget);
		pluginMessagePosted = true;
	}
}

// What the save handler changed for the duration of the save and has to put back once it is written.
let afterSavePending = false;
let resumeEditingPalette = false;
let resumeSpecialColourSchemes = false;

function onAfterSave()
{
	afterSavePending = false;
	try
	{
		if (pluginMessagePosted)
		{
			pluginMessagePosted = false;
			RemoveNewsMessageIfMessageCorrect(GetPluginMessage);
		}
	}
	finally
	{
		if (resumeSpecialColourSchemes)
		{
			resumeSpecialColourSchemes = false;
			if (specialColourSchemesBeforeHold !== undefined)
			{
				cheats.allowSpecialColourSchemes = true;
			}
		}
		if (resumeEditingPalette)
		{
			resumeEditingPalette = false;
			resumeEditingPaletteAfterSave();
		}
	}
}

/** Runs onAfterSave() once the save in progress has been written; several saves before then share one run. */
function scheduleAfterSave()
{
	if (afterSavePending)
	{
		return;
	}
	afterSavePending = true;

	// A timeout also runs while the game is paused; game ticks do not.
	context.setTimeout(onAfterSave, 0);
}

/** Stores the plugin state in the park and makes sure the park is saved with its own palette and cheat setting. */
function onMapSave()
{
	if (suspendEditingPaletteForSave())
	{
		resumeEditingPalette = true;
	}
	if (specialColourSchemesBeforeHold !== undefined)
	{
		cheats.allowSpecialColourSchemes = specialColourSchemesBeforeHold;
		resumeSpecialColourSchemes = true;
	}

	try
	{
		saveParkState();
		addParkMessageIfShowsRunning();
	}
	finally
	{
		scheduleAfterSave();
	}
}

export function startup()
{
	initPlayerCallbacks();
	initShowPlayerCallbacks();
	
	context.subscribe("map.resize", (e: MapChangeSizeArgs) => UpdateLaunchSiteMapResize(e.shiftX, e.shiftY));
	loadParkState();
	registerSoundReceiver();
	// Sounds are asked for when the editor first opens, unless the park is already playing fireworks.
	if (isShowProgrammeRunning() || isFireworksActivityInProgress())
	{
		loadFireworkSounds();
	}

	if (typeof context !== "undefined")
	{
		context.subscribe("map.save", () => onMapSave());
	}

	if (typeof ui !== "undefined")
	{
		ui.registerMenuItem("Fireworks", () => onClickMenuItem());
	}
	RemoveNewsMessageIfMessageCorrect(GetPluginMessage);
	if (!isShowProgrammeRunning())
	{
		if (!getHasSeenTutorial())
		{
			showFireworksWindow();
			openTutorialWindow();
			setHasSeenTutorial(true);
		}
	}
}