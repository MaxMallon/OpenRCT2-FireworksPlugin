# Changelog

## v1.1

Requires OpenRCT2 0.5.8 or newer.

### OpenRCT2 0.5.8

OpenRCT2 0.5.8 brings three changes that make a big difference for fireworks:

- The limit on particles and other miscellaneous entities is raised from 3,200 to 6,400.
- Particles stay visible when zoomed further out.
- Plugins can play sounds, so fireworks can now be heard.

### Support Effects

**Ground Effects** have been renamed to **Support Effects** to better reflect their role, and variety of types that also include aerial effects.

### New effects

#### Load:
- **Diabolo**: two inverted half spheres touching at their poles.
- **Precision Burst**: place every spray, comet or load by hand, with its own direction, speed and colour.

#### Support
- **Roman Candle**: fires stars one after another from the ground.
- **Rocket**: a self-propelled firework that carries a load as its payload.
- **Screamer**: a fast whistling rocket without a payload.
- **Battery**: a cake of tubes fired in one of nine fire orders, picked with picture buttons.

### Changed Effects
#### Fans

Comet fans and spray fans are reworked and share one set of settings. A fan used to be a number of shots launched at once from one point; they've now been reworked to be much more flexible and make short but tedious to-make sequences of effects much easier to create:

- **Multiple launch Sites**: Allow firing a fan from multiple sites without needing to define extra, or real defined sites.
- **All angles** Aim the fan anywhere anyhow, even allow paralell shots, or shooting inwards.
- **Fire Order**: No longer just every shot at once, left to right, right to left, inside out, whatever you want. 
- **Profile**: set the shape of the fan's top: flat, concave, convex, or diagonal to either side, and how deep that shape goes.

#### Trails

Anything with trails can now also set **Trail Length**.

#### Bursts

Set the radial and verticle spread of each sprayburst to various types of effects

#### Fountains

Each phase of a fountain sprays in its own direction.

#### Shell of Shells
Set the delay of when the shells pop, as well as the extra longevity how how long the subshells particles stay alive

#### Other
Most effects can be rotated, loads in shells can be rotated too.


#### Shells

- Shells have a **Trail Length**, and **Load Tilt** and **Load Azimuth** to turn the main load, with a random option.
- A launch site that follows a peep turns with it, so its fireworks go the way the peep is facing.

### Sound

- Shells make a sound when they launch and when they burst, and so do crackles, comets, sprays, roman candles, rockets, screamers and fountains.
- The sound follows the size of the firework, from Tiny to Biggest: bigger loads sound deeper and louder, and higher shells launch with a bigger sound.
- Zoomed out, fireworks sound more muffled.
- Testing a load in the loads tab plays its burst.
- The sounds come in a second plugin file, `Fireworks_Sounds.js`, which loads them once when they are first needed. Without it the fireworks are silent.
- **Firework volume** setting in the configuration tab, from 0 to 100.
- **Ducks fly away from fireworks** setting in the configuration tab: ducks fly off when they hear a firework nearby, from further away the louder it is.

### Sequences Overrides

- **Sequence entry overrides**: a sequence entry can fire from another launch site, and override the colours of its shell or support effect, so one firework can be reused in other colours and from other places. The colours can be set by hand or come from a colour sequence.
- **Double override**: an entry's colour can be pulled from the colour overrides set on its sequence higher up, so one sub-sequence can be reused in different colours.

### Shows

- A show can be started by another plugin.

### Bug fixes

- Saving a park while editing no longer saves the editing palette or the special colour schemes cheat into it.
- Park data is loaded item by item: one item that cannot be read no longer stops the rest from loading, and is kept as it was.
- A park that never had fireworks data stays without it.
- Shots that cannot be fired yet are retried instead of lost.
- A sequence that contains itself no longer plays forever.
- A load set to burst at the end of its shell's flight bursts on the shell's last tick.
- Deleting an item that is still in use either leaves the references in place or removes them everywhere, and a deleted entry no longer moves the rest of its sequence.
- Effect windows refuse invalid input instead of saving it, and keep no stale colour sequence.
- Random angles are no longer stored as the chosen angle.
- The Shell of Shells now updates its colours.
- Spray angles, the news message for parks saved with a show running, the unknown effect icon, the battery's duration, and the usage check of overrides are fixed.
- Names are trimmed of spaces when saving and loading.
- Help texts are corrected and fit their windows.
- Particles with one invisible colour are spawned; only fully invisible ones are left out.
- More
