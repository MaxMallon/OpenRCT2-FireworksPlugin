# RCT Fireworks Plugin: Project Architecture

This document describes the authored source for the RCT Fireworks Plugin. It is intended as a map of the project rather than a line-by-line API reference.

## Scope

Included:

- TypeScript source under [`src/`](src/) and the tests under [`tests/`](tests/)
- Runtime responsibilities, domain structures, UI surfaces, persistence, and build flow
- Relationships inferred from imports and the implementations in the source tree

Excluded:

- `node_modules/` and all third-party packages
- `tmp-ts/` and `tmp-ts-player/`, which are generated or experimental JavaScript output
- The generated development plugin written to the OpenRCT2 plugin directory
- OpenRCT2 engine APIs and `openrct2-flexui` internals, which are treated as external boundaries

## Project At A Glance

The plugin is an OpenRCT2 local plugin, with the separate intransient Fireworks Sounds plugin next to it (see [Sound pack](#sound-pack)). Rollup starts at [`src/plugin.ts`](src/plugin.ts), which registers metadata and delegates startup to [`src/startup.ts`](src/startup.ts). Startup registers runtime callbacks, restores park state, subscribes to OpenRCT2 events, and exposes the editor through the OpenRCT2 UI menu.

The authored code has five main layers:

| Layer | Location | Responsibility |
| --- | --- | --- |
| Bootstrap | [`src/plugin.ts`](src/plugin.ts), [`src/startup.ts`](src/startup.ts), [`src/pluginInfo.ts`](src/pluginInfo.ts) | Plugin registration, initialization, save hooks, menu integration, tutorial entry point |
| Domain and runtime | [`src/fireworks/`](src/fireworks/) | Firework definitions, effects, scheduling, particle spawning, validation, show playback |
| Persistence and integration | [`persistent.ts`](src/fireworks/persistent.ts), [`parkStorage.ts`](src/fireworks/parkStorage.ts), [`cloneHelpers.ts`](src/fireworks/cloneHelpers.ts), [`helpers.ts`](src/fireworks/helpers.ts) | In-memory registries, park save data, decoding, safe cloning, launch-site resolution, palette and game integration |
| UI | [`src/ui/`](src/ui/) | Editor tabs, effect editors, sequence entry editor, player status window, tutorials, diagnostics, import/export |
| Assets | [`src/img/`](src/img/), [`src/audio/`](src/audio/) | PNG sprites and WAV sounds, embedded into the bundle at build time |

## Module Map

```mermaid
flowchart TD
    plugin[plugin.ts\nOpenRCT2 registerPlugin] --> startup[startup.ts\nstartup, save hooks, subscriptions]
    startup --> editor[fireworksEditorWindow.ts\nmain editor]
    startup --> persistent[persistent.ts\nregistries and park state]
    startup --> effectsPlayer[fireworksEffectsPlayer.ts\nparticle playback]
    startup --> showPlayer[showPlayer.ts\nshow scheduler]
    startup --> helpers[helpers.ts\npalette, messages, orientation maths]
    editor --> playerWindow[fireworksShowPlayingWindow.ts\nplaying programme]

    subgraph Domain[Fireworks domain]
        structures[structures/\nFirework, Load, Sequence, Show, Effect]
        effects[structures/effects/\nburst, emitter and sequence-producing effects]
        structures --> effects
        usage[usageChecker.ts\nvalidation context, finding and removing usages] --> structures
    end

    persistent --> structures
    persistent --> storage[parkStorage.ts\nserialization and effect decoder]
    cloneHelpers[cloneHelpers.ts\nindependent editable/runtime copies] --> structures
    effectsPlayer --> structures
    effectsPlayer --> cloneHelpers
    effectsPlayer --> spawner[particleSpawner.ts\nentity creation and counters]
    effectsPlayer --> helpers
    showPlayer --> persistent
    showPlayer --> effectsPlayer

    editor --> tabs[ui/tabs/\neditor tabs]
    tabs --> effectWindows[ui/EffectDefineWindows/\neffect-specific editors]
    tabs --> seqEditor[ui/SequenceEditor/\nsequence entry editing]
    tabs --> persistent
    tabs --> usage
    tabs --> cloneHelpers
    tabs --> effectsPlayer
    effectWindows --> structures
    playerWindow --> showPlayer

    assets[img/images.ts and audio/sounds.ts\nsprites and sounds] --> editor
    assets --> effects
    external[(OpenRCT2 API + openrct2-flexui)] -.-> startup
    external -.-> effectsPlayer
    external -.-> editor
```

## Bootstrap And Lifecycle

1. [`src/plugin.ts`](src/plugin.ts) registers the plugin with OpenRCT2 and identifies [`startup`](src/startup.ts) as its main function.
2. [`src/startup.ts`](src/startup.ts) initializes the player and show-player callback bridges.
3. Startup subscribes to `map.resize` and loads the park state. If a show programme is running or fireworks are still going, it asks for the sounds right away (`fireworkAudio.requestSounds()`); otherwise they wait for the editor.
4. Startup subscribes to `map.save`, registers the `Fireworks` menu item, and removes a stale show-news message.
5. On a first run, the editor and tutorial open automatically. Otherwise, the editor opens from the menu.
6. The editor routes to either the editor window or the playing-programme window depending on whether a show programme is active. Its first opening loads the custom sprites (`loadCustomSprites()`) and the sounds, so a park that never opens a plugin window loads neither.
7. Runtime loops are driven by OpenRCT2 `interval.tick` and `interval.day` subscriptions. They are disposed when playback or scheduling is stopped.

```mermaid
sequenceDiagram
    participant OR as OpenRCT2
    participant P as plugin.ts
    participant S as startup.ts
    participant PS as persistent.ts
    participant UI as fireworksEditorWindow.ts
    participant SP as showPlayer.ts
    participant FP as fireworksEffectsPlayer.ts

    OR->>P: load local plugin
    P->>S: startup()
    S->>FP: initPlayerCallbacks()
    S->>SP: initShowPlayerCallbacks()
    S->>PS: loadParkState()
    S->>OR: subscribe map.resize/map.save
    S->>OR: register Fireworks menu item
    OR->>S: menu click
    S->>UI: showFireworksWindow()
    UI->>SP: isShowProgrammeRunning()
    alt show programme running
        UI-->>OR: open playing window
    else no active programme
        UI-->>OR: open editor window
    end
```

### Saving

The `map.save` handler in [`src/startup.ts`](src/startup.ts) makes sure a park is stored in its own state rather than in the state the editor put it in:

- The park's own palette is put back for the duration of the save when the editing palette is showing.
- The player's own setting of the special-colour-schemes cheat is put back while the plugin holds the cheat switched on.
- `saveParkState()` writes the plugin state into park storage.
- When a show programme is running, a news message pointing to the plugin download is posted so the park explains itself without the plugin.

A single after-save step, scheduled with `context.setTimeout`, removes the news message again and restores the editing palette and cheat. Several saves before that step runs share one run.

## Domain Model

The project uses named definitions stored in registries. Persistable domain objects inherit from [`PersistentDataObject`](src/fireworks/structures/PersistentDataObject.ts), which supplies a `className` discriminator and the common `toParkData()` shape. Concrete objects still provide matching `fromParkData()` factories where decoding needs custom construction. References between definitions are usually names, while runtime-only objects can carry direct object references for playback and testing.

```mermaid
classDiagram
    class PersistentDataObject {
        <<abstract>>
        +className: string
        +toParkData(): any
    }

    class Firework {
        +name: string
        +Light(): boolean
        +GetSpriteString(): string
    }

    class Shell {
        +load: ShellLoad
        +ascendEffects: ShellLoad[]
        +position: string | CoordsXYZ
        +positionOffset?: CoordsXYZ
        +headType: ShotHeadType
        +azimuth, tilt: number
        +loadAzimuth, loadTilt: number
        +loadRandomAngle: boolean
        +factorySource: ShellFactorySource
        +CalculateVelocityVector()
    }

    class GroundEffect {
        +effects: Effect[]
        +position: string
        +positionCoords?: CoordsXYZ
        +positionOffset?: CoordsXYZ
        +isValid()
    }

    class LaunchSite {
        +name: string
        +position: CoordsXYZ
        +entityId?: number
    }

    class ShellLoad {
        +loadName: string
        +timeTillExplode: number
        +particle?: CrashedVehicleParticle
        +runtimeLoad?: Load
        +siteOrientation?: EntityOrientation
    }

    class Load {
        +name: string
        +effects: Effect[]
        +getDuration(): number
        +isValid()
    }

    class Effect {
        +type: EffectType
        +colours: LoadColours
        +Make(): Effect
        +getDuration(): number
        +isValid()
        +applyColourOverride()
        +cloneNestedState()
        +getDirtyCheckData()
    }

    class BurstEffect {
        +size: number
        +physicalSize: number
        +extraLongevity: number
        +azimuth, tilt: number
    }

    class EmitterEffect {
        +duration: number
        +timeLeft: number
        +position: string | CoordsXYZ
        +baseVelocity?: CoordsXYZ
    }

    class SequenceProducingEffect {
        +launchSite?: string
        +produceSequence(): Sequence
        +buildRuntimeItem(): Firework
    }

    class Sequence {
        +name: string
        +items: SequenceEntry[]
        +recalculateCumulativeTimes()
        +getEndCumulativeTime()
        +containsSequenceWithName()
    }

    class SequenceEntry {
        +itemName: string
        +itemType: SequenceItemType
        +timeTillLight: number
        +cumulativeTimeTillLight: number
        +nextItemAfterEnd: boolean
        +positionOverride: string
        +colourOverrides: ColourOverrideSlot[]
        +runtimeItem?: SequenceEntryItem
        +runtimeRebuild?: any
    }

    class Show {
        +name: string
        +sequence: string
        +trigger?: ShowTrigger
        +music, musicRideID
        +launchTerrain
        +enabled: boolean
        +isValid()
    }

    class LoadColours {
        +colourList: ColourOverridable[]
        +namedColours: map of ColourOverridable
        +sequenceName: string
        +pattern: string
        +getColour()
        +getColourList()
    }

    class ShellColours {
        +headColour: ColourOverridable
        +trail1Colour: ColourOverridable
        +trail2Colour: ColourOverridable
    }

    class ColourSequence {
        +name: string
        +colours: Colour[]
    }

    Firework <|-- Shell
    Firework <|-- GroundEffect
    PersistentDataObject <|-- Firework
    PersistentDataObject <|-- LaunchSite
    PersistentDataObject <|-- Load
    PersistentDataObject <|-- ShellLoad
    PersistentDataObject <|-- Effect
    PersistentDataObject <|-- Sequence
    PersistentDataObject <|-- SequenceEntry
    PersistentDataObject <|-- Show
    PersistentDataObject <|-- LoadColours
    PersistentDataObject <|-- ShellColours
    PersistentDataObject <|-- ColourSequence
    Shell *-- ShellLoad : main and ascend loads
    ShellLoad --> Load : named or runtime load
    GroundEffect *-- Effect
    Load *-- Effect
    Effect <|-- BurstEffect
    Effect <|-- EmitterEffect
    Effect <|-- SequenceProducingEffect
    Effect --> LoadColours
    Shell --> ShellColours
    Sequence *-- SequenceEntry
    SequenceEntry --> Firework : shell or ground effect name
    SequenceEntry --> Sequence : nested sequence name
    SequenceProducingEffect ..> Sequence : generates at run time
    Show --> Sequence : sequence name
    Shell --> LaunchSite : position name
    GroundEffect --> LaunchSite : position name
    ColourSequence ..> LoadColours : named palette
```

Ground effects are called "support effects" in the user interface and in messages.

### Effect Families

All concrete effects extend [`Effect`](src/fireworks/structures/Effect.ts). Effects are split by runtime behavior:

- **Burst effects** create a finite explosion from a position and velocity. They include `CometEffect`, `FlyingFishEffect`, `MicroBurstEffect`, `PalmEffect` and its subclass `SprayBurstEffect`, `PictEffect`, `PrecisionBurstEffect`, `RingEffect`, `ShellOfShellsEffect`, `SphereEffect` and its subclass `DiaboloEffect`, `SprayEffectFromAir`, `SprayEffectFromGround`, and `StarEffect`.
- **Emitter effects** remain active across ticks and are tracked by the player until their `timeLeft` reaches zero. They include `CrackleEffect`, `FountainEffect`, `RocketEffect`, `RomanCandleEffect`, `ScreamerEffect`, `SingularFishEffect`, `TourbillionRisingWispEffect`, and `TrailEffect`. A `RocketEffect` carries another effect as its payload. `ScreamerEffect` is a `RocketEffect` without a payload, with more thrust, one Height setting and its own sound.
- **Sequence-producing effects** generate a `Sequence` of shots when made and hand it to the player, so their shots are spread over time and positions. [`BatteryEffect`](src/fireworks/structures/effects/sequenceEffects/batteryEffect.ts) fires a grid of shots. [`FanEffect`](src/fireworks/structures/effects/sequenceEffects/fanEffect.ts) is the shared base of `CometFanEffect` and `SprayFanEffect`: it owns the fan geometry, launch mode (one site, offsets, or several named sites), fire order, delay, and top profile, and the subclasses only decide what one shot is. Each generated entry stores a `runtimeRebuild` recipe so a partly played sequence can be rebuilt after a park load.
- [`UnknownEffect`](src/fireworks/structures/effects/unknownEffect.ts) preserves the stored data of an effect that cannot be decoded as a known concrete type.

The effect-to-editor dispatch table is centralized in [`src/ui/EffectDefineWindows/registry.ts`](src/ui/EffectDefineWindows/registry.ts). The persistence decoder in [`src/fireworks/parkStorage.ts`](src/fireworks/parkStorage.ts) is the corresponding deserialization table. The decoder accepts both the current `ShellOfShellsEffect` class name and the legacy `BigBouqetEffect` name, and the fan effects read the legacy `numberComets` and `numberSprays` fields.

### Colours And Overrides

[`ColourStructures.ts`](src/fireworks/structures/ColourStructures.ts) holds the colour model:

- `ColourOverridable` is a colour that can be marked as overridable and pull from a numbered palette slot.
- `LoadColours` gives an effect its pattern, its named colours, and an optional colour list taken from a named `ColourSequence`. Effects re-read their colour sequence when they fire, so edits to a sequence apply to existing definitions.
- `ColourOverrideSlot` is one slot of the palette a `SequenceEntry` hands to the item it fires. A sequence entry can override colours manually or from a colour sequence, and can also override the launch site through `positionOverride`. Nested sequences pass their palette down to their children.

Overrides are applied to clones at fire time through `Effect.applyColourOverride()` and `applyNestedLoadOverrides()`, never to the stored definitions.

### Launch Sites And Orientation

A [`LaunchSite`](src/fireworks/structures/LaunchSite.ts) is either a fixed position or, when `entityId` is set, an offset from an entity such as a guest or a ride vehicle. `resolveLaunchSitePosition()` in [`persistent.ts`](src/fireworks/persistent.ts) resolves a site name to its current position.

Shots fired from an entity-attached site follow that entity's orientation. `getEntityOrientation()` in [`helpers.ts`](src/fireworks/helpers.ts) returns an `EntityOrientation` (azimuth, tilt, roll): a peep's heading comes from its `direction`, and a vehicle goes through `GetAzimuthFromVehicle`, `GetTiltFromVehicle`, and `GetRollFromVehicle`. Those three functions are the single adapter for vehicle orientation; they return a neutral orientation until the scripting API exposes it. `RotatePolarAngles()` and `RotateVectorByPolarAngles()` apply roll about Y, tilt about X, then azimuth about Z.

In the player, `getLaunchSiteOrientation()` resolves the orientation of a named site and passes it along explicitly: shell trajectories and position offsets are rotated at launch, the orientation travels with the `ShellLoad` until it bursts, and emitters that stay on a site (fountains, roman candles) are re-aimed when the entity's orientation changes.

## Playback Runtime

[`src/fireworks/fireworksEffectsPlayer.ts`](src/fireworks/fireworksEffectsPlayer.ts) owns the active playback pools:

- `activePlayers`: scheduled sequence players and their pending `SequenceEntry` queues
- `FireworksToExplode`: launched shells waiting for a load to detonate
- `FireworksToEmit`: active continuous emitter effects

Each tick, `FireWorksLoop()` bursts due shell loads, runs the emitters, advances the sequence players, and increments the effect clock. A nested sequence entry spawns a child player; each player carries the path of sequences it is nested in so a sequence that contains itself is not started again.

```mermaid
sequenceDiagram
    participant T as interval.tick
    participant FP as FireWorksLoop
    participant Q as FireworksPlayer queues
    participant PS as particleSpawner
    participant E as Effect instances
    participant R as persistent registries

    T->>FP: FireWorksLoop()
    FP->>FP: MakeLaunchedFireworks()
    FP->>E: burstLoad() / fireEffects() / effect.Make()
    FP->>FP: MakeContinousFireworks()
    FP->>E: emitter.Make(position, velocity)
    FP->>Q: playerTick()
    Q->>R: resolve shell/ground-effect/sequence names
    Q->>PS: SpawnLight or SpawnLightCluster
    PS-->>Q: particle or failure
    Q->>FP: schedule ShellLoad timers
    FP->>PS: increment launched/delayed/skipped counters
```

Failure handling is part of the design, because one bad item must not stall a show:

- A shot reports a `ShotResult`. Only `TooManyParticles` is retried on the next tick (when `persistent.interruptWhenTooManyParticles` is set), pushing the player's remaining shots forward by its `tickOffset`. A shot that can never succeed, such as a missing shell, ground effect, or launch site, is skipped and counted.
- A shell whose head particle is no longer in the game is dropped instead of bursting.
- An emitter is removed when the particle it rides on is gone or when its launch site no longer resolves.

Important runtime boundaries:

- [`src/fireworks/particleSpawner.ts`](src/fireworks/particleSpawner.ts) is the only layer concerned with creating and counting OpenRCT2 particle entities.
- [`src/fireworks/cloneHelpers.ts`](src/fireworks/cloneHelpers.ts) creates independent copies of loads, shells, sequences, shows, effects, colours, and ground effects for editing and runtime playback. Effects with nested state deep-clone it through `cloneNestedState()`. This keeps active instances and colour overrides from mutating named blueprints.
- [`src/fireworks/structures/Firework.ts`](src/fireworks/structures/Firework.ts) and [`Effect.ts`](src/fireworks/structures/Effect.ts) expose launcher callbacks. The runtime registers shell, ground-effect, and sequence launch functions, and the emitter runtime that takes emitters and trails (`setEmitterRuntime()`), so domain classes can request playback without importing the player implementation.
- The definitions look up the definitions they refer to by name, such as the load a shell bursts into or a colour sequence, through [`lookups.ts`](src/fireworks/structures/lookups.ts), which `persistent.ts` fills when it is loaded, and take the validation types from [`Validation.ts`](src/fireworks/structures/Validation.ts). So no definition imports `persistent.ts`, the usage checker or the player, and there are no import cycles: the store and the player import the definitions, never the other way round. Using a lookup or the emitter runtime before it is registered is an error.
- [`src/fireworks/helpers.ts`](src/fireworks/helpers.ts) manages the editing palette, posts park news messages, and holds the orientation and angle maths.
- [`src/fireworks/testPaletteMode.ts`](src/fireworks/testPaletteMode.ts) temporarily restores the real palette during editor tests, then returns to the editing palette after a duration or an idle period.

### Firework Sounds

[`src/audio/fireworkAudio.ts`](src/audio/fireworkAudio.ts) plays a sound when a shell leaves the ground and when a shell's load bursts. The player calls `fireworkAudio.playShellLaunch(timeTillStall, loadSize, position)` for every shell that is not burst out by another effect, at its launch site, and `fireworkAudio.playShellBurst(loadSize, position)` where a load bursts, including ascend loads, unless the load is empty, like a comet's, or holds only crackles (`Load.hasBurst()`). The comets of comet mines, comet fans and batteries (`Shell.isComet`) and spray mines call `fireworkAudio.playSmallLaunch(timeTillStall, position)` instead, which keeps to the Small and Medium launch sounds and plays one sound for launches from the same spot in the same tick. A crackle calls `fireworkAudio.playCrackle(size, position)` on the tick its first particles appear, with its own Size; crackles starting in the same tick, such as those at the ends of a palm's comets, share one sound. The micro bursts of a fountain's crackles (`MicroBurstEffect.crackleSound`) play the crackle sound as well as their pop. A roman candle calls `fireworkAudio.playTinyLaunch(position)` for every star it fires. A fountain calls `fireworkAudio.playFountain(maxHeight, position)` every half second while it sprays, a sound meant to loop that is played louder the higher the fountain sprays at that moment. A rocket calls `fireworkAudio.playRocketLaunch(position)` as it starts to move, once its thrust has overcome gravity, and a screamer `fireworkAudio.playScreamer(position)` the same way; rocket sounds have no tiers. When its payload bursts, it plays `playShellBurst()` as a shell whose load holds just the payload. The load size comes from `Load.getSize()`: its biggest bursting effect's `getSize()`, which burst effects take from their Size setting, plus 4% of the size of each other bursting effect, as a load of several effects does not look much bigger. A flying fish counts 0.75 of its Size, as its fish fly at half to all of its speed. A Shell of Shells counts 0.6 of its Size (3 to 10), which is how far its sub shells spread, and its sub shells pop with sounds of their own. A Precision Burst is sized between how fast and how much it shoots out, as a sphere is: a sphere's particles fly at its Size in tiles per second, the unit of an item's Speed, and its presets have about the square of 5.7 times their Size in particles. So its size is the geometric mean of the average speed and the square root of the number of particles divided by 5.7, at most 6; a spray counts its particles, a comet 1 or 5 with a big head, a load 1. A micro burst counts as 0.67, and micro bursts count together as one effect, each after the first adding half its size, so one pops like the smallest burst and five sound like S to M. Crackles have a sound of their own and only count in a load of nothing else. The M preset (2.5) when no effect has a size.

- **Tier.** A burst's tier (Tiny, Small, Medium, Large, Huge, Biggest) follows the load size, and a crackle's its own size, both with the S, M, L and XL presets in Small to Huge. A launch is placed halfway between its load size and its time till stall, with the shell presets 55, 75, 95 and 115 in Small to Huge, and takes the tier it lands in. Biggest starts at load size 6, the biggest Size an effect can have, past the XL preset, and at time till stall 125.
- **Band.** The main view's zoom picks Near (zoom 0 or closer), Mid (1) or Far (2 and further).
- **Sound.** Sounds are found by name among the loaded sounds: `<launch|burst|crackle><Tier><number>`, such as `launchSmall1`, `burstHuge2` or `crackleMedium1`, and `rocketLaunch<number>` for rockets, `screamer<number>` for screamers and `fountain<number>` for fountains, which have no tiers. The file itself is the Near variant; the build makes the Mid and Far variants from it with a lowpass filter (cutoffs 4000 Hz and 1500 Hz, two passes each), so a far away firework sounds muffled without needing files of its own. The sounds are held and loaded by the separate Fireworks Sounds plugin, see [Sound pack](#sound-pack). `fireworkAudio.requestSounds()` asks it for them once: at startup when a show programme is running or fireworks are still going, otherwise when the editor first opens; until they arrive nothing is played, and playing a firework sound before they are asked for is an error. One of the matching sounds is picked at random and played at the position. Without a sound for that tier, the nearest tier is used, the smaller one first, so a partial set still plays. Without any, or without a main view (a headless server), nothing is played.
- **Loudness.** The game's volume only boosts sounds it made quieter by distance, up to 4 times normal, so a sound is also played several times at once: once for the smallest fireworks, up to 10 times from the top of Huge on, all at volume 4. Crackles and rocket launches are played once at volume 4, screamers twice, so they do not drown the bursts, and fountains once at a volume by their height. The **Firework volume** setting in the configuration tab (0 to 100, kept in shared storage for every park) scales all of it in decibels, 40 dB from 100 down to 1 (a tenth at 50) and silent at 0: a sound is played that share of its copies, rounded and at least once, with the rest of the share as volume. As the game caps a sound near the view at volume 1, a sound down to its last copy is played below 1, without the boost for far sounds, so it gets quieter near the view too.
- **Ducks.** With the setting **Ducks fly away from fireworks** on, in the configuration tab and kept in shared storage for every park ([`globalSettings.ts`](src/fireworks/globalSettings.ts)), every firework sound makes the ducks within its range across the map fly away from it. Bursts carry from 8 tiles at the bottom of Tiny to 100 from the top of Huge on, and launches, comets, sprays and crackles from 4 to 30, growing by the same factor per tier; rockets carry 4 tiles, screamers 10, and fountains 3 to 8 by their height. Ducks whose position is frozen, or that fly away already, are left alone. One in 40 startled ducks quacks, with the game's own quack at 1.5 times the normal rate, give or take 0.1. A duck flies in one of four directions, so it is turned to the one most away from the firework. The ducks are looked up once per tick for all the sounds of that tick. The `Duck` type, not in `@openrct2/types` yet, is declared in [`ducks.d.ts`](src/fireworks/ducks.d.ts).
- **Rate.** The sound is played faster or slower to fit the firework within its tier: from 1.08 at the tier's small end to 0.92 at its big end, plus up to 4% either way at random, so fireworks of the same size do not all sound alike. A launch takes its place halfway between its height and its load's size, like its tier.
- <a id="sound-pack"></a>**Sound pack.** `Fireworks_Sounds.js`, built from [`src/soundPack.ts`](src/soundPack.ts), is an intransient plugin: it starts with the game and is not stopped when another park is opened, so the sounds it loads stay loaded for as long as the game runs. It holds the base64 of every sound and does nothing on its own. The Fireworks plugin registers the custom game action `ReceiveFireworkAudioID` when it starts and calls the pack's `SendFireworkAudioID` to ask for the sounds. The first time, [`SoundPackLoader`](src/audio/soundPackLoader.ts) pauses the game and opens a small window saying the sounds are loading; once the game has drawn it, it loads every sound followed by its Mid and Far variants in one go, drawing nothing in between, and calls `ReceiveFireworkAudioID` with the first handle and the number of handles. The handles follow one another, so the Fireworks plugin finds variant `v` of sound `i` in `SoundMoniker` at `first + 3i + v`; both plugins must be built from the same source, and a different number of handles is an error. Asked again, for another park, it sends the same handles without loading. Without the pack the action fails and the Fireworks plugin logs that the fireworks are silent.
- **Filtering.** The variants are made at build time, so the game only loads them: the `assetMonikers` plugin in [`rollup.config.js`](rollup.config.js) bundles every sound as the base64 of the file and of the two variants [`tools/soundVariants.mjs`](tools/soundVariants.mjs) makes from it. It runs a second-order (biquad) lowpass over each channel, and raises the Far variant back to the loudness of the Mid one, as far as it goes without clipping: further away sounds more muffled, while the game itself already makes it quieter. Having lost their high frequencies, the variants are stored at a lower rate, the file's rate divided by a whole number to at least 14700 Hz for Mid and 8820 Hz for Far (a 44100 Hz file by 3 and 5), after a second lowpass under half that rate so nothing folds back as noise. The game converts a sound to its own rate as it loads it (`ToMemory` in OpenRCT2's `AudioContext.cpp`, for sounds under 2 MiB), so they play as any other. This keeps `Fireworks_Sounds.js` about half the size it would be at the full rate.

### Editing Palette

While the editor is open, the plugin can swap the park's water object for a neutral editing palette so colours are judged consistently. [`helpers.ts`](src/fireworks/helpers.ts) remembers the park's own water object in memory. The park's own palette and the special colour schemes cheat are put back for the duration of every save and switched again right after it, so a saved park never holds the editing palette.

## Show Scheduling

[`src/fireworks/showPlayer.ts`](src/fireworks/showPlayer.ts) schedules enabled [`Show`](src/fireworks/structures/Show.ts) definitions. A `ShowTrigger` is one of four kinds:

- **Real-time interval**, driven by a shared `interval.tick` subscription at 40 ticks per second
- **In-game recurring** (daily, monthly, yearly) and **annual dates**, driven by a shared `interval.day` subscription in the OpenRCT2 calendar
- **External plugin**, which is not scheduled but fired on demand

A triggered show posts optional announcement messages, optionally restarts the music of a chosen ride, then calls `StartShowSequence()`, which adds a sequence player to the fireworks runtime. Multiple shows may therefore run concurrently.

For other plugins, `showPlayer.ts` registers two game actions: `fireworks-start-show` starts an enabled show that uses the External Plugin trigger, and `fireworks-list-show-names` reports the names of those shows to a callback action.

```mermaid
flowchart LR
    show[Show definition] --> trigger{ShowTrigger}
    trigger --> real[Real-time interval]
    trigger --> recurring[In-game recurring]
    trigger --> dates[Annual date list]
    trigger --> ext[External plugin]
    real --> tickLoop[shared interval.tick loop]
    recurring --> dayLoop[shared interval.day loop]
    dates --> dayLoop
    ext --> action[fireworks-start-show game action]
    tickLoop --> announce[optional announcement and music]
    dayLoop --> announce
    action --> announce
    announce --> start[StartShowSequence]
    start --> add[AddFireworksPlayer]
    add --> runtime[FireworksEffectsPlayer]
```

## Persistence And Serialization

[`src/fireworks/persistent.ts`](src/fireworks/persistent.ts) is the central state module. It owns:

- Named registries for launch sites, loads, shells, ground effects, sequences, and shows, plus the colour sequences
- Reactive lists consumed by editor tabs
- The definitions currently open in the editors
- Global playback flags and effect/show tick counters
- Callback registration used to avoid circular imports between persistence and runtime/UI modules
- `resolveSequence()` and `resolveLaunchSitePosition()`

[`src/fireworks/parkStorage.ts`](src/fireworks/parkStorage.ts) defines the serialized park shape and converts plain save data back into domain objects. The stored top-level shape contains version information, all named definitions, colour sequences, playback state, and optional editor state.

```mermaid
flowchart TD
    park[OpenRCT2 park storage] --> load[loadParkState]
    load --> version[version check and newer-version warning]
    load --> decode[parkStorage decoders]
    decode --> registries[persistent registries]
    decode --> playback[PlaybackState]
    decode --> editor[SerializedEditorStates]
    registries --> ui[editor stores]
    playback --> restoreP[restorePlayersFromSnapshot]
    playback --> restoreS[restoreShowPlayerFromSnapshot]

    ui --> snapshot[editor callback snapshots]
    restoreP --> save[saveParkState]
    restoreS --> save
    snapshot --> save
    registries --> save
    save --> park
```

Design points:

- **Explicit serialization.** Runtime-only values such as particle objects and `runtimeItem` are not written as definitions. Active playback stores particle IDs and re-links the entities when a park is loaded.
- **Mid-show saves.** The playback state holds each player's queue, `tickOffset`, and nesting path, the in-flight shell loads (including an inline `runtimeLoad` and the launch orientation), the active emitters, and the show scheduler state.
- **Editor drafts.** Each editor stores its draft as the relevant domain object under fields such as `launchSite`, `load`, `shell`, `sequence`, or `show`, plus only the editor-only controls that cannot be represented by that object.
- **Unused parks stay clean.** `saveParkState()` only writes plugin data once the park has saved data or the user has defined something; otherwise it stores an empty string.
- **Loading.** An effect of a type this version does not know becomes an `UnknownEffect`, which keeps its stored data and writes it back. Anything else that cannot be decoded fails the load as a whole: startup still completes with an empty state, the user is told once, and the stored data is not overwritten until the user defines something new.
- **Dirty checks.** Editors compare `Effect.getDirtyCheckData()`, which is the park data without runtime fields, to decide whether there are unsaved changes.

The import/export UI in [`src/ui/importExportWindow.ts`](src/ui/importExportWindow.ts) reuses the park serializer and decoder and keeps exports in shared storage so they can be moved between parks. It detects name conflicts, lets the user add imported definitions or overwrite the current data set after a confirmation, and warns when an export comes from a newer plugin version.

## UI Structure

The main editor is created by [`src/ui/fireworksEditorWindow.ts`](src/ui/fireworksEditorWindow.ts). It is a tab window with these authored tabs:

| Tab | Source | Main responsibility |
| --- | --- | --- |
| Launch Sites | [`launchSitesTab.ts`](src/ui/tabs/launchSitesTab.ts) | Define fixed or entity-relative launch positions |
| Loads | [`loadsTab.ts`](src/ui/tabs/loadsTab.ts) | Compose effect collections and test them |
| Shells | [`shellTab.ts`](src/ui/tabs/shellTab.ts) | Configure shell trajectory, colours, trails, loads, and launch site |
| Support Effects | [`groundEffectsTab.ts`](src/ui/tabs/groundEffectsTab.ts) | Configure effects fired from a ground position |
| Sequences | [`sequenceTab.ts`](src/ui/tabs/sequenceTab.ts) | Arrange shells, support effects, and nested sequences over time |
| Shows | [`showTab.ts`](src/ui/tabs/showTab.ts) | Bind sequences to triggers, announcements, music, and enabled state |
| Configuration | [`configTab.ts`](src/ui/tabs/configTab.ts) | Configure colour sequences and plugin behavior |
| About | [`aboutTab.ts`](src/ui/tabs/aboutTab.ts) | Display plugin metadata and credits |

Conventions shared by the tabs:

- Each tab keeps its editor state in module-level stores and exposes `get…EditorState`, `restore…EditorState`, and `reset…Editor` functions that the editor window registers with `persistent.ts` for park saves.
- A tab tracks the selected definition by name, not by list index, so a list changed from elsewhere cannot redirect an action to another item.
- A new item saved without a name gets the first free generated name.
- Default names and lookups by name come from [`src/fireworks/naming.ts`](src/fireworks/naming.ts), and the checks that keep a sequence from containing itself are methods of `Sequence`.
- A launch site or ride dropdown whose stored name or id no longer matches anything shows it as its own row, from [`src/ui/dropdownRows.ts`](src/ui/dropdownRows.ts).

Sequence entry editing lives under [`src/ui/SequenceEditor/`](src/ui/SequenceEditor/): the entry draft model, add/delete operations with optional lock-on-time behavior, compact and expanded row rendering, and the popup for an entry's launch-site and colour overrides.

Effect-specific popup windows live under [`src/ui/EffectDefineWindows/`](src/ui/EffectDefineWindows/). They share [`effectWindowTemplate.ts`](src/ui/EffectDefineWindows/effectWindowTemplate.ts), which provides the window frame, number, colour, pattern, and colour-sequence rows, size presets, and a save handler that can keep the window open when validation fails. [`fanEffectWindowParts.ts`](src/ui/EffectDefineWindows/fanEffectWindowParts.ts) provides the model and rows shared by the two fan windows. [`registry.ts`](src/ui/EffectDefineWindows/registry.ts) maps `EffectType` values to concrete effect editors.

Supporting UI modules include:

- [`fireworksShowPlayingWindow.ts`](src/ui/fireworksShowPlayingWindow.ts): compact status view for running programmes, with stop-and-return behavior
- [`tutorialWindow.ts`](src/ui/tutorialWindow.ts): first-run tutorial corresponding to the editor tabs
- [`debuggerWindow.ts`](src/ui/debuggerWindow.ts): particle/playback diagnostics and palette controls
- [`importExportWindow.ts`](src/ui/importExportWindow.ts): definition import/export
- [`usageWarningWindow.ts`](src/ui/usageWarningWindow.ts): the prompt shown when deleting a definition that is still in use
- [`discardChangesWindow.ts`](src/ui/discardChangesWindow.ts): confirms abandoning editor changes
- [`newerPluginVersionWarningWindow.ts`](src/ui/newerPluginVersionWarningWindow.ts): warns when park data was saved by a newer plugin version
- [`numberInputSpinner.ts`](src/ui/numberInputSpinner.ts): shared numeric spinner with a typed-input prompt
- [`sortToggleButton.ts`](src/ui/sortToggleButton.ts): shared newest-first/oldest-first toggle for lists
- [`popupWindows.ts`](src/ui/popupWindows.ts), [`windowState.ts`](src/ui/windowState.ts), and [`ColouredButton.ts`](src/ui/ColouredButton.ts): keyed popup windows with switchable groups, main-window state, and a coloured button control

## Validation And Reference Integrity

Definitions refer to each other by name. Names are trimmed once, when an editor saves them and when stored data is read (`readName()` in [`naming.ts`](src/fireworks/naming.ts)); everywhere else they are compared and looked up as they are. Each domain class has an `isValid()` that reports `ValidationIssue`s against a `ValidationContext`, and [`src/fireworks/usageChecker.ts`](src/fireworks/usageChecker.ts) builds that context from the persistent registries. Validation runs before tests and before a show programme starts, and covers the effects inside loads and support effects. The main reference chain is:

```mermaid
flowchart LR
    LaunchSite --> Shell
    LaunchSite --> GroundEffect
    LaunchSite --> FanEffect[Fan effect site names]
    LaunchSite --> Show
    Load --> Effect
    Effect --> Load2[Load\nShell of Shells, Precision Burst]
    Shell --> ShellLoad
    ShellLoad --> Load
    GroundEffect --> Effect
    Sequence --> Shell
    Sequence --> GroundEffect
    Sequence --> Sequence
    Show --> Sequence
    Effect --> ColourSequence
```

Deleting a definition that is still in use opens the usage warning with three choices:

- **Leave references** deletes the definition and keeps its name wherever it was referenced. Defining a new item with the same name later restores every reference. Editors show such a name as missing.
- **Delete cascading** calls `removeUsages()`. Each definition that uses the deleted one clears the reference itself. Shells and support effects that are lost without it are deleted as well; an effect coloured by a deleted colour sequence is dropped from its load or support effect. Entries removed from a sequence leave a gap: the remaining entries keep their absolute times. The editors are notified through `onUnsavedEditorStateChanged()` so open drafts reflect the result.
- **Cancel** changes nothing.

Each definition answers for itself whether it uses another one. A `Reference` ([`Reference.ts`](src/fireworks/structures/Reference.ts)) names a load, launch site, colour sequence, shell, support effect or sequence, and `Shell`, `GroundEffect`, `Load`, `Sequence`, `Show` and `Effect` each implement:

- `uses(ref)`: whether it uses the referenced definition, asking what it contains (a load asks its effects, a rocket its payload);
- `describeUse(ref)`: how it uses it, such as "ascend load" or "fan effect launch site", for the prompt;
- `mentions(ref)`: whether it names it anywhere, also where it is not in use, such as a fan's site list outside multi-site mode, so a cascading delete cleans that too;
- `removeReference(ref)`: clears the reference, and returns whether the definition is lost without it.

Effects that refer to something by name override these: the fan for its launch sites, Shell of Shells and Precision Burst for their loads, and the rocket for its payload. [`usageChecker.ts`](src/fireworks/usageChecker.ts) only walks the saved definitions and the unsaved one in each editor tab: `findUsages()` collects what the prompt lists, and `removeUsages()` applies a cascading delete. A sequence cannot be saved if it would contain itself, directly or through other sequences, and the recursive sequence walks are guarded against such a cycle regardless.

## Tests

Tests live in [`tests/`](tests/) and run with `npm test` (Vitest). They exercise the code without the game by stubbing OpenRCT2 globals and mocking modules as needed. [`vitest.config.ts`](vitest.config.ts) stubs the `virtual:images` module that only the Rollup build provides.

| Area | Test files |
| --- | --- |
| Effects and structures | `effectsStructures`, `fanEffect`, `batteryEffect`, `rocketEffect`, `effectDirtyCheck`, `sequence` |
| Playback and orientation | `corePlayback`, `entityOrientation`, `entityOrientationPlayback`, `coreShowPlayer`, `fireworkAudio`, `soundVariants` |
| Persistence and startup | `parkStorage`, `coreParkStorage`, `corePersistent`, `corePalette`, `coreStartup` |
| Validation and editor helpers | `usageChecker`, `naming`, `dropdownRows`, `windowsHelpers` |

## Build And Distribution

`package.json` defines:

- `npm run build:dev`: Rollup development build, written to the platform-specific OpenRCT2 plugin directory
- `npm run build`: production Rollup build, written to `dist/`
- `npm start`: watches `src/` with Nodemon and runs the development build again on changes
- `npm test`: runs the Vitest suite

[`rollup.config.js`](rollup.config.js) builds two plugins with node resolution, TypeScript compilation, tree shaking, and Terser: [`src/plugin.ts`](src/plugin.ts) into the IIFE `FireworksPlugin` in `Fireworks_Plugin.js`, and [`src/soundPack.ts`](src/soundPack.ts) into the IIFE `FireworksSounds` in `Fireworks_Sounds.js`, the [sound pack](#sound-pack). Only the sound pack bundles the sounds.

Assets are embedded at build time by the `assetMonikers` Rollup plugin defined in the same file. For every name in an enum it finds exactly one matching file and exposes its base64 through a virtual module:

- `virtual:images` covers `ImageMoniker` in [`src/img/images.ts`](src/img/images.ts) and the PNG files under `src/img/`.
- `virtual:sounds` covers `SoundMoniker` in [`src/audio/sounds.ts`](src/audio/sounds.ts) and WAV files under `src/audio/`, which must be uncompressed 16 bit PCM.

Adding an image or sound means dropping in the file and adding its name to the enum; the build fails when a name has no file or more than one.

[`tsconfig.json`](tsconfig.json) includes only `src/**/*.ts`, targets ES2015, enables strict TypeScript checks, and supplies OpenRCT2 ambient types through `@openrct2/types`; the audio API, which that package does not have yet, is declared in [`src/audio/virtual-sounds.d.ts`](src/audio/virtual-sounds.d.ts). Both plugins target OpenRCT2 scripting API version `127`.

```mermaid
flowchart LR
    source[src/**/*.ts] --> rollup[Rollup]
    assets[src/img/*.png\nsrc/audio/*.wav] --> monikers[assetMonikers plugin\nvirtual:images, virtual:sounds]
    monikers --> rollup
    rollup --> typescript[TypeScript plugin]
    typescript --> bundle[Fireworks_Plugin.js IIFE]
    typescript --> sounds[Fireworks_Sounds.js IIFE]
    bundle --> dev[OpenRCT2 plugin directory\n development]
    bundle --> dist[dist/\n production]
    sounds --> dev
    sounds --> dist
```

## Authored Source Inventory

### Root source

- [`src/plugin.ts`](src/plugin.ts)
- [`src/pluginInfo.ts`](src/pluginInfo.ts)
- [`src/startup.ts`](src/startup.ts)

### Fireworks runtime and services

- [`src/fireworks/fireworksEffectsPlayer.ts`](src/fireworks/fireworksEffectsPlayer.ts)
- [`src/fireworks/showPlayer.ts`](src/fireworks/showPlayer.ts)
- [`src/fireworks/particleSpawner.ts`](src/fireworks/particleSpawner.ts)
- [`src/fireworks/persistent.ts`](src/fireworks/persistent.ts)
- [`src/fireworks/parkStorage.ts`](src/fireworks/parkStorage.ts)
- [`src/fireworks/helpers.ts`](src/fireworks/helpers.ts)
- [`src/fireworks/cloneHelpers.ts`](src/fireworks/cloneHelpers.ts)
- [`src/fireworks/usageChecker.ts`](src/fireworks/usageChecker.ts)
- [`src/fireworks/naming.ts`](src/fireworks/naming.ts)
- [`src/fireworks/testPaletteMode.ts`](src/fireworks/testPaletteMode.ts)

### Domain structures

- [`src/fireworks/structures/ColourStructures.ts`](src/fireworks/structures/ColourStructures.ts)
- [`src/fireworks/structures/Effect.ts`](src/fireworks/structures/Effect.ts)
- [`src/fireworks/structures/Firework.ts`](src/fireworks/structures/Firework.ts)
- [`src/fireworks/structures/LaunchSite.ts`](src/fireworks/structures/LaunchSite.ts)
- [`src/fireworks/structures/Load.ts`](src/fireworks/structures/Load.ts)
- [`src/fireworks/structures/Sequence.ts`](src/fireworks/structures/Sequence.ts)
- [`src/fireworks/structures/ShellLoad.ts`](src/fireworks/structures/ShellLoad.ts)
- [`src/fireworks/structures/Show.ts`](src/fireworks/structures/Show.ts)
- [`src/fireworks/structures/PersistentDataObject.ts`](src/fireworks/structures/PersistentDataObject.ts)
- [`src/fireworks/structures/Reference.ts`](src/fireworks/structures/Reference.ts)
- [`src/fireworks/structures/effects/unknownEffect.ts`](src/fireworks/structures/effects/unknownEffect.ts)

Burst effect implementations:

- [`cometEffect.ts`](src/fireworks/structures/effects/burstEffects/cometEffect.ts)
- [`cometFanEffect.ts`](src/fireworks/structures/effects/burstEffects/cometFanEffect.ts) (a fan effect; see sequence-producing effects)
- [`diaboloEffect.ts`](src/fireworks/structures/effects/burstEffects/diaboloEffect.ts)
- [`flyingFishEffect.ts`](src/fireworks/structures/effects/burstEffects/flyingFishEffect.ts)
- [`microBurstEffect.ts`](src/fireworks/structures/effects/burstEffects/microBurstEffect.ts)
- [`palmEffect.ts`](src/fireworks/structures/effects/burstEffects/palmEffect.ts)
- [`pictEffect.ts`](src/fireworks/structures/effects/burstEffects/pictEffect.ts)
- [`precisionBurstEffect.ts`](src/fireworks/structures/effects/burstEffects/precisionBurstEffect.ts)
- [`ringEffect.ts`](src/fireworks/structures/effects/burstEffects/ringEffect.ts)
- [`shellOfShellsEffect.ts`](src/fireworks/structures/effects/burstEffects/shellOfShellsEffect.ts)
- [`sphereEffect.ts`](src/fireworks/structures/effects/burstEffects/sphereEffect.ts)
- [`sprayEffect.ts`](src/fireworks/structures/effects/burstEffects/sprayEffect.ts)
- [`sprayFanEffect.ts`](src/fireworks/structures/effects/burstEffects/sprayFanEffect.ts) (a fan effect; see sequence-producing effects)
- [`starEffect.ts`](src/fireworks/structures/effects/burstEffects/starEffect.ts)

Emitter effect implementations:

- [`crackleEffect.ts`](src/fireworks/structures/effects/EmitterEffects/crackleEffect.ts)
- [`fountainEffect.ts`](src/fireworks/structures/effects/EmitterEffects/fountainEffect.ts)
- [`rocketEffect.ts`](src/fireworks/structures/effects/EmitterEffects/rocketEffect.ts)
- [`romanCandleEffect.ts`](src/fireworks/structures/effects/EmitterEffects/romanCandleEffect.ts)
- [`singularFishEffect.ts`](src/fireworks/structures/effects/EmitterEffects/singularFishEffect.ts)
- [`tourbillionRisingWispEffect.ts`](src/fireworks/structures/effects/EmitterEffects/tourbillionRisingWispEffect.ts)
- [`trailEffect.ts`](src/fireworks/structures/effects/EmitterEffects/trailEffect.ts)

Sequence-producing effect implementations:

- [`batteryEffect.ts`](src/fireworks/structures/effects/sequenceEffects/batteryEffect.ts)
- [`fanEffect.ts`](src/fireworks/structures/effects/sequenceEffects/fanEffect.ts)

### UI

Main windows and shared UI:

- [`src/ui/fireworksEditorWindow.ts`](src/ui/fireworksEditorWindow.ts)
- [`src/ui/fireworksShowPlayingWindow.ts`](src/ui/fireworksShowPlayingWindow.ts)
- [`src/ui/tutorialWindow.ts`](src/ui/tutorialWindow.ts)
- [`src/ui/debuggerWindow.ts`](src/ui/debuggerWindow.ts)
- [`src/ui/discardChangesWindow.ts`](src/ui/discardChangesWindow.ts)
- [`src/ui/importExportWindow.ts`](src/ui/importExportWindow.ts)
- [`src/ui/newerPluginVersionWarningWindow.ts`](src/ui/newerPluginVersionWarningWindow.ts)
- [`src/ui/usageWarningWindow.ts`](src/ui/usageWarningWindow.ts)
- [`src/ui/dropdownRows.ts`](src/ui/dropdownRows.ts)
- [`src/ui/numberInputSpinner.ts`](src/ui/numberInputSpinner.ts)
- [`src/ui/sortToggleButton.ts`](src/ui/sortToggleButton.ts)
- [`src/ui/popupWindows.ts`](src/ui/popupWindows.ts)
- [`src/ui/windowState.ts`](src/ui/windowState.ts)
- [`src/ui/ColouredButton.ts`](src/ui/ColouredButton.ts)

Editor tabs:

- [`aboutTab.ts`](src/ui/tabs/aboutTab.ts)
- [`configTab.ts`](src/ui/tabs/configTab.ts)
- [`groundEffectsTab.ts`](src/ui/tabs/groundEffectsTab.ts)
- [`launchSitesTab.ts`](src/ui/tabs/launchSitesTab.ts)
- [`loadsTab.ts`](src/ui/tabs/loadsTab.ts)
- [`sequenceTab.ts`](src/ui/tabs/sequenceTab.ts)
- [`shellTab.ts`](src/ui/tabs/shellTab.ts)
- [`showTab.ts`](src/ui/tabs/showTab.ts)

Sequence entry editor:

- [`sequenceEntryEditor.ts`](src/ui/SequenceEditor/sequenceEntryEditor.ts)
- [`sequenceEntryEditorModel.ts`](src/ui/SequenceEditor/sequenceEntryEditorModel.ts)
- [`sequenceEntryOverrides.ts`](src/ui/SequenceEditor/sequenceEntryOverrides.ts)
- [`sequenceEntryRows.ts`](src/ui/SequenceEditor/sequenceEntryRows.ts)

Effect editor windows:

- [`effectWindowTemplate.ts`](src/ui/EffectDefineWindows/effectWindowTemplate.ts)
- [`fanEffectWindowParts.ts`](src/ui/EffectDefineWindows/fanEffectWindowParts.ts)
- [`registry.ts`](src/ui/EffectDefineWindows/registry.ts)
- [`batteryEffectWindow.ts`](src/ui/EffectDefineWindows/batteryEffectWindow.ts)
- [`cometEffectWindow.ts`](src/ui/EffectDefineWindows/cometEffectWindow.ts)
- [`cometFanEffectWindow.ts`](src/ui/EffectDefineWindows/cometFanEffectWindow.ts)
- [`crackleEffectWindow.ts`](src/ui/EffectDefineWindows/crackleEffectWindow.ts)
- [`diaboloEffectWindow.ts`](src/ui/EffectDefineWindows/diaboloEffectWindow.ts)
- [`flyingFishEffectWindow.ts`](src/ui/EffectDefineWindows/flyingFishEffectWindow.ts)
- [`fountainEffectWindow.ts`](src/ui/EffectDefineWindows/fountainEffectWindow.ts)
- [`microBurstEffectWindow.ts`](src/ui/EffectDefineWindows/microBurstEffectWindow.ts)
- [`palmEffectWindow.ts`](src/ui/EffectDefineWindows/palmEffectWindow.ts)
- [`pictEffectWindow.ts`](src/ui/EffectDefineWindows/pictEffectWindow.ts)
- [`precisionBurstEffectWindow.ts`](src/ui/EffectDefineWindows/precisionBurstEffectWindow.ts)
- [`ringEffectWindow.ts`](src/ui/EffectDefineWindows/ringEffectWindow.ts)
- [`rocketEffectWindow.ts`](src/ui/EffectDefineWindows/rocketEffectWindow.ts)
- [`romanCandleEffectWindow.ts`](src/ui/EffectDefineWindows/romanCandleEffectWindow.ts)
- [`shellOfShellsSelectionWindow.ts`](src/ui/EffectDefineWindows/shellOfShellsSelectionWindow.ts)
- [`shellOfShellsWindow.ts`](src/ui/EffectDefineWindows/shellOfShellsWindow.ts)
- [`sphereEffectWindow.ts`](src/ui/EffectDefineWindows/sphereEffectWindow.ts)
- [`sprayBurstEffectWindow.ts`](src/ui/EffectDefineWindows/sprayBurstEffectWindow.ts)
- [`sprayEffectWindow.ts`](src/ui/EffectDefineWindows/sprayEffectWindow.ts)
- [`sprayFanEffectWindow.ts`](src/ui/EffectDefineWindows/sprayFanEffectWindow.ts)
- [`starEffectWindow.ts`](src/ui/EffectDefineWindows/starEffectWindow.ts)
- [`tourbillionRisingWispEffectWindow.ts`](src/ui/EffectDefineWindows/tourbillionRisingWispEffectWindow.ts)

### Assets

- [`src/img/images.ts`](src/img/images.ts): the `ImageMoniker` enum, sprite allocation (once, when a plugin window first opens; asking for an image before that is an error), and coloured effect sprites used by the editor and effects. The PNG files sit beside it, with effect icons under `src/img/effects/`.
- [`src/audio/sounds.ts`](src/audio/sounds.ts): the `SoundMoniker` enum, the order both plugins go by.
- [`src/audio/soundPackLoader.ts`](src/audio/soundPackLoader.ts): the sound pack's loading and the names of the two actions. See [Sound pack](#sound-pack).
- [`src/soundPack.ts`](src/soundPack.ts): the Fireworks Sounds plugin, with the game side of the loader: the progress window and pausing.
- [`src/audio/fireworkAudio.ts`](src/audio/fireworkAudio.ts): picks and plays the launch, burst, crackle and rocket sounds. See [Firework Sounds](#firework-sounds).
- [`tools/soundVariants.mjs`](tools/soundVariants.mjs): makes the muffled far away variants of the sounds at build time, used by `rollup.config.js`.

## External Boundaries

The authored source depends on two categories of external APIs:

- **OpenRCT2 runtime globals and types:** `context`, `ui`, `map`, `park`, `date`, `cheats`, `objectManager`, `audio`, particle/entity types, game actions, and plugin registration.
- **`openrct2-flexui`:** reactive stores/computed values, windows, tabs, controls, colours, and UI helpers.

Those APIs are intentionally represented as boundaries in the diagrams rather than documented as part of this project.
