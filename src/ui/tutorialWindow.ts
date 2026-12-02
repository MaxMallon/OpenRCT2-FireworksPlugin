﻿import { Colour, flexible, label, LayoutDirection, tab } from "openrct2-flexui";
import { customImageFor } from "../img/images";
import { openPopupTabWindow } from "./popupWindows";

// A page is a list of paragraphs, a paragraph a list of lines. Every paragraph is one label, so it has to stay under
// the game's string length, and a line has to fit the window: tests/tutorialWindow.test.ts checks both.
export type TutorialPage = string[][];

const windowWidth = 420;
const lineHeight = 10;
const paragraphGap = 8;
/** Title bar, tab strip and padding around a page. */
const windowChrome = 66;

const aboutPage: TutorialPage = [
    ["Thank you for downloading the Fireworks plugin by MaxArceus!"],
    ["This plugin allows you to create and manage fireworks shows in your park,",
     "providing a wide range of features and customization options."],
    ["The process can be quite daunting at first but this tutorial will guide you",
     "through the basics and help you get started with creating your own fireworks",
     "displays."],
    ["The tabs in this tutorial correspond to the tabs in the main Fireworks Editor",
     "window and give an overview of each section and its functionality. Handily",
     "enough, the tabs are in the order that you will likely want to use them, so",
     "you can follow along with the tutorial as you explore the plugin."],
    ["Everything is saved in the park file and can be shared with anyone who also",
     "has the plugin. You can also open the parks without plugin safely but the",
     "fireworks will not work then of course."],
    ["The sounds come in a second plugin file, Fireworks_Sounds.js. Without it the",
     "fireworks are silent. The first time sounds are needed after starting the",
     "game, it pauses for a few seconds to load them."],
    ["Before we begin, one word of advice, be aware that a proper fireworks show",
     "takes a lot of time and patience to set up correctly, and also that the",
     "results are well worth the wait!"],
    ["See you in the next tab!"]
];

const launchSitesPage: TutorialPage = [
    ["Before you can start creating fireworks, you will need to set up the launch",
     "sites in the park."],
    ["Launch sites are the locations from which you can fire the fireworks,",
     "think of them as the big cardboard boxes with tubes that you might have",
     "seen on New Year's Eve and other similar celebrations."],
    ["On the left panel you can see the options to define a new launch site while",
     "the panel on the right shows the list of already defined launch sites."],
    ["When you make a new launch site don't forget to pick a good name. If you",
     "don't pick names, you'll just end up with a list of 'Site 1', 'Site 2' etc.,",
     "which isn't the clearest for finding back which is which later."],
    ["The launch sites can be placed either on a fixed location, or be attached to",
     "an entity, such a ride vehicle. The Pick On Map button allows you to select a",
     "location in the park by clicking, or selecting the entity by clicking on it."],
    ["If you do not click on an entity, the location will be set to the middle of",
     "the tile at the land surface height. You can use the XYZ spinners and arrow",
     "buttons to fine tune the location."],
    ["If you accidentally clicked an entity or no longer wish it to be linked,",
     "the unfollow button will detach the launch site from the entity. When you",
     "do follow an entity, the coordinates can be set to be relative to the entity,",
     "such as '20 units above'."],
    ["A launch site on an entity also turns and tilts along with it, so fireworks",
     "fired from a ride vehicle go the way the vehicle is pointing."]
];

const loadsPage: TutorialPage = [
    ["Now the fun begins! This is where you can define the loads for in shells,",
     "which will likely be the bulk of your show. A load is a collection of effects",
     "that will be fired upwards together in a shell, to create more complex",
     "effects in the sky."],
    ["Much like the launch sites tab, the left panel is where you can define a new",
     "load, while the right panel shows the list of already defined loads, with an",
     "additional search-field now as this list is likely to grow large. Once again,",
     "remember to name your items for your own sake!"],
    ["With the add-effect dropdown you can add various effects to the load. Each",
     "will spawn their own window with shape, size and colour settings for that",
     "specific effect. Each effect window has a '?' button for explanations."],
    ["Next to every colour in an effect window is an 'Overrideable' checkmark. Tick",
     "it and a sequence can replace that colour later on, so that one load can be",
     "reused in many colours. 'Pull From' is the number (1 to 10) of the override",
     "colour it takes. The tab after sequences explains how to set those."],
    ["The listview will show you the various effects you've added in a load. Of",
     "course you'll want to test out how it looks, which is precisely what the",
     "Test Load button is for. The bigger the load, the bigger the bang."],
    ["Beware of adding too many, or too large effects to a load as there's a hard",
     "cap of 6400 misc entities in the park, which includes things besides",
     "fireworks, such as balloons and money effects. Keep that in mind when creating",
     "your loads, and fireworks in general as it's very easy to hit that limit."],
    ["To help keep track of what the firework is doing, the plugin has a debug",
     "button that opens a window listing the current number of particles and",
     "various other useful stats. Another useful thing to know is untracked",
     "particles with the invisible colour will not be spawned at all, to save the",
     "budget."],
    ["You can remove unwanted effects with the delete mode, which works similar",
     "to the 'quick fire staff'."],
    ["To copy a load, click it in the list, change the name and press Add Load.",
     "This works the same for the items in the other tabs."]
];

const shellsPage: TutorialPage = [
    ["In the shells tab it's time to actually launch a load from a launch site,",
     "how exciting!"],
    ["You know the drill by now, left is the editor, right is the list, and give",
     "your shells proper names!"],
    ["A shell NEEDS a load, as what are you even firing otherwise. The main load",
     "can be selected with the button, and be chosen from the loads you've",
     "previously defined."],
    ["A shell can also have additional loads, 'Ascend Loads', which will be set off",
     "on the way up with a certain delay. This is optional, and only recommended",
     "for the largest of main loads and high up shells, if you're going for realism",
     "anyway."],
    ["A shell needs to be assigned to a launch site, from where it will be fired.",
     "At the bottom of the left panel you will find several settings that",
     "determine how the shell is fired."],
    ["It's possible for the shell to leave a trail, the colours of which can be",
     "chosen as well as how thick and dense it is. The colour of the shell itself",
     "can be chosen, too."],
    ["Small shells are represented by a single particle, but for bigger shells you",
     "may want to use the 'Big head type' to instead have a small cluster of",
     "particles represent the shell."],
    ["By default shells fire straight up but you can choose to fire them at an",
     "angle using Tilt and Azimuth. Tilt is the angle from straight up (0) to 45",
     "degrees diagonally up, and azimuth is the direction in which the shell will",
     "be fired in degrees."],
    ["Lastly, the shell will be given a height, and delay. In most cases these",
     "should be the same, (the sync check keeps them in sync), but you may choose",
     "to separate them. Height is how many game ticks it takes the shell to reach",
     "its max height before falling back down, basically it's the launch speed,",
     "while delay is how long until the main load is set off."],
    ["The random value will randomly adjust the trajectory params by a percentage.",
     "There are some preset buttons to give a quick preset for the launch params,",
     "they do not affect the loads."],
    ["A higher shell with a bigger load gets a heavier launch sound, and a bigger",
     "bang when it bursts."]
];

const groundEffectsPage: TutorialPage = [
    ["While shells form the spectacle of any given show, support effects form the",
     "supporting backbone role, like the bassist in a band. The support effects tab",
     "is similar to both shells and loads."],
    ["Left is the editor, right is the list. Remember to name your support effects."],
    ["Since support effects are not fired up, you can add effects directly in a",
     "support effect and assign a launch site to them. The effects available here",
     "differ from the ones in loads as these ones are suited for lighting on the",
     "ground, such as fountains, roman candles, batteries, rockets and screamers."],
    ["Unlike shells, which pop once and are over then, some support effects can",
     "last a while, continuously emitting sparks. Much like in the previous tabs,",
     "you can call the debugger, test out what you made (and stop it again), and",
     "delete unwanted effects."],
    ["The colours in these effects have the same 'Overrideable' checkmark as the",
     "ones in loads, for a sequence to replace them."]
];

const sequencePage: TutorialPage = [
    ["Sequences are the very core of this plugin. The basic concept is quite easy,",
     "it's just a list of shells and support effects to be lit at a certain time.",
     "However, sequences can also contain other sequences to build up parts of",
     "your show, and reuse certain combinations more easily. (A sequence cannot",
     "contain itself.)"],
    ["Once more the left panel is the editor, and the right panel the list.",
     "Naming is still important, even here. You begin your first sequence by adding",
     "a shell or support effect."],
    ["You will notice three input fields and two different 'add' buttons, as well as",
     "two little 'lock' checkmarks above the sequence listview. This can get tricky,",
     "so read carefully. You can either add items AT a certain time, or some delay",
     "AFTER a certain item already in the list."],
    ["If the index field is left empty, it will simply take the last item of the",
     "list. The time fields both work with the format of '2m30s20t', two minutes,",
     "30 seconds, 20 ticks, or any combination of those. You could just say '60t'",
     "for 1.5 seconds, '1m' for 1 minute for example, or simply '0' to fire it",
     "simultaneously with the previous."],
    ["Say you already have a short list of items, and the last item is at 10s.",
     "Now you add an item 2s after the last, it will naturally be at 12s.",
     "Now say you add another item AT 11s afterwards.",
     "Now the behaviour of the lock will become important, as it determines",
     "whether the time values, or the delay values are kept true."],
    ["If you lock the delay, since the last item was at 12s, and had a delay",
     "of 2 seconds, it will see that there's now the new item at 11 seconds,",
     "and so a delay of 2 seconds from there will shift the time to 13 seconds.",
     "Had you added it with the lock on time, the item would have stayed at",
     "12 seconds, and had its delay updated to 1 second."],
    ["This allows to either insert and shift the rest of the sequence forward, or",
     "insert and merge. If you add an item after another item with a delay greater",
     "than an already existing item after the index you're adding after, that is",
     "possible, but it will mean your new item does not appear directly after the",
     "index you selected, but rather wherever it fits chronologically."],
    ["Since sequences have a duration, when you add one to another sequence, you",
     "can choose how the 'add after' button should behave for it.",
     "A future item can either be added after the very start of the sub-sequence,",
     "or after the last item of the sub-sequence.",
     "In the listview this is indicated with the 'Next After' column."],
    ["It's always possible to add items to fire during a sub-sequence through the",
     "'add at' button however. If a sub-sequence was set to be 'next after end', and",
     "you insert something in the middle, essentially you get a negative delay time.",
     "As this would look confusing, it will instead say 0."],
    ["Each entry can also be given another launch site or other colours with the",
     "'Entry Overrides' button. The next tab of this tutorial is all about those."],
    ["Lastly there's a button to fully expand or collapse the sequence tree.",
     "It's possible but not recommended to edit in the expanded view, but it can be",
     "useful to get a better grasp on what sequences in sequences in sequences in..",
     "look like when in the actual show."]
];

const overridesPage: TutorialPage = [
    ["This one has no tab of its own in the editor: it is about the 'Entry",
     "Overrides' button of the sequence tab, which lets you reuse one firework in",
     "other colours and from other launch sites."],
    ["The 'Entry Overrides' button opens a window to change how one selected entry",
     "fires, without touching the shell or support effect itself. You can keep it",
     "open to the side while selecting other entries. 'Override Site' fires the",
     "entry from another launch site, for shells and support effects."],
    ["Colour overrides replace the colours marked 'Overrideable' in the effects.",
     "In manual mode you get 10 numbered colours: tick 'Override enabled' for the",
     "ones to use, and an effect colour with 'Pull From' 3 takes colour 3. In",
     "colour sequence mode the colours come from a colour sequence instead.",
     "Press 'Set Colours' to apply them to the entry."],
    ["'Double override' makes an override colour overrideable in turn. When the",
     "sequence is used inside a higher sequence, that colour is pulled from the",
     "colour overrides set on it there, by the number next to the checkmark. That",
     "way one sub-sequence can be reused in different colours. If nothing is set",
     "higher up, the entry's own colour is used."]
];

const showPage: TutorialPage = [
    ["Congrats on making it all the way here! Unless you skipped, that is, then",
     "you need to go back!"],
    ["The hard work is done. A show is basically a sequence with some extra bells",
     "and whistles."],
    ["One final time, the left panel is the editor, and right the list of shows,",
     "and whether they're active. The show needs a sequence, the master-sequence if",
     "you will."],
    ["A show is basically a recurring sequence, where you set the trigger to",
     "certain days of the year, or repeating it monthly, weekly (or even daily?),",
     "or simply every so many minutes. A show can also be left to another plugin",
     "to start."],
    ["About 1 minute, or 5 in game days before a show starts, a news message will",
     "appear, and another one as the show begins. Their messages are customizable,",
     "how fun! Leaving them empty will skip them."],
    ["When a show starts, it can be made to be synced up with a ride's music.",
     "Select a ride from the list, and right as the show starts, it will start",
     "playing its ride music from the start, assuming the ride is opened and not",
     "broken down."],
    ["Normally when a sequence fails to launch a shell due to the particle limit",
     "having been hit, it will delay the shell a frame, until it can be fired",
     "again. This interruption would break the music synchronisation, so for a",
     "show you can choose to instead skip failed effects entirely. Of course,",
     "it's best to design your show to not hit the limit to begin with."],
    ["To test the music-sync specifically, you can use the 'Test Show' button."],
    ["Once you're ready to start your show(s) select them one by one in the list,",
     "and enable them with the 'Selected Show: Disabled/Enabled' button.",
     "A green Y will appear next to the show indicating it is enabled.",
     "Then all that's left is to press the big 'Start Show Programme' button."],
    ["Doing this will close the editor and instead open the show-playing window,",
     "where you can see the scheduled shows, and of course the stop button, to go",
     "back to the editor."]
];

const configPage: TutorialPage = [
    ["This final tab is the configuration tab. In here you can create",
     "Colour-sequences, which are used by some effects such as the spray burst, and",
     "by the colour overrides of a sequence. The plugin comes preloaded with a",
     "bunch, but you're free to adjust or remove them, and encouraged to create",
     "your own."],
    ["Define the colours from left to right, pick a name, and be sure to set the",
     "number correctly."],
    ["On the right you will find several buttons. You may delete all defined data,",
     "which does exactly what it says."],
    ["You can also export and import data, which allows you to move your creations",
     "to other parks. Of course, the launch sites will not match up between parks",
     "and may land underground, or in the air."],
    ["With 'Ducks fly away from fireworks' ticked, ducks near a firework take off",
     "when they hear it, from further away the louder it is. This setting counts",
     "for every park."],
    ["Lastly there's the tutorial button, which opens the very window you're",
     "currently reading. You can always open it up again for some help!"]
];

/** The pages in the order of the editor's tabs, each with the image of its tab. */
export const tutorialPages: { image: Parameters<typeof tab>[0]["image"]; page: TutorialPage }[] = [
    { image: { frameBase: 5367, frameCount: 8, frameDuration: 4 }, page: aboutPage },
    { image: customImageFor("launchSiteTab"), page: launchSitesPage },
    { image: customImageFor("loadTab"), page: loadsPage },
    { image: customImageFor("shellTab"), page: shellsPage },
    { image: customImageFor("groundEffectTab"), page: groundEffectsPage },
    { image: customImageFor("sequenceTab"), page: sequencePage },
    { image: { frameBase: 5221, frameCount: 8, frameDuration: 4 }, page: overridesPage },
    { image: customImageFor("showTab"), page: showPage },
    { image: { frameBase: 5201, frameCount: 4, frameDuration: 4 }, page: configPage }
];

function pageHeight(page: TutorialPage): number {
    const lines = page.reduce((total, paragraph) => total + paragraph.length, 0);
    return windowChrome + lines * lineHeight + (page.length - 1) * paragraphGap;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let tutorialWindowHandle: any;

export function resizeTutorialWindow(width: number, height: number): void {
    const native = tutorialWindowHandle?.D;
    if (native) {
        native.minHeight = height;
        native.maxHeight = height;
        native.minWidth = width;
        native.maxWidth = width;
        native.width = width;
        native.height = height;
        native.minWidth = width; //Without doing it double, it doesn't work.
        native.maxWidth = width;
        native.minHeight = height;
        native.maxHeight = height;
    }
}

export function openTutorialWindow(): void {
    if (typeof ui === "undefined") return;

    tutorialWindowHandle = openPopupTabWindow("tutorial", {
        title: "Fireworks - Tutorial",
        width: windowWidth,
        height: pageHeight(aboutPage),
        colours: [Colour.DarkBlue, Colour.OliveDark],
        position: "center",
        padding: 8,
        startingTab: 0,
        tabs: tutorialPages.map(({ image, page }) => tab({
            onOpen: () => resizeTutorialWindow(windowWidth, pageHeight(page)),
            image,
            content: [flexible({
                direction: LayoutDirection.Vertical,
                spacing: paragraphGap,
                content: page.map(lines => label({ text: lines.join("\n"), height: lines.length * lineHeight, width: "1w" }))
            })]
        }))
    });
}
