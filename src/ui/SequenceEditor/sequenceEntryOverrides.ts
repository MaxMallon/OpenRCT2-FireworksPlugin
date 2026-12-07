import { checkbox, colourPicker, Colour, compute, dropdown, flexible, label, LayoutDirection, listview, store, textbox } from "openrct2-flexui";
import { getEditSequence, launchSites, launchSitesRevision, colourSequences } from "../../fireworks/persistent";
import { SequenceEntry, SequenceItemType } from "../../fireworks/structures/Sequence";
import { ColourOverrideSlot } from "../../fireworks/structures/ColourStructures";
import { getMainWindowPosition } from "../windowState";
import { focusPopup, makePopupGroupSwitchable, openPopupWindow } from "../popupWindows";
import { colouredButton } from "../ColouredButton";
import { numberInputSpinner } from "../numberInputSpinner";
import { overridesHelpPage, paragraphLabels, tutorialParagraphGap, tutorialWindowWidth } from "../tutorialWindow";
import { createNameSearch } from "../../fireworks/naming";

const SEQUENCE_PICKER_GROUP = "sequence-picker";
makePopupGroupSwitchable(SEQUENCE_PICKER_GROUP);
/** The overrides popup is not part of the picker group, so it stays open while pickers open and close. */
const OVERRIDES_POPUP_KEY = "sequence-entry-overrides";

export interface SequenceEntryOverridesOptions {
    selectedEntryIndex: ReturnType<typeof store<number | undefined>>;
    editedItems: ReturnType<typeof store<SequenceEntry[]>>;
    isPlaying: any;
    textColour: ReturnType<typeof store<string>>;
    syncItems: () => void;
}

function openOverridesHelp(): void {
    const mainPos = getMainWindowPosition();
    openPopupWindow("sequence-entry-overrides-info", {
        title: "Entry Overrides Info", width: tutorialWindowWidth, height: "auto", padding: 8,
        position: mainPos ? { x: mainPos.x + 40, y: mainPos.y + 40 } : "center",
        direction: LayoutDirection.Vertical, spacing: tutorialParagraphGap,
        content: paragraphLabels(overridesHelpPage)
    });
}

export function openSequenceEntryOverridesPopup(options: SequenceEntryOverridesOptions): void {
    if (focusPopup(OVERRIDES_POPUP_KEY)) return;

    const colourMode = store<"manual" | "colour sequence">("manual");
    const colourSequenceName = store("");
    const colourValues = Array.from({ length: 10 }, (_, index) => store(new ColourOverrideSlot(Colour.Invisible, false, false, index + 1)));

    const selectedEntry = (): SequenceEntry | undefined => {
        const index = options.selectedEntryIndex.get();
        return index === undefined ? undefined : getEditSequence()?.items[index];
    };
    const selectedPhysicalEntry = (): SequenceEntry | undefined => {
        const entry = selectedEntry();
        return entry?.itemType === SequenceItemType.Sequence ? undefined : entry;
    };
    let loadedEntry: SequenceEntry | undefined;
    const loadColours = (): void => {
        const entry = selectedEntry();
        loadedEntry = entry;
        colourMode.set(entry?.colourOverrideMode ?? "manual");
        colourSequenceName.set(entry?.colourOverrideSequenceName ?? "");
        colourValues.forEach((value, index) => value.set(ColourOverrideSlot.fromParkData(entry?.colourOverrides[index], index + 1)));
    };
    // The selected entry can change while its index stays the same, e.g. when entries are added or removed above it.
    const reloadIfEntryChanged = (): void => {
        if (selectedEntry() !== loadedEntry) loadColours();
    };
    const unsubscribers = [
        options.selectedEntryIndex.subscribe(reloadIfEntryChanged),
        options.editedItems.subscribe(reloadIfEntryChanged)
    ];
    loadColours();

    const disabled = compute(options.selectedEntryIndex, options.editedItems, options.isPlaying, () => options.isPlaying.get() || !selectedEntry());
    const siteDisabled = compute(options.selectedEntryIndex, options.editedItems, options.isPlaying, () => options.isPlaying.get() || !selectedPhysicalEntry());
    const siteLabel = compute(options.selectedEntryIndex, options.editedItems, () => {
        const entry = selectedPhysicalEntry();
        if (!entry) return "[Select a shell/S.E. entry]";
        return entry.positionOverride ? `Site: ${entry.positionOverride}` : "Site: [Default]";
    });
    const colourLabel = compute(options.selectedEntryIndex, options.editedItems, () => {
        const entry = selectedEntry();
        if (!entry) return "Colours: [Select an entry]";
        const active = entry.colourOverrideMode === "colour sequence"
            ? entry.colourOverrideSequenceName.length > 0
            : entry.colourOverrides.some(value => value.enabled);
        return !active ? "Colours: [Default]" : entry.colourOverrideMode === "colour sequence" ? `Colours: ${entry.colourOverrideSequenceName}` : "Colours: Manual";
    });

    const openSitePicker = (onSelect: (name: string) => void): void => {
        const search = store("");
        const filtered = compute(search, launchSitesRevision, () => {
            const query = search.get().trim();
            if (!query) return launchSites;
            const matches = createNameSearch(query);
            return launchSites.filter(site => matches(site.name));
        });
        let handle: { close(): void } | undefined;
        const mainPos = getMainWindowPosition();
        handle = openPopupWindow("sequence-select-launch-site-override", {
            title: "Select Launch Site Override", width: 260, height: 220, padding: 8,
            position: mainPos ? { x: mainPos.x + 20, y: mainPos.y + 20 } : "center",
            direction: LayoutDirection.Vertical,
            content: [
                label({ text: "Search by name" }),
                textbox({ text: search, onChange: value => search.set(value), width: 220, maxLength: 64 }),
                listview({
                    items: compute(filtered, sites => sites.map(site => [site.name])),
                    columns: [{ header: "Name", width: "1w" }], width: 220, height: 120, canSelect: true,
                    onClick: row => { const site = filtered.get()[row]; if (site) { onSelect(site.name); handle?.close(); } }
                }),
                colouredButton({ text: "Close", width: 70, height: 22, colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White, onClick: () => handle?.close() })
            ]
        }, SEQUENCE_PICKER_GROUP);
    };

    const setSite = (): void => {
        const entry = selectedPhysicalEntry();
        if (entry) openSitePicker(name => { entry.positionOverride = name; options.syncItems(); });
    };
    const clearSite = (): void => {
        const entry = selectedPhysicalEntry();
        if (entry) { entry.positionOverride = ""; options.syncItems(); }
    };
    const setColours = (): void => {
        const entry = selectedEntry();
        if (!entry) return;
        entry.colourOverrideMode = colourMode.get();
        entry.colourOverrideSequenceName = colourSequenceName.get();
        entry.colourOverrides = colourValues.map((value, index) => ColourOverrideSlot.fromParkData(value.get(), index + 1));
        options.syncItems();
    };
    const clearColours = (): void => {
        const entry = selectedEntry();
        if (!entry) return;
        entry.colourOverrideMode = "manual";
        entry.colourOverrideSequenceName = "";
        entry.colourOverrides = [];
        options.syncItems();
        loadColours();
    };
    // The columns have fixed widths, so they stay under their headers when a row has no "Pull From" spinner
    const enabledWidth = 60, overridableWidth = 72, slotRowHeight = 24;
    const manualOnly = compute(colourMode, mode => mode === "manual" ? "visible" : "none");
    // Two lines each; the second header spans its checkbox and the "pull from" spinner next to it
    const slotHeaders = flexible({ direction: LayoutDirection.Horizontal, height: compute(manualOnly, value => value === "visible" ? 28 : 0), content: [
        label({ text: "", width: 39, visibility: manualOnly }),
        label({ text: "Override\nenabled", width: enabledWidth, height: 24, visibility: manualOnly }),
        label({ text: "Double override -\npull from", width: 127, height: 24, visibility: manualOnly })
    ] });
    const createSlotRow = (valueStore: ReturnType<typeof store<ColourOverrideSlot>>, position: number) => {
        const colour = store(valueStore.get().colour);
        const overridable = store(valueStore.get().overridable);
        const enabled = store(valueStore.get().enabled);
        const index = store(valueStore.get().index);
        const visible = manualOnly;
        const update = () => valueStore.set(new ColourOverrideSlot(colour.get(), overridable.get(), enabled.get(), index.get()));
        valueStore.subscribe(value => { colour.set(value.colour); overridable.set(value.overridable); enabled.set(value.enabled); index.set(value.index); });
        return flexible({ direction: LayoutDirection.Horizontal, height: compute(visible, value => value === "visible" ? slotRowHeight : 0), content: [
            label({ text: String(position), width: 14, height: 21, visibility: visible }),
            colourPicker({ colour, width: 21, height: 21, visibility: visible, onChange: value => { colour.set(value); update(); } }),
            checkbox({ text: "", isChecked: enabled, width: enabledWidth, visibility: visible, onChange: value => { enabled.set(value); update(); } }),
            checkbox({ text: "", isChecked: overridable, width: overridableWidth, visibility: visible, onChange: value => { overridable.set(value); update(); } }),
            numberInputSpinner({ valueStore: index, minimum: 1, maximum: 10, step: 1, width: 35, labelWidth: 0, visibility: compute(overridable, visible, (allow, shown) => allow && shown === "visible" ? "visible" : "none"), onChange: update })
        ] });
    };

    const mainPos = getMainWindowPosition();
    openPopupWindow(OVERRIDES_POPUP_KEY, {
        title: "Sequence Entry Overrides", width: 250, height: "auto", padding: 8,
        onClose: () => unsubscribers.forEach(unsubscribe => unsubscribe()),
        position: mainPos ? { x: mainPos.x + 20, y: mainPos.y + 20 } : "center",
        colours: [Colour.LightPurple, Colour.LightPurple], direction: LayoutDirection.Vertical,
        content: [
            label({ text: "Select items in the sequence tab to load\ntheir override settings here.\nYou can keep this window open to the side.", height: 60 }),
            label({ text: compute(siteLabel, options.textColour, (site, colour) => `${colour}${site}`) }),
            flexible({ direction: LayoutDirection.Horizontal, height: 18, content: [
                colouredButton({ text: "Override Site", width: 100, height: 18, colour: Colour.LightPurple, colourDark: Colour.DarkPurple, colourLight: Colour.BrightPurple, disabled: siteDisabled, onClick: setSite }),
                colouredButton({ text: "Clear Site", width: 75, height: 18, colour: Colour.LightPurple, colourDark: Colour.DarkPurple, colourLight: Colour.BrightPurple, disabled: siteDisabled, onClick: clearSite })
            ] }),
            label({ text: compute(colourLabel, options.textColour, (value, colour) => `${colour}${value}`) }),
            flexible({ direction: LayoutDirection.Horizontal, height: 18, content: [
                label({ text: "Mode", width: 35 }),
                dropdown({ items: ["manual", "colour sequence"], selectedIndex: compute(colourMode, value => value === "manual" ? 0 : 1), width: 105, onChange: index => colourMode.set(index === 0 ? "manual" : "colour sequence") })
            ] }),
            dropdown({ items: compute(colourSequences, sequences => ["No sequence", ...sequences.map(sequence => sequence.name)]), selectedIndex: compute(colourSequences, colourSequenceName, (sequences, name) => Math.max(0, sequences.map(sequence => sequence.name).indexOf(name) + 1)), width: 190, height: 14, visibility: compute(colourMode, value => value === "colour sequence" ? "visible" : "none"), onChange: index => colourSequenceName.set(index <= 0 ? "" : colourSequences.get()[index - 1]?.name ?? "") }),
            // No spacing, as hidden rows would still leave their gaps; the rows carry it in their height
            flexible({ direction: LayoutDirection.Vertical, spacing: 0, content: [slotHeaders, ...colourValues.map((value, index) => createSlotRow(value, index + 1))] }),
            flexible({ direction: LayoutDirection.Horizontal, height: 20, content: [
                colouredButton({ text: "Set Colours", width: 100, height: 18, colour: Colour.LightPurple, colourDark: Colour.DarkPurple, colourLight: Colour.BrightPurple, disabled, onClick: setColours }),
                colouredButton({ text: "Clear Colours", width: 100, height: 18, colour: Colour.LightPurple, colourDark: Colour.DarkPurple, colourLight: Colour.BrightPurple, disabled, onClick: clearColours }),
                colouredButton({ text: "?", width: 22, height: 18, colour: Colour.LightPurple, colourDark: Colour.DarkPurple, colourLight: Colour.BrightPurple, onClick: openOverridesHelp })
            ] })
        ]
    });
}
