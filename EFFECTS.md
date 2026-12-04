# Effects reference

Effects are the building blocks of every firework. A **load effect** is added to a load in the Loads tab and goes off in the air when the shell carrying that load bursts. A **support effect** is added in the Support Effects tab and is fired from a launch site on the ground. This page lists every effect and every setting in its editor window.

The icons are small white templates; in the game they are tinted with one of the effect's own colours.

## Contents

| | Effect | Used in | Description |
| --- | --- | --- | --- |
| <img src="src/img/effects/effectSphere.png" width="24" alt=""> | [Sphere](#sphere) | Load | A symmetrical sphere of particles. |
| <img src="src/img/effects/effectStar.png" width="24" alt=""> | [Star](#star) | Load | A star with spikes of particles coming from a middle point. |
| <img src="src/img/effects/effectRing.png" width="24" alt=""> | [Ring](#ring) | Load | A ring of clumps of particles, optionally with trails and end bursts. |
| <img src="src/img/effects/effectPalm.png" width="24" alt=""> | [Palm](#palm) | Load | A cluster of comets that arc down like palm leaves. |
| <img src="src/img/effects/effectSprayBurst.png" width="24" alt=""> | [Spray Burst](#spray-burst) | Load | Sprays of various colours launched outwards from one point. |
| <img src="src/img/effects/effectShellOfShells.png" width="24" alt=""> | [Shell of Shells](#shell-of-shells) | Load | A shell that throws out smaller shells, each with its own burst. |
| <img src="src/img/effects/effectMicroBurst.png" width="24" alt=""> | [Micro Burst](#micro-burst) | Load | A tiny burst of a handful of particles. |
| <img src="src/img/effects/effectCrackle.png" width="24" alt=""> | [Crackle](#crackle) | Load | A short burst of crackling particles. |
| <img src="src/img/effects/effectFlyingFish.png" width="24" alt=""> | [Flying Fish](#flying-fish) | Load | Headless comets that light up and dart off in random directions. |
| <img src="src/img/effects/effectDiabolo.png" width="24" alt=""> | [Diabolo](#diabolo) | Load | Two inverted half-spheres joined pole to pole. |
| <img src="src/img/effects/effectPrecisionBurst.png" width="24" alt=""> | [Precision Burst](#precision-burst) | Load | A burst built from individually aimed sprays, comets and loads. |
| <img src="src/img/effects/effectSprayMine.png" width="24" alt=""> | [Spray Mine](#spray-mine) | Support effect | A burst of particles shot from a point. |
| <img src="src/img/effects/effectSprayFan.png" width="24" alt=""> | [Spray Fan](#spray-fan) | Support effect | Several spray mines forming a fan. |
| <img src="src/img/effects/effectCometMine.png" width="24" alt=""> | [Comet Mine](#comet-mine) | Support effect | A single comet launched from a point. |
| <img src="src/img/effects/effectCometFan.png" width="24" alt=""> | [Comet Fan](#comet-fan) | Support effect | A fan of comets. |
| <img src="src/img/effects/effectFountain.png" width="24" alt=""> | [Fountain](#fountain) | Support effect | A continuous spray of particles made of one or more phases. |
| <img src="src/img/effects/effectRomanCandle.png" width="24" alt=""> | [Roman Candle](#roman-candle) | Support effect | A cluster of particles fired every so many ticks. |
| <img src="src/img/effects/effectWisp.png" width="24" alt=""> | [Tourbillion Rising Wisp](#tourbillion-rising-wisp) | Support effect | A wisp that rises slowly and wanders away. |
| <img src="src/img/effects/effectRocket.png" width="24" alt=""> | [Rocket](#rocket) | Support effect | A small rocket that bursts into one effect at the end of its flight. |
| <img src="src/img/effects/effectScreamer.png" width="24" alt=""> | [Screamer](#screamer) | Support effect | A small, fast rocket that whistles and burns out without a burst. |
| <img src="src/img/effects/effectBattery.png" width="24" alt=""> | [Battery](#battery) | Support effect | A grid of comets, rockets or screamers launched one by one. |

## Settings shared by many effects

<a id="ticks"></a>
### Ticks

All times are in game ticks unless a setting says seconds. There are 40 ticks in one second.

<a id="number-fields"></a>
### Number fields

Every number field has a minimum, a maximum and a step for its arrow buttons. Clicking the number itself opens a prompt where a value can be typed; the typed value is kept within the minimum and maximum.

<a id="size-presets"></a>
### Size presets

Most windows have a **Preset** row with buttons such as **S**, **M**, **L** and **XL**. Clicking one writes a fixed set of values into some of the window's settings. It changes nothing else, and the values can be adjusted afterwards. Each effect's "Size presets" table lists the values written.

<a id="size-limits"></a>
### Size limits

When an effect is edited as the payload of a [Rocket](#rocket), some effect types are limited in size. The limit is one of the effect's own presets:

- The maximum of Density, Size and Extra Longevity (and Spike Length for a Star) becomes that preset's value.
- Values above the limit are lowered to it when the window opens.
- Preset buttons larger than the limit are not shown.

The limit is **M** for Sphere, Star, Ring, Diabolo and Crackle, and **S** for Flying Fish, Palm and Spray Burst. Micro Burst has no limit.

<a id="extra-longevity"></a>
### Extra Longevity

Additional ticks that the effect's particles stay alive.

<a id="time-till-stall"></a>
### Time Till Stall

The number of ticks before the launched particles reach their maximum height. A higher value launches them faster and higher, and also makes them live longer.

<a id="angles"></a>
### Azimuth and Tilt

Two angle conventions are used, both in degrees.

- **Effects that burst in the air** (Sphere, Star, Ring, Palm, Flying Fish, Diabolo) have **Azimuth** and **Tilt** from 0 to 360. They turn the whole shape: Tilt tips it over, Azimuth then rotates it around the vertical axis. With both at 0 the shape is upright.
- **Effects that launch something** (Spray Mine, Comet Mine, Fountain, Roman Candle, Rocket, Screamer, Precision Burst items) aim a direction. The labels state the convention: **Tilt (0=up, 90=horiz)**, where 180 is straight down, and **Azimuth (0=Y, 90=X)**, the horizontal direction of the lean: 0 points along the map's Y axis and 90 along its X axis.
<a id="random-angle"></a>
### Random Angle

When ticked, Azimuth and Tilt are ignored and a random orientation is used each time the effect fires.

<a id="trail-settings"></a>
### Trail settings

Effects with comets share three trail settings: a density (how many trail particles are produced), a width (how far they spread around the path) and a length (how many ticks each trail particle lives, 5 to 40).

<a id="colour-pattern"></a>
### Colour Pattern

A dropdown that decides how the effect's colours are arranged. Changing it rebuilds the window so that only the colour pickers that pattern uses are shown; all other settings keep their values. Each effect's "Colour patterns" table lists its patterns.

<a id="colour-pickers"></a>
### Colour pickers

A colour picker row has the colour itself and, next to it, the **Overrideable** tick box.

- A new effect starts with every colour of this kind set to the invisible colour, unless its table says otherwise. Invisible particles are not created.
- **Overrideable** allows a sequence entry's colour override to replace this colour. When it is ticked a **Pull From** number (1 to 10, default 1) appears: it is the slot of the override palette the replacement is taken from. If the sequence entry has no override for that slot, the effect's own colour is used.

<a id="colour-sequences"></a>
### Colour Sequence

Patterns that use a colour sequence show a **Colour Sequence** dropdown listing the sequences made in the Config tab, plus **No sequence**.

- The button next to it shows `>>>` or `<<<` and switches between using the sequence in its normal order and in reverse.
- If the effect refers to a sequence that no longer exists, it is listed as its name followed by **(missing)**. Choose another sequence or **No sequence** to replace it.
- When the chosen pattern does not use a colour sequence, the effect is saved without one.

## Settings shared by the fan effects

[Spray Fan](#spray-fan) and [Comet Fan](#comet-fan) fire a row of shots spread over a fan. These settings are the same in both windows. The first row is called **Number Sprays** in the Spray Fan window and **Number Comets** in the Comet Fan window.

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Launch Sites | One site, Offsets, Multi-site | One site | Where the fan is launched from. See the launch modes below. Changing it rebuilds the window with the rows for that mode. |
| Number Sprays / Number Comets | 1–40 | 5 | Shots in the fan. Shown with **One site** only. |
| Number of sites | 1–40 | 5 | Number of virtual sites, each firing one shot. Shown with **Offsets** only. |
| Site spacing | 0–64 | 4 | Distance between neighbouring virtual sites. Shown with **Offsets** only. |
| Launch sites (left to right) | list | empty | The launch sites that each fire one shot, in order from left to right. Shown with **Multi-site** only. |
| Fan Angle | 10–150 (One site), 0–150 (Offsets, Multi-site) | 45 | How wide the fan is, in degrees. 0 gives parallel shots. |
| Fan Azimuth | −360–360, step 5 | 0 | Horizontal direction the centre of the fan points towards, like a single shot. |
| Fan Tilt | 0–90 | 0 | Tilt of the centre of the fan. 0 is straight up. |
| Fan Orientation | −360–360, step 5 | 0 | Rotates the plane the fan spreads out in, around the axis made by azimuth and tilt. With Offsets it also sets the direction of the line of virtual sites. |
| Invert fan | on / off | off | Makes the edge trajectories point towards the centre instead of away from it. |
| Fire Order | left-to-right, right-to-left, middle-to-outwards, outwards-to-middle, random | left-to-right | Order of the shots, as seen along the fan. |
| Delay (ticks) | 0–100 | 0 | Ticks between firings. 0 fires everything at once. |
| Profile | flat-top, concave-top, convex-top, diagonal-left-top, diagonal-right-top | flat-top (convex-top when Fan Angle is above 30) | The shape drawn by the top of the fan, chosen with a row of five picture buttons; the selected one is shown pressed. The pictures show a fan from one site for **One site**, and from five sites for **Offsets** and **Multi-site**. |
| Profile Depth (%) | 0–90, step 5 | 30 | Percentage of height lost by the lowest shots of the profile. |

### Launch modes

| Mode | What it does |
| --- | --- |
| One site | All shots come from the support effect's launch site. |
| Offsets | Virtual sites are spread out in a line around the launch site, along the fan orientation. Each one fires one shot of the fan. |
| Multi-site | Several launch sites are picked, ordered left to right. Each one fires one shot of the fan. With no site in the list the fan behaves as One site. |

In Multi-site mode the site list has a dropdown of all launch sites, **Add** to append the chosen site, **Remove** to take out the selected one, and two arrow buttons that move the selected site one place towards the start or the end of the list.

### Fire orders

| Fire order | What it does |
| --- | --- |
| left-to-right | One shot at a time, from the leftmost to the rightmost. |
| right-to-left | One shot at a time, from the rightmost to the leftmost. |
| middle-to-outwards | Starts in the middle and works outwards, two shots at once. With an odd number of shots the middle one fires alone first. |
| outwards-to-middle | The reverse: the two outermost shots first, ending in the middle. |
| random | One shot at a time in a random order, different each time the fan fires. |

### Profiles

| Profile | One site | Several sites | What it does |
| --- | --- | --- | --- |
| flat-top | <img src="src/img/fans/fanOneSiteFlat.png" alt=""> | <img src="src/img/fans/fanMultiSiteFlat.png" alt=""> | All shots reach the same height. |
| concave-top | <img src="src/img/fans/fanOneSiteConcave.png" alt=""> | <img src="src/img/fans/fanMultiSiteConcave.png" alt=""> | Highest at the edges, lowest in the middle. |
| convex-top | <img src="src/img/fans/fanOneSiteConvex.png" alt=""> | <img src="src/img/fans/fanMultiSiteConvex.png" alt=""> | Highest in the middle, lowest at the edges. |
| diagonal-left-top | <img src="src/img/fans/fanOneSiteDiagonalLeft.png" alt=""> | <img src="src/img/fans/fanMultiSiteDiagonalLeft.png" alt=""> | Rises from the left to the rightmost shot. |
| diagonal-right-top | <img src="src/img/fans/fanOneSiteDiagonalRight.png" alt=""> | <img src="src/img/fans/fanMultiSiteDiagonalRight.png" alt=""> | Rises from the right to the leftmost shot. |

### Rules

- When Fan Angle is above 30 degrees only **convex-top** can be chosen; the other profile buttons are disabled and the label says so. Moving the angle across 30 resets the profile (to convex-top above 30, to flat-top at 30 or below) and rebuilds the window.
- A fan that fires from a single site has a minimum Fan Angle of 10. This applies to One site, to Offsets with one site, and to Multi-site with one site or none: a smaller angle is saved as 10.

## Load effects

<a id="sphere"></a>
## <img src="src/img/effects/effectSphere.png" width="32" alt=""> Sphere

A symmetrical sphere of particles.

**Used in:** Loads. Can be a Rocket payload (size limit M).

<!-- Screenshot: replace this block with the image once it exists.
![Sphere](readme_img/effects/sphere.png "Sphere")
-->
> **Screenshot placeholder:** `readme_img/effects/sphere.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Density | 1–100 | 40 | Affects the number of particles. |
| Size | 1–6, step 0.1 | 2.5 | Physical size of the effect. Also affects how long it lasts. |
| Extra Longevity | 0–100 | 20 | See [Extra Longevity](#extra-longevity). |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Azimuth | 0–360 | 0 | Orientation of the effect in the horizontal plane. See [Azimuth and Tilt](#angles). |
| Tilt | 0–360 | 0 | Orientation of the effect in the vertical plane. |
| Random Angle | on / off | off | See [Random Angle](#random-angle). |
| Colour Pattern | see below | one-pair | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for patterns that use one. See [Colour Sequence](#colour-sequences). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Density, Size and Extra Longevity.

| Preset | Density | Size | Extra Longevity |
| --- | --- | --- | --- |
| S | 20 | 1.5 | 0 |
| M | 40 | 2.5 | 20 |
| L | 60 | 4 | 30 |
| XL | 80 | 5 | 50 |

### Colour patterns

Every particle has two colours. In the patterns below the pickers come in pairs for that reason.

| Pattern | What it does | Uses |
| --- | --- | --- |
| one-pair | The whole sphere is made of one type of particle. | Colour 1, Colour 2 |
| 2-halves | The upper and lower half have different colours. | Colour 1A, 2A (first half), Colour 1B, 2B (second half) |
| 2-mixed | Two types of particle alternate around the sphere. | Colour 1A, 2A, Colour 1B, 2B |
| 3-mixed | Three types of particle alternate around the sphere. | Colour 1A, 2A, Colour 1B, 2B, Colour 1C, 2C |
| random | Each particle takes a random pair of neighbouring colours from the colour sequence. | Colour Sequence |
| blinking-uniform-1zone | A blinking sphere. | Base Colour, Colour 1 |
| blinking-uniform-2zones | A blinking sphere of two halves. | Base Colour, Colour 1, Colour 2 |
| blinking-uniform-4zones | A blinking sphere of four zones, like orange slices. | Base Colour, Colour 1–4 |
| blinking-uniform-6zones | A blinking sphere of six zones, like a die. | Base Colour, Colour 1–6 |
| colour-sequence-layered | The colours of the sequence are arranged in layers from one pole to the other. | Colour Sequence |

### Notes

- In the patterns other than the blinking ones, a particle is only created when neither of its two colours is invisible.

<a id="star"></a>
## <img src="src/img/effects/effectStar.png" width="32" alt=""> Star

A symmetrical star with spikes of particles coming from a middle point.

**Used in:** Loads. Can be a Rocket payload (size limit M).

<!-- Screenshot: replace this block with the image once it exists.
![Star](readme_img/effects/star.png "Star")
-->
> **Screenshot placeholder:** `readme_img/effects/star.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Density | 1–100 | 60 | Affects the number of spikes. |
| Size | 1–6, step 0.1 | 2.5 | Physical size of the effect. Also affects how long it lasts. |
| Extra Longevity | 0–100 | 10 | See [Extra Longevity](#extra-longevity). |
| Spike Length | 1–20 | 10 | Number of particles per spike. |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Azimuth | 0–360 | 0 | Orientation of the effect in the horizontal plane. See [Azimuth and Tilt](#angles). |
| Tilt | 0–360 | 0 | Orientation of the effect in the vertical plane. |
| Random Angle | on / off | off | See [Random Angle](#random-angle). |
| Colour Pattern | see below | one-pair | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for patterns that use one. See [Colour Sequence](#colour-sequences). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Density, Size, Extra Longevity and Spike Length.

| Preset | Density | Size | Extra Longevity | Spike Length |
| --- | --- | --- | --- | --- |
| S | 40 | 1.5 | 0 | 8 |
| M | 60 | 2.5 | 10 | 10 |
| L | 80 | 4 | 20 | 12 |
| XL | 100 | 5 | 30 | 14 |

### Colour patterns

Every particle has two colours, so the pickers come in pairs.

| Pattern | What it does | Uses |
| --- | --- | --- |
| one-pair | The whole star is made of one type of particle. | Colour 1, Colour 2 |
| 2-halves | The upper and lower half have different colours. | Colour 1A, 2A (first half), Colour 1B, 2B (second half) |
| 2-mixed | Two types of spike alternate around the star. | Colour 1A, 2A, Colour 1B, 2B |
| 3-mixed | Three types of spike alternate around the star. | Colour 1A, 2A, Colour 1B, 2B, Colour 1C, 2C |
| random | Each spike takes a random pair of neighbouring colours from the colour sequence. | Colour Sequence |
| 2-layer-gumball | The inner part of every spike (its first 5 particles) has one colour set and the rest another. | Colour 1A, 2A (inner), Colour 1B, 2B (outer) |
| 3-layer-gumball | Three inside-to-outside layers, like a gumball: the first 4 particles of every spike, the next 4, and the rest. | Colour 1C, 2C (inner), Colour 1B, 2B (middle), Colour 1A, 2A (outer) |
| colour-sequence-gumball | The colours of the sequence run along every spike from the inside out. | Colour Sequence |
| colour-sequence-layered | The colours of the sequence are arranged in layers from one pole to the other. | Colour Sequence |

### Notes

- A particle is only created when neither of its two colours is invisible.

<a id="ring"></a>
## <img src="src/img/effects/effectRing.png" width="32" alt=""> Ring

A ring of clumps of particles, possibly with a trail, and possibly bursting at the end.

**Used in:** Loads. Can be a Rocket payload (size limit M).

<!-- Screenshot: replace this block with the image once it exists.
![Ring](readme_img/effects/ring.png "Ring")
-->
> **Screenshot placeholder:** `readme_img/effects/ring.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Density | 1–100 | 45 | Affects the number of clumps in the ring. |
| Size | 1–6, step 0.1 | 3 | Physical size of the effect. Also affects how long it lasts. |
| Extra Longevity | 0–100 | 20 | See [Extra Longevity](#extra-longevity). |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Azimuth | 0–360 | 0 | Orientation of the ring in the horizontal plane. See [Azimuth and Tilt](#angles). |
| Tilt | 0–360 | 0 | Orientation of the ring in the vertical plane. With 0 the ring lies flat. |
| Random Angle | on / off | off | See [Random Angle](#random-angle). |
| Comet Trail | on / off | off | Gives each clump in the ring a trailing streak. |
| Comet Trail Density | 0–1, step 0.1 | 0.5 | Controls the density of the comet trails. See [Trail settings](#trail-settings). |
| Comet Trail Width | 0–5, step 0.5 | 3 | Controls the width of the comet trails. |
| Comet Trail Length | 5–40 | 40 | Lifetime of the trail particles in ticks. |
| Comets Burst At End | on / off | off | Lets every clump pop into a small burst at the end. |
| Colour Pattern | see below | solid | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for the colour-sequence pattern. See [Colour Sequence](#colour-sequences). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Density, Size and Extra Longevity.

| Preset | Density | Size | Extra Longevity |
| --- | --- | --- | --- |
| S | 30 | 2 | 0 |
| M | 45 | 3 | 20 |
| L | 60 | 4 | 30 |
| XL | 80 | 5 | 50 |

### Colour patterns

Trail 1 and Trail 2 are shown with every pattern; they are the two colours of the comet trail.

| Pattern | What it does | Uses |
| --- | --- | --- |
| solid | A ring of one colour. | Colour, Trail 1, Trail 2 |
| solid-transition | A ring of one colour that changes colour partway through. | Colour 1 (first), Colour 2 (second), Trail 1, Trail 2 |
| 2-col | A ring of two alternating colours. | Colour 1, Colour 2, Trail 1, Trail 2 |
| 2-col-transition | A ring of two alternating colours that each change partway through. | Colour 1A then 2A, Colour 1B then 2B, Trail 1, Trail 2 |
| colour-sequence | The colours of the sequence are arranged around the ring. | Colour Sequence, Trail 1, Trail 2 |

<a id="palm"></a>
## <img src="src/img/effects/effectPalm.png" width="32" alt=""> Palm

A cluster of comets fired outward, arcing down like the drooping leaves of a palm tree.

**Used in:** Loads. Can be a Rocket payload (size limit S).

<!-- Screenshot: replace this block with the image once it exists.
![Palm](readme_img/effects/palm.png "Palm")
-->
> **Screenshot placeholder:** `readme_img/effects/palm.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Density | 50–150 | 80 | Affects the number of comets. |
| Size | 1–6, step 0.1 | 3 | Physical size of the effect. |
| Extra Longevity | 0–100 | 20 | See [Extra Longevity](#extra-longevity). |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Comet Bursts Crackle | on / off | off | Each comet ends in a crackle. |
| Comet Head Big | on / off | on | Gives the comets a larger cluster head instead of a single particle. |
| Azimuth | 0–360 | 0 | Orientation of the effect in the horizontal plane. See [Azimuth and Tilt](#angles). |
| Tilt | 0–360 | 0 | Orientation of the effect in the vertical plane. |
| Random Angle | on / off | off | See [Random Angle](#random-angle). |
| Comet Trail Density | 0–1, step 0.1 | 0.5 | Controls the density of the comet trails. See [Trail settings](#trail-settings). |
| Comet Trail Width | 0–5, step 0.5 | 3 | Controls the width of the comet trails. |
| Comet Trail Length | 5–40 | 40 | Lifetime of the trail particles in ticks. |
| Colour Pattern | see below | comets-one-type | See [Colour Pattern](#colour-pattern). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Density, Size and Extra Longevity.

| Preset | Density | Size | Extra Longevity |
| --- | --- | --- | --- |
| S | 60 | 2 | 0 |
| M | 80 | 3 | 20 |
| L | 100 | 4 | 30 |
| XL | 130 | 5.5 | 40 |

### Colour patterns

A colour set is a head colour, two trail colours and the colour of the crackle.

| Pattern | What it does | Uses |
| --- | --- | --- |
| comets-one-type | One set of colours for all comets. | Head, Trail 1, Trail 2, Crackle |
| comets-2-halves | One set of colours for the comets fired upwards and one for those fired downwards. | Head A, Trail 1A, Trail 2A, Crackle A; Head B, Trail 1B, Trail 2B, Crackle B |
| comets-mixed | Two sets of colours that alternate from comet to comet. | Head A, Trail 1A, Trail 2A, Crackle A; Head B, Trail 1B, Trail 2B, Crackle B |

<a id="spray-burst"></a>
## <img src="src/img/effects/effectSprayBurst.png" width="32" alt=""> Spray Burst

Sprays of various colours are launched outwards from a central point.

**Used in:** Loads. Can be a Rocket payload (size limit S).

<!-- Screenshot: replace this block with the image once it exists.
![Spray Burst](readme_img/effects/spray-burst.png "Spray Burst")
-->
> **Screenshot placeholder:** `readme_img/effects/spray-burst.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Density | 50–150 | 80 | Affects the number of sprays. |
| Size | 1–6, step 0.1 | 3 | Physical size of the effect. |
| Extra Longevity | 0–100 | 0 | See [Extra Longevity](#extra-longevity). |
| Angle | 0–180 | 2 | Spread angle of each spray. |
| Vertical Spread | 0–1, step 0.01 | 0.92 | Controls the variation in speed within a spray. At 1 all particles of a spray travel at the same speed; lower values stretch the spray out. |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Colour Sequence | sequences, No sequence | No sequence | The colours of the sprays. Each spray takes a random colour from the sequence. See [Colour Sequence](#colour-sequences). |

### Size presets

The presets write Density, Size and Extra Longevity.

| Preset | Density | Size | Extra Longevity |
| --- | --- | --- | --- |
| S | 60 | 2 | 0 |
| M | 80 | 3 | 20 |
| L | 100 | 4 | 30 |
| XL | 130 | 5.5 | 40 |

### Notes

- The effect takes all its colours from the colour sequence, so a sequence has to be chosen for it to show anything.

<a id="shell-of-shells"></a>
## <img src="src/img/effects/effectShellOfShells.png" width="32" alt=""> Shell of Shells

A shell containing smaller shells. The smaller shells are shot outwards and each explodes its own burst.

**Used in:** Loads.

<!-- Screenshot: replace this block with the image once it exists.
![Shell of Shells](readme_img/effects/shell-of-shells.png "Shell of Shells")
-->
> **Screenshot placeholder:** `readme_img/effects/shell-of-shells.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Loads | see "Load types" below | mono-colour-spheres | The type of sub shells to use. |
| Sub Shell Density | 15–60 | 32 | Affects the number of particles of each sub shell's burst. Not used with custom-load. |
| Sub Shell Size | 1–3, step 0.1 | 1.8 | Physical size of each sub shell's burst. Not used with custom-load. |
| Size | 3–10, step 0.25 | 8 | Physical size over which the sub shells are launched. |
| Sub Shells | 3–70 | 30 | Exact number of sub shells. |
| Extra Longevity | 0–100 | 10 | Added to the lifetime of the sub shells' sphere or star bursts. Not used with custom-load. |
| Average Delay | 20–200 | 110 | Ticks the sub shells fly before they pop, 10 more or less at random. They start to fall after about 75 ticks, so a long delay makes them pop lower. |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Heads | colour | invisible | Colour of the launched sub shells while they fly. See [Colour pickers](#colour-pickers). |
| Colour 1 – Colour 6 | colour | invisible | The colours the sub shell bursts choose from. Not shown with custom-load. |

With **custom-load** a **Custom Loads** box is added:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Load list | up to 4 loads | empty | The saved loads the sub shells carry. Each sub shell takes one of them at random. |
| Add Load | – | – | Opens a list of saved loads, with a search field that matches the start of the name. Clicking a load adds it. |
| Remove Load | – | – | Removes the selected load from the list. |

### Size presets

The presets write Sub Shell Density, Sub Shell Size, Size, Sub Shells and Extra Longevity.

| Preset | Sub Shell Density | Sub Shell Size | Size | Sub Shells | Extra Longevity |
| --- | --- | --- | --- | --- | --- |
| S | 50 | 3 | 3 | 3 | 50 |
| M | 40 | 2.2 | 5 | 10 | 30 |
| L | 32 | 1.8 | 8 | 30 | 10 |
| XL | 20 | 1.5 | 10 | 60 | 0 |

### Load types

The **Loads** dropdown takes the place of a colour pattern.

| Load type | What it does | Uses |
| --- | --- | --- |
| mono-colour-spheres | Every sub shell bursts into a sphere of one colour, chosen at random. | Heads, Colour 1–6 |
| mono-colour-stars | Every sub shell bursts into a star of one colour, chosen at random. | Heads, Colour 1–6 |
| duo-colour-spheres | Every sub shell bursts into a sphere of two mixed colours, both chosen at random. | Heads, Colour 1–6 |
| duo-colour-stars | Every sub shell bursts into a star of two mixed colours, both chosen at random. | Heads, Colour 1–6 |
| custom-load | Every sub shell carries one of the loads in the Custom Loads list. | Heads, Custom Loads |

### Notes

- Colours 1–6 that are left invisible are skipped when a sub shell chooses its colour.
- With custom-load at least one load has to be in the list; the effect cannot be saved without one.
- At most 4 custom loads can be used.
- A load that contains a Shell of Shells effect itself, or that is already in the list, is not offered in the load list.
- A load that is used by a Shell of Shells cannot have a Shell of Shells effect added to it.

<a id="micro-burst"></a>
## <img src="src/img/effects/effectMicroBurst.png" width="32" alt=""> Micro Burst

A tiny burst of a handful of particles, suitable as a secondary pop or for small-scale fireworks.

**Used in:** Loads. Can be a Rocket payload (no size limit).

<!-- Screenshot: replace this block with the image once it exists.
![Micro Burst](readme_img/effects/micro-burst.png "Micro Burst")
-->
> **Screenshot placeholder:** `readme_img/effects/micro-burst.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Speed Multiplier | 0.5–4, step 0.1 | 1 | Affects the speed at which the particles fly off, and inversely affects their lifetime. |
| Colour 1 | colour | invisible | Colour of three of the particles. See [Colour pickers](#colour-pickers). |
| Colour 2 | colour | invisible | Colour of three more particles. |
| Colour 3 | colour | invisible | Colour of the last three particles. |

<a id="crackle"></a>
## <img src="src/img/effects/effectCrackle.png" width="32" alt=""> Crackle

A short burst of crackling particles popping in and out.

**Used in:** Loads. Can be a Rocket payload (size limit M).

<!-- Screenshot: replace this block with the image once it exists.
![Crackle](readme_img/effects/crackle.png "Crackle")
-->
> **Screenshot placeholder:** `readme_img/effects/crackle.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Size | 0–6, step 0.1 | 2.5 | Physical size of the effect. A larger crackle also has more particles and lasts longer. |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Delay | 0–60 | 1 | Number of ticks of delay before the effect starts. |
| Colour | colour | bright yellow | Colour of the particles. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Size and a longevity value that has no field of its own. The crackle lasts for that longevity plus 8 ticks for every unit of Size.

| Preset | Size | Longevity |
| --- | --- | --- |
| S | 1.5 | 0 |
| M | 2.5 | 20 |
| L | 4 | 50 |
| XL | 6 | 100 |

### Notes

- A new crackle starts with a longevity of 20, the same as preset M.

<a id="flying-fish"></a>
## <img src="src/img/effects/effectFlyingFish.png" width="32" alt=""> Flying Fish

A burst of headless comets that starts off much like a palm, until the heads suddenly light up and the comets propel themselves in random directions, like a school of fish darting off.

**Used in:** Loads. Can be a Rocket payload (size limit S).

<!-- Screenshot: replace this block with the image once it exists.
![Flying Fish](readme_img/effects/flying-fish.png "Flying Fish")
-->
> **Screenshot placeholder:** `readme_img/effects/flying-fish.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Density | 20–60 | 30 | The number of fish. |
| Size | 3–6, step 0.1 | 3.8 | Physical size of the effect. Also affects how long it lasts. |
| Extra Longevity | 0–100 | 10 | See [Extra Longevity](#extra-longevity). |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Azimuth | 0–360 | 0 | Orientation of the effect in the horizontal plane. See [Azimuth and Tilt](#angles). |
| Tilt | 0–360 | 0 | Orientation of the effect in the vertical plane. |
| Random Angle | on / off | off | See [Random Angle](#random-angle). |
| Colour Pattern | see below | one-colour | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for the colour-sequence pattern. See [Colour Sequence](#colour-sequences). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Density, Size and Extra Longevity.

| Preset | Density | Size | Extra Longevity |
| --- | --- | --- | --- |
| S | 20 | 3 | 0 |
| M | 30 | 3.8 | 10 |
| L | 40 | 4.4 | 20 |
| XL | 50 | 5.2 | 30 |

### Colour patterns

Trail Colour is shown with every pattern; it is the colour of the trails the fish leave behind.

| Pattern | What it does | Uses |
| --- | --- | --- |
| one-colour | One colour for all fish. | Colour 1, Trail Colour |
| two-colours | Two colours that alternate from fish to fish. | Colour 1, Colour 2, Trail Colour |
| three-colours | Three colours that alternate from fish to fish. | Colour 1, Colour 2, Colour 3, Trail Colour |
| colour-sequence | The colours of the sequence are spread over the fish in the order of the sequence. | Colour Sequence, Trail Colour |

<a id="diabolo"></a>
## <img src="src/img/effects/effectDiabolo.png" width="32" alt=""> Diabolo

Two inverted half-spheres joined pole to pole at the origin.

**Used in:** Loads. Can be a Rocket payload (size limit M).

<!-- Screenshot: replace this block with the image once it exists.
![Diabolo](readme_img/effects/diabolo.png "Diabolo")
-->
> **Screenshot placeholder:** `readme_img/effects/diabolo.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Density | 1–100 | 40 | Affects the number of particles. |
| Size | 1–6, step 0.1 | 2.5 | Physical size of the effect. Also affects how long it lasts. |
| Extra Longevity | 0–100 | 20 | See [Extra Longevity](#extra-longevity). |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Azimuth | 0–360 | 0 | Orientation of the effect in the horizontal plane. See [Azimuth and Tilt](#angles). |
| Tilt | 0–360 | 0 | Orientation of the effect in the vertical plane. |
| Random Angle | on / off | off | See [Random Angle](#random-angle). |
| Colour Pattern | see below | one-pair | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for patterns that use one. See [Colour Sequence](#colour-sequences). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Density, Size and Extra Longevity.

| Preset | Density | Size | Extra Longevity |
| --- | --- | --- | --- |
| S | 20 | 1.5 | 0 |
| M | 40 | 2.5 | 20 |
| L | 60 | 4 | 30 |
| XL | 80 | 5 | 50 |

### Colour patterns

Every particle has two colours, so the pickers come in pairs.

| Pattern | What it does | Uses |
| --- | --- | --- |
| one-pair | The whole diabolo is made of one type of particle. | Colour 1, Colour 2 |
| 2-halves | The two halves have different colours. | Colour 1A, 2A (first half), Colour 1B, 2B (second half) |
| 2-mixed | Two types of particle alternate around the diabolo. | Colour 1A, 2A, Colour 1B, 2B |
| 3-mixed | Three types of particle alternate around the diabolo. | Colour 1A, 2A, Colour 1B, 2B, Colour 1C, 2C |
| random | Each particle takes a random pair of neighbouring colours from the colour sequence. | Colour Sequence |
| blinking-uniform-1zone | A blinking diabolo. | Base Colour, Colour 1 |
| blinking-uniform-2zones | A blinking diabolo of two halves. | Base Colour, Colour 1, Colour 2 |
| blinking-uniform-4zones | A blinking diabolo of four zones. | Base Colour, Colour 1–4 |
| blinking-uniform-6zones | A blinking diabolo of six zones. | Base Colour, Colour 1–6 |
| colour-sequence-layered | The colours of the sequence are arranged in layers. | Colour Sequence |

### Notes

- In the patterns other than the blinking ones, a particle is only created when neither of its two colours is invisible.

<a id="precision-burst"></a>
## <img src="src/img/effects/effectPrecisionBurst.png" width="32" alt=""> Precision Burst

A burst built from a list of individually aimed items. Each item is a spray, a comet, or a comet that carries a saved load.

**Used in:** Loads.

<!-- Screenshot: replace this block with the image once it exists.
![Precision Burst](readme_img/effects/precision-burst.png "Precision Burst")
-->
> **Screenshot placeholder:** `readme_img/effects/precision-burst.png`

### Settings

The upper part of the window is the item list.

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Add Item | Spray, Comet, Load | – | Adds a new item of that type to the end of the list and selects it. |
| Preset | Heart, Smiley, Cube, Axis, Quasar | – | Replaces the whole item list with a ready-made shape. |
| Item list | – | empty | Shows every item with its type, icon, azimuth, tilt, speed and lifetime. Clicking a row selects it for editing. |
| Delete Mode | ON / OFF | OFF | While on, clicking a row deletes that item instead of selecting it. |
| Clone | – | – | Inserts a copy of the selected item right after it. |

The lower part shows the parameters of the selected item. These are shown for every item type:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Colour | colour | bright yellow | Colour of the spray, or of the head of the comet or load. See [Colour pickers](#colour-pickers). |
| Azimuth | −360–360 | 0 | Horizontal direction the item is aimed in. See [Azimuth and Tilt](#angles). |
| Tilt | 0–180 | 0 | Vertical direction the item is aimed in. 0 is up, 90 horizontal, 180 down. |
| Lifetime | 1–1000 | 60 | Number of ticks the item lasts. |
| Speed | 0–20, step 0.1 | 8 | How fast the item travels. |

Spray items also have:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Particle Count | 1–300 | 12 | Number of particles in the spray. |
| Diameter Angle | 0–180 | 15 | Spread angle of the spray. |
| Longitudinal Spread | 0–1, step 0.02 | 0.7 | Forward spread of the spray. At 1 all particles travel at the same speed; lower values stretch the spray out along its direction. |

Comet items also have:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Big Head | on / off | on | Whether the comet has a large head. |
| Trail | on / off | on | Whether the comet leaves a trail. |
| Trail Length | 5–40 | 40 | Lifetime of the trail particles in ticks. |
| Trail Colour | colour | bright yellow | Colour of the trail. |
| Burst | on / off | off | Whether the comet ends in a small burst in its own colour. |
| Crackle | on / off | off | Whether the comet ends in a crackle. |
| Crackle Colour | colour | bright yellow | Colour of that crackle. |

Load items also have:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Big Head | on / off | on | Whether the carrier has a large head. |
| Trail | on / off | on | Whether the carrier leaves a trail. |
| Trail Length | 5–40 | 40 | Lifetime of the trail particles in ticks. |
| Trail Colour | colour | bright yellow | Colour of the trail. |
| Load Tilt | 0–360, step 2 | 0 | Tilt given to the load when it explodes. |
| Load Azimuth | −360–360, step 2 | 0 | Azimuth given to the load when it explodes. |
| Randomise Load Orientation | on / off | off | Gives the load a random orientation each time instead. |
| Select Load | saved loads | No load selected | Chooses the saved load that explodes at the end of the item's flight. |

### Notes

- A Load item needs a load to be selected.
- The load being edited cannot be selected, nor can a load that leads back to it.
- Changes to the selected item are applied to the list straight away; they are saved with the effect when the window's save button is pressed.

## Support effects

<a id="spray-mine"></a>
## <img src="src/img/effects/effectSprayMine.png" width="32" alt=""> Spray Mine

A burst of particles shot from a point in one direction.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Spray Mine](readme_img/effects/spray-mine.png "Spray Mine")
-->
> **Screenshot placeholder:** `readme_img/effects/spray-mine.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Amount | 1–100 | 20 | Exact number of particles. |
| Extra Longevity | 0–50 | 0 | See [Extra Longevity](#extra-longevity). |
| Colour | colour | bright yellow | Colour of the particles. See [Colour pickers](#colour-pickers). |
| Tilt (0=up, 90=horiz) | 0–180, step 2 | 0 | The angle in the vertical plane the particles are shot towards. See [Azimuth and Tilt](#angles). |
| Azimuth (0=Y, 90=X) | −360–360, step 5 | 0 | The angle in the horizontal plane the particles are shot towards. |
| Time Till Stall | 25–65 | 45 | See [Time Till Stall](#time-till-stall). |
| Vertical Spread | 0–1, step 0.01 | 0.8 | How densely clustered the spray is along its direction. At 1 all particles are launched at the same speed; lower values stretch the spray out. |

### Size presets

The presets write Amount, Time Till Stall, Extra Longevity and Vertical Spread.

| Preset | Amount | Time Till Stall | Extra Longevity | Vertical Spread |
| --- | --- | --- | --- | --- |
| S | 10 | 35 | 0 | 0.7 |
| M | 20 | 45 | 0 | 0.8 |
| L | 35 | 55 | 20 | 0.85 |
| XL | 55 | 65 | 50 | 0.9 |

<a id="spray-fan"></a>
## <img src="src/img/effects/effectSprayFan.png" width="32" alt=""> Spray Fan

Multiple spray mines combine to form a fan, launched as a sequence.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Spray Fan](readme_img/effects/spray-fan.png "Spray Fan")
-->
> **Screenshot placeholder:** `readme_img/effects/spray-fan.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Amount | 8–100 | 15 | Exact number of particles per spray. |
| Fan settings | – | – | Launch Sites to Profile Depth (%). See [Settings shared by the fan effects](#settings-shared-by-the-fan-effects). The shot count is labelled **Number Sprays**. |
| Extra Longevity | 0–50 | 0 | See [Extra Longevity](#extra-longevity). |
| Time Till Stall | 20–50 | 38 | See [Time Till Stall](#time-till-stall). |
| Vertical Spread | 0–1, step 0.01 | 0.8 | How densely clustered each spray is along its direction, as for the [Spray Mine](#spray-mine). |
| Colour Pattern | see below | solid | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for patterns that use one. See [Colour Sequence](#colour-sequences). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Amount, Number Sprays, Time Till Stall and Fan Angle, and set Extra Longevity to 0.

| Preset | Amount | Number Sprays | Time Till Stall | Fan Angle |
| --- | --- | --- | --- | --- |
| S | 8 | 3 | 30 | 30 |
| M | 15 | 5 | 38 | 45 |
| L | 25 | 8 | 43 | 60 |
| XL | 40 | 10 | 50 | 60 |

### Colour patterns

| Pattern | What it does | Uses |
| --- | --- | --- |
| solid | The fan is one colour. | Colour 1 |
| 2-col-alternating | Sprays alternate in colour for stripes. | Colour 1, Colour 2 |
| colour-sequence-layered | The colour sequence creates horizontal layers in every spray, like a rainbow. | Colour Sequence |
| colour-sequence | The colour sequence is spread over the sprays for vertical stripes, like a flag. | Colour Sequence |

### Notes

- Number Sprays only applies with the **One site** launch mode. With Offsets or Multi-site the number of sites sets the number of sprays, and a preset does not change it.

<a id="comet-mine"></a>
## <img src="src/img/effects/effectCometMine.png" width="32" alt=""> Comet Mine

A single comet is launched from a point.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Comet Mine](readme_img/effects/comet-mine.png "Comet Mine")
-->
> **Screenshot placeholder:** `readme_img/effects/comet-mine.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Extra Longevity | 0–100 | 0 | See [Extra Longevity](#extra-longevity). |
| Time Till Stall | 0–80 | 45 | See [Time Till Stall](#time-till-stall). |
| Trail Density | 0–1, step 0.05 | 0.5 | Controls the density of the comet trail. See [Trail settings](#trail-settings). |
| Trail Width | 0–10, step 0.5 | 3 | Controls the width of the comet trail. |
| Trail Length | 5–40 | 40 | Lifetime of the trail particles in ticks. |
| Tilt (0=up, 90=horiz) | 0–180, step 2 | 0 | The angle in the vertical plane the comet is shot towards. See [Azimuth and Tilt](#angles). |
| Azimuth (0=Y, 90=X) | −360–360, step 5 | 0 | The angle in the horizontal plane the comet is shot towards. |
| Head | colour | invisible | Colour of the comet's head. See [Colour pickers](#colour-pickers). |
| Trail 1 | colour | invisible | First colour of the comet's trail. |
| Trail 2 | colour | invisible | Second colour of the comet's trail. |

### Size presets

The presets write Time Till Stall, Trail Density and Trail Width, and set Extra Longevity to 0.

| Preset | Time Till Stall | Trail Density | Trail Width |
| --- | --- | --- | --- |
| S | 30 | 0.35 | 2 |
| M | 45 | 0.5 | 3 |
| L | 60 | 0.6 | 3 |
| XL | 75 | 0.7 | 4 |

<a id="comet-fan"></a>
## <img src="src/img/effects/effectCometFan.png" width="32" alt=""> Comet Fan

A fan of comets is launched as a sequence.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Comet Fan](readme_img/effects/comet-fan.png "Comet Fan")
-->
> **Screenshot placeholder:** `readme_img/effects/comet-fan.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Fan settings | – | – | Launch Sites to Profile Depth (%). See [Settings shared by the fan effects](#settings-shared-by-the-fan-effects). The shot count is labelled **Number Comets**. |
| Extra Longevity | 0–50 | 0 | See [Extra Longevity](#extra-longevity). |
| Time Till Stall | 0–70 | 50 | See [Time Till Stall](#time-till-stall). |
| Trail Density | 0–1, step 0.05 | 0.5 | Controls the density of the comet trails. See [Trail settings](#trail-settings). |
| Trail Width | 0–10, step 0.5 | 3 | Controls the width of the comet trails. |
| Trail Length | 5–40 | 40 | Lifetime of the trail particles in ticks. |
| Colour Pattern | see below | solid | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for patterns that use one. See [Colour Sequence](#colour-sequences). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Number Comets, Time Till Stall, Trail Density, Trail Width and Fan Angle, and set Extra Longevity to 0.

| Preset | Number Comets | Time Till Stall | Trail Density | Trail Width | Fan Angle |
| --- | --- | --- | --- | --- | --- |
| S | 3 | 40 | 0.3 | 2 | 30 |
| M | 5 | 50 | 0.5 | 3 | 45 |
| L | 8 | 60 | 0.6 | 3 | 60 |
| XL | 10 | 70 | 0.7 | 4 | 60 |

### Colour patterns

| Pattern | What it does | Uses |
| --- | --- | --- |
| solid | The fan is one colour. | Head, Trail 1, Trail 2 |
| 2-col-alternating | Comets alternate between two colour sets for stripes. | Head A, Trail 1A, Trail 2A; Head B, Trail 1B, Trail 2B |
| colour-sequence-trail | A colour sequence is used for the trails. The head colour is set separately. | Colour Sequence, Head |
| colour-sequence-head | A colour sequence is used for the heads. The trail colours are set separately. | Colour Sequence, Trail 1, Trail 2 |
| colour-sequence | A colour sequence is used for the whole comets. | Colour Sequence |

### Notes

- Number Comets only applies with the **One site** launch mode. With Offsets or Multi-site the number of sites sets the number of comets, and a preset does not change it.

<a id="fountain"></a>
## <img src="src/img/effects/effectFountain.png" width="32" alt=""> Fountain

A continuous spray of particles made up of one or more phases played back to back. Each phase gradually transitions into the next, including the direction it sprays towards.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Fountain](readme_img/effects/fountain.png "Fountain")
-->
> **Screenshot placeholder:** `readme_img/effects/fountain.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Preset | Small Simple Fountain, Large Simple Fountain, 2 Gradual Phase Fountain, 3 Sharp Phase Fountain | – | Replaces all phases with a ready-made example. |
| Total Duration | – | 0.0s | Shows the length of all phases together, in seconds. |
| Phases | list | empty | Shows every phase with its duration, height, density, angular size, tilt, azimuth and whether it crackles. Clicking a row selects it. |
| Add | – | – | Opens the phase window to add a new phase at the end. |
| Edit | – | – | Opens the phase window for the selected phase. |
| Clone | – | – | Duplicates the selected phase and inserts the copy right after it. |
| Delete | – | – | Deletes the selected phase. |
| Arrow up / arrow down | – | – | Moves the selected phase one position up or down. |

The **Fountain Phase** window has the settings of one phase:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Density | 1–5 | 2 | Affects the number of particles: this many are sprayed every tick. |
| Max Height | 0–65 | 40 | Affects the height that the particles reach. |
| Angular Size | 0–25 | 10 | The angle of the cone of particles. |
| Tilt (0=up, 90=horiz) | 0–180, step 2 | 0 | The angle in the vertical plane the particles are sprayed towards. See [Azimuth and Tilt](#angles). |
| Azimuth (0=Y, 90=X) | −360–360, step 5 | 0 | The angle in the horizontal plane the particles are sprayed towards. |
| Duration (secs) | 1–60 | 5 | Number of seconds this phase lasts. |
| Colour 1 | colour | bright yellow | Main colour of the particles. See [Colour pickers](#colour-pickers). |
| Colour 2 | colour | invisible | Second colour. When it is not invisible, it is used about half of the time. |
| Colour 3 | colour | invisible | Third colour. When it is not invisible, it is used some of the time. |
| Crackle | on / off | off | Adds a crackling spark effect to the fountain. |
| Crackle (colour) | colour | white | Colour for the crackle. |

### Notes

- A fountain needs at least one phase; it cannot be saved without one.
- During a phase the fountain changes gradually from that phase's values to the next phase's values. Density, height, angular size and direction change smoothly; the colours mix increasingly towards the next phase; the crackle switches halfway.
- To hold a look steady, add a second phase with the same values after it. The presets with "Sharp" in their name use short one-second phases for abrupt changes.
- After the last phase the fountain winds down to nothing by itself.
- A phase that was being edited while it was deleted or replaced by a preset is not changed by that edit.

<a id="roman-candle"></a>
## <img src="src/img/effects/effectRomanCandle.png" width="32" alt=""> Roman Candle

Fires a cluster of particles every so many ticks, like a roman candle.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Roman Candle](readme_img/effects/roman-candle.png "Roman Candle")
-->
> **Screenshot placeholder:** `readme_img/effects/roman-candle.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Number | 1–500 | 10 | Total number of shots fired. |
| Interval | 1–100 | 10 | Number of ticks from one shot to the next. |
| Extra Longevity | 0–100 | 0 | See [Extra Longevity](#extra-longevity). |
| Tilt (0=up, 90=horiz) | 0–180, step 2 | 0 | The angle in the vertical plane the shots are fired towards. See [Azimuth and Tilt](#angles). |
| Azimuth (0=Y, 90=X) | −360–360, step 5 | 0 | The angle in the horizontal plane the shots are fired towards. |
| Time Till Stall | 15–65 | 45 | See [Time Till Stall](#time-till-stall). |
| Colour Pattern | one-colour, colour-sequence | one-colour | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for the colour-sequence pattern. See [Colour Sequence](#colour-sequences). |
| Colour | colour | invisible | Shown for the one-colour pattern. See [Colour pickers](#colour-pickers). |

### Size presets

The presets write Number, Interval, Time Till Stall and Extra Longevity.

| Preset | Number | Interval | Time Till Stall | Extra Longevity |
| --- | --- | --- | --- | --- |
| S | 6 | 12 | 35 | 0 |
| M | 10 | 10 | 45 | 0 |
| L | 16 | 8 | 55 | 20 |
| XL | 24 | 6 | 65 | 50 |

### Colour patterns

| Pattern | What it does | Uses |
| --- | --- | --- |
| one-colour | Every shot uses the same colour. | Colour |
| colour-sequence | The shots step through a colour sequence, spread evenly across the number of shots. | Colour Sequence |

### Notes

- The first shot fires as soon as the effect starts; every following shot fires Interval ticks after the previous one.

<a id="tourbillion-rising-wisp"></a>
## <img src="src/img/effects/effectWisp.png" width="32" alt=""> Tourbillion Rising Wisp

A wisp-like effect rises slowly from the ground, leaving a short cone of particles. The wisp flies up and slows down repeatedly as it wanders away.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Tourbillion Rising Wisp](readme_img/effects/tourbillion-rising-wisp.png "Tourbillion Rising Wisp")
-->
> **Screenshot placeholder:** `readme_img/effects/tourbillion-rising-wisp.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Colour | colour | bright yellow | Colour of the particles. See [Colour pickers](#colour-pickers). |
| Randomness | 0–100 | 80 | Percentage for how much the wisp strays from going up perfectly vertically. |

### Notes

- The wisp lasts 400 ticks (10 seconds).

<a id="rocket"></a>
## <img src="src/img/effects/effectRocket.png" width="32" alt=""> Rocket

A small rocket that accelerates upwards and bursts into a single effect at the end of its flight.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Rocket](readme_img/effects/rocket.png "Rocket")
-->
> **Screenshot placeholder:** `readme_img/effects/rocket.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Effect | None, Sphere, Star, Ring, Diabolo, Micro Burst, Flying Fish, Palm, Spray Burst, Crackle | None | The payload fired at the end of the flight. Choosing a type opens that effect's window; the rocket window returns when it is saved or cancelled. |
| Edit | – | – | Opens the window of the current payload again. |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Thrust Build Time | 5–20 | 10 | Ticks for the thrust to build up from nothing to its peak. |
| Burn Time | 40–80 | 40 | Length of the burn phase in ticks, including the build-up. The trail is at full strength during the burn. |
| Coast Time | 0–80 | 40 | Ticks of unpowered climb, slowing under gravity, before the rocket bursts. |
| Trail Density | 0–1, step 0.05 | 0.5 | Controls the density of the trail. See [Trail settings](#trail-settings). |
| Trail Width | 0–10, step 0.5 | 2 | Controls the width of the trail. |
| Trail Length | 5–40 | 30 | Lifetime of the trail particles in ticks. |
| Tilt (0=up, 90=horiz) | 0–180, step 2 | 0 | The angle in the vertical plane the rocket is fired towards. See [Azimuth and Tilt](#angles). |
| Azimuth (0=Y, 90=X) | −360–360, step 5 | 0 | The angle in the horizontal plane the rocket is fired towards. |
| Randomness | 0–100 | 10 | Steers the thrust off course in a random direction, and slightly varies the burn and coast times. |
| Head | colour | invisible | Colour of the rocket's head. See [Colour pickers](#colour-pickers). |
| Trail 1 | colour | invisible | First colour of the rocket's trail. |
| Trail 2 | colour | invisible | Second colour of the rocket's trail. |

### Size presets

The presets write Thrust Build Time, Burn Time, Coast Time, Trail Density, Trail Width and Trail Length. They do not change the payload.

| Preset | Thrust Build Time | Burn Time | Coast Time | Trail Density | Trail Width | Trail Length |
| --- | --- | --- | --- | --- | --- | --- |
| S | 8 | 45 | 25 | 0.35 | 1 | 20 |
| M | 10 | 60 | 40 | 0.5 | 1.5 | 30 |
| L | 12 | 65 | 55 | 0.65 | 2 | 35 |
| XL | 15 | 75 | 70 | 0.8 | 2.5 | 40 |

### Payload size limits

| Payload | Size limit |
| --- | --- |
| Sphere, Star, Ring, Diabolo, Crackle | M |
| Flying Fish, Palm, Spray Burst | S |
| Micro Burst | none |

See [Size limits](#size-limits) for what a limit does in the payload's window.

### Notes

- A rocket carries one payload or none. Choosing **None** removes the payload.
- Choosing a different payload type and cancelling its window keeps the previous payload.
- While coasting, the trail is half as wide and half as long as during the burn.

<a id="screamer"></a>
## <img src="src/img/effects/effectScreamer.png" width="32" alt=""> Screamer

A small rocket that whistles as it shoots up. It flies like a [Rocket](#rocket), with twice the thrust (6g), and burns out without a payload. Instead of the rocket's flight settings it has one, **Height**, on the scale of a shell's [Time Till Stall](#time-till-stall): it climbs about as high as a shell of that height.

**Used in:** Support effects, and as the projectile of a [Battery](#battery).

<!-- Screenshot: replace this block with the image once it exists.
![Screamer](readme_img/effects/screamer.png "Screamer")
-->
> **Screenshot placeholder:** `readme_img/effects/screamer.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Preset | S, M, L, XL | – | See [Size presets](#size-presets). |
| Height | 10–85 | 55 | How high it flies: about as high as a shell with this Time Till Stall. At 85 it stays just under such a shell. The burn takes 0.38 ticks and the coast 1.35 ticks per point of height, and the thrust builds up over a tenth of the burn. |
| Trail Density | 0–1, step 0.05 | 0.6 | Controls the density of the trail. See [Trail settings](#trail-settings). |
| Trail Width | 0–10, step 0.5 | 1 | Controls the width of the trail. |
| Trail Length | 5–40 | 15 | Lifetime of the trail particles in ticks. |
| Tilt (0=up, 90=horiz) | 0–180, step 2 | 0 | The angle in the vertical plane the screamer is fired towards. See [Azimuth and Tilt](#angles). |
| Azimuth (0=Y, 90=X) | −360–360, step 5 | 0 | The angle in the horizontal plane the screamer is fired towards. |
| Randomness | 0–100 | 20 | Steers the thrust off course in a random direction, and slightly varies the burn and coast times, and so the height. |
| Head | colour | invisible | Colour of the screamer's head. See [Colour pickers](#colour-pickers). |
| Trail 1 | colour | invisible | First colour of the screamer's trail. |
| Trail 2 | colour | invisible | Second colour of the screamer's trail. |

### Size presets

| Preset | Height | Trail Density | Trail Width | Trail Length |
| --- | --- | --- | --- | --- |
| S | 40 | 0.4 | 1 | 10 |
| M | 55 | 0.6 | 1 | 15 |
| L | 70 | 0.75 | 1.5 | 20 |
| XL | 85 | 0.9 | 2 | 25 |

### Notes

- It plays its own whistle as it takes off, instead of the rocket's launch sound. A rocket's launch sound waits until the rocket starts to rise.
- While coasting, the trail is half as wide and half as long as during the burn.

<a id="battery"></a>
## <img src="src/img/effects/effectBattery.png" width="32" alt=""> Battery

A grid of comets, rockets or screamers launched one by one from around a launch point.

**Used in:** Support effects.

<!-- Screenshot: replace this block with the image once it exists.
![Battery](readme_img/effects/battery.png "Battery")
-->
> **Screenshot placeholder:** `readme_img/effects/battery.png`

### Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Rows | 1–100 | 4 | Number of rows in the grid of launch tubes. |
| Columns | 1–100 | 4 | Number of columns in the grid of launch tubes. |
| Spacing | 0–32 | 4 | Distance between neighbouring tubes. |
| Interval | 1–20 | 5 | Ticks between each shot. |
| Fire Order | see "Fire orders" below | row-by-row | <img src="src/img/battery/batteryRowByRow.png" alt=""> | Order the tubes fire in. Picked with nine picture buttons in two rows, the chosen one pressed in; hover a button for its name. |
| Spreading Angle | 0–20 | 20 | Total cone of trajectories without randomness. The outermost tubes lean out to the cone's edge. |
| Base Tilt | 0–90 | 0 | Tilts the whole battery. 0 is straight up. |
| Base Azimuth | −360–360, step 5 | 0 | Rotates the whole battery on the ground. |
| Projectile | Comets, Rockets, Screamers | Comets | Whether the battery fires comets, rockets or [screamers](#screamer). Changing it rebuilds the window with the flight settings of that projectile. |
| Crackle | on / off | off | Each comet or rocket ends with a crackle in its head colour. Not shown for screamers, which burn out without one. |
| Trail Density | 0–1, step 0.05 | 0.5 | Controls the density of the trails. See [Trail settings](#trail-settings). |
| Trail Width | 0–10, step 0.5 | 3 | Controls the width of the trails. |
| Trail Length | 5–40 | 40 | Lifetime of the trail particles in ticks. |
| Colour Pattern | see below | solid | See [Colour Pattern](#colour-pattern). |
| Colour Sequence | sequences, No sequence | No sequence | Shown for patterns that use one. See [Colour Sequence](#colour-sequences). |
| Colour pickers | – | invisible | The pickers the chosen pattern uses. See [Colour pickers](#colour-pickers). |

Between Projectile and Crackle the window shows the flight settings of the chosen projectile. With **Comets**:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Time Till Stall | 0–70 | 50 | See [Time Till Stall](#time-till-stall). |
| Extra Longevity | 0–50 | 0 | See [Extra Longevity](#extra-longevity). |
| Randomness | 0–20 | 0 | Random deviation of each launch. |

With **Rockets**:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Thrust Build Time | 1–20 | 10 | Ticks for the thrust to build up to its peak. |
| Burn Time | 40–80 | 60 | Ticks of thrust, with the trail emitting. |
| Coast Time | 0–80 | 40 | Ticks of unpowered climb. |
| Randomness | 0–100 | 0 | Random deviation of each launch. |

With **Screamers**:

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Height | 10–85 | 55 | How high they fly, like a [Screamer](#screamer)'s Height. |
| Randomness | 0–100 | 0 | Random deviation of each launch. |

### Fire orders

The pictures show a 4×4 cake from the top. The line runs through the tubes in fire order, with the bottom-left tube as the first one. The last tube fired is yellow, the four before it go from orange to dark red, and the rest are grey.

| Fire order | Button | What it does |
| --- | --- | --- |
| row-by-row | <img src="src/img/battery/batteryRowByRow.png" alt=""> | Row after row, every row in the same direction. |
| column-by-column | <img src="src/img/battery/batteryColumnByColumn.png" alt=""> | Column after column, every column in the same direction. |
| row-by-row-alternating | <img src="src/img/battery/batteryRowByRowAlternating.png" alt=""> | Row after row, every other row in the opposite direction. |
| column-by-column-alternating | <img src="src/img/battery/batteryColumnByColumnAlternating.png" alt=""> | Column after column, every other column in the opposite direction. |
| spiral-out-left | <img src="src/img/battery/batterySpiralOutLeft.png" alt=""> | A spiral from the middle outwards, turning left. |
| spiral-out-right | <img src="src/img/battery/batterySpiralOutRight.png" alt=""> | A spiral from the middle outwards, turning right. |
| spiral-in-left | <img src="src/img/battery/batterySpiralInLeft.png" alt=""> | A spiral from a corner inwards, turning left. |
| spiral-in-right | <img src="src/img/battery/batterySpiralInRight.png" alt=""> | A spiral from a corner inwards, turning right. |
| random | <img src="src/img/battery/batteryRandom.png" alt=""> | A random order, different each time the battery fires. |

### Colour patterns

| Pattern | What it does | Uses |
| --- | --- | --- |
| solid | Everything is one colour set. | Head, Trail 1, Trail 2 |
| 2-col-alternating | Launches alternate between two colour sets. | Head A, Trail 1A, Trail 2A; Head B, Trail 1B, Trail 2B |
| colour-sequence-trail | A colour sequence is used for the trails. The head colour is set separately. | Colour Sequence, Head |
| colour-sequence-head | A colour sequence is used for the heads. The trail colours are set separately. | Colour Sequence, Trail 1, Trail 2 |
| colour-sequence | A colour sequence is used for the whole projectiles. | Colour Sequence |

### Notes

- The battery fires Rows × Columns shots. The grid is centred on the launch site.
- With the colour-sequence patterns the sequence is spread over the shots in firing order.
- The comet, rocket and screamer flight settings are kept separately, so switching Projectile back and forth does not lose them. Randomness is shared: when switching to Comets a value above 20 is lowered to 20.
