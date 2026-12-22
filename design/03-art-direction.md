# AXIOM / Art direction

Status: proposal. Hex values are matched by eye to `scenes/`, not sampled. The law given to each look is a suggestion; the visual method works with other laws.

## The core idea

**The camera belongs to home. The world does not.** The camcorder is the one constant across regimes, so the player learns what normal footage looks like, then watches it fail in a different way in each place. The image itself is the health bar.

## Three looks, one place

| | Tape (home) | Daylight | Blacklight |
| --- | --- | --- | --- |
| Suggested law: what persists | What is lit and recorded | What is still | What burns the most energy |
| Black | `#0A0D0B` | `#1C1A17` | `#08020A` |
| Midtone | `#3A413D` wet grey | `#8C857C` stone | `#4A0A3C` plum |
| Main light | `#F3F0CF` flashlight | `#F2B66D` low sun | `#FF1A2E` lamp red |
| Growth | `#4A3436` dead coral | `#D98A8C` pink coral | `#F03AA8` lit coral |
| Accent | `#5C7466` door green | `#2F7D66` wave green | `#3CF08A` foam green |
| Contrast | Crushed, one hot spot | Soft, everything visible | Pure black, glowing edges |

Green appears in all three. Reserve it for things the player can use or cross.

## How a law shows before it is understood

In each regime, show three things in the first ten seconds: **a survivor** that looks healthy, **a loser** that is visibly being removed, and **you, starting to lose**.

- **Tape.** Whatever the flashlight touches is solid and sharp. Whatever stays unlit loses detail, then moves or goes missing when you look back. Dead coral on the wall is in a slightly different place each time.
- **Daylight.** Waves hang mid-break. Rain hangs as beads. Coral has grown over everything that stayed put, and those things are perfect. The one moving thing, a gull, is worn to a smear. When you move, your footage smears too. Stop, and it becomes beautiful, and coral starts at the frame edge.
- **Blacklight.** Everything alive glows and flickers with heat. Unlit objects crumble to black at the edges. Your hand is the dimmest thing on screen. Stand quietly and the picture loses exposure from the edges in.

Daylight should be the most frightening on reflection: it is the only place with no visible threat.

## The shimmer

- **Far away:** the faint vertical rainbow streaks already in the sky of `shore.png`. In tape they are nearly colourless, a strip where rain falls at the wrong angle. The player should first take it for a lens flaw.
- **Middle distance:** a standing sheet like heat haze. The shoreline does not line up across it. Its reflection in wet sand shows the *other* regime before the sheet does.
- **Arm's length:** a wet membrane, thin as a soap film, with oil colours sliding slowly down it (`#7FE3E0`, `#C79BFF`, `#FFB27A`). It dimples toward the lens. The other regime is visible through it, with the same furniture under different light.
- **Crossing:** the film passes over the lens and leaves beads. Sound drops out for half a second. The new look arrives in patches from the wet spots outward, never as a clean fade.
- **Leaking:** when a border is moving, show one object in the wrong regime's light. One pink coral fan on the grey wall is enough.

## The camcorder

A cheap consumer camera, used by someone who is not a filmmaker.

- **Frame:** 4:3 with black sides, rendered near 640×480 and scaled up softly. The narrow frame hides things and separates play from the 16:9 mood board.
- **Lens:** human height, about 60° wide, 2 to 4° of tilt that drifts. The picture lags a turn slightly and overshoots.
- **Flashlight:** off-centre, lower right, as in `door-tape.png`. The nearest surface blows out to cream, falloff is steep, and nothing survives past about five metres except silhouettes. Wet surfaces return hard white specks.
- **Exposure:** slow to adapt. Leaving a bright surface gives a second of near-blindness. This is the best scare tool we have.
- **Rain on the lens:** three to six soft blobs that bend the image, and one that runs. Rain streaks light up only inside the beam.
- **Tape damage:** a tracking band at the bottom, colour bleeding sideways, rare dropouts. Ration it. Constant glitching reads as a filter; damage should mean the law is acting on you.

### Screen effects, in priority order

1. Low resolution, soft upscale, 4:3 frame
2. Flashlight falloff with blown highlights and crushed blacks
3. Per-regime colour grade
4. Grain, strongest in shadow
5. Camera lag, tilt and hand sway
6. Slow auto-exposure
7. Lens drops and beam-lit rain
8. Colour bleed and slight horizontal wobble
9. Regime damage: vanishing (tape), smear (daylight), dimming (blacklight)
10. Tracking band and dropouts

Items 1 to 5 are the look. Stop there if time runs out. Avoid full-screen strobing, red especially: it can trigger seizures. Keep flashes local and slow, and include a reduced-effects toggle.

## Interface and type

Everything on screen is the camcorder's. No objective text, health bar, crosshair or death screen.

- **Shown:** `REC` with a red dot, tape counter, date and time, battery. Small, in the corners, off-white `#E6E8DC` with a one-pixel dark shadow, run through the same tape effects.
- **Type:** VT323, or another open-licence bitmap terminal face, at one size. No horror fonts, no drips. The title is the same face typed as a tape label: `AXIOM  21 DEC`.
- **The clock is a clue.** It runs normally at home, stops in daylight while you are still, and races in blacklight.
- **Death:** the tape cuts mid-sound to blue `#1B2BB8`, then rewinds to the last border. The counter does *not* reset, so attempts accumulate on the tape.
- **Carried laws:** handwritten marks on the cassette label, seen by lowering the camera. The player sees a mark, never a written rule.
- **Interaction:** the camera's autofocus hunts and locks on usable objects.

## The creature

**Sensual means slow, wet, heavy and precise. It never means sexual:** no anatomical suggestion, no restraint or contact with a person's body, no human features, no moaning audio. It touches architecture, water, glass and the lens.

- **Form:** long tapering curves that always finish in a curl. Muscle weight at the base, delicacy at the tip.
- **Surface:** tape shows mottled grey-mauve skin (`#5A464A`) with bone suckers (`#D9CFBE`). Daylight shows wine flesh (`#5B1730`) with pearls and a glass bell. Blacklight shows black flesh with ember cracks (`#FF3B1F`).
- **Light:** the specular highlight moves *before* the limb does. Iridescence appears only at glancing angles.
- **Movement:** very slow, with no idle loop. It stops completely when lit, then resumes from a different position. Suckers release one at a time, each with a small click.
- **Ration:** wet track on a rail, then one curl leaving frame, then an arm over the lamp (`visitor-tape.png`), then the foreground arm the player had taken for a rock. Show the whole bell once, at the end.

## The low-budget Japanese indie look

What it consists of:

- One small, ordinary place, modelled with oddly specific care: a handle, a notice, a drain.
- Photo textures on very simple shapes, with visible stretching and hard corners.
- Flat, practical lighting. Rooms look inhabited and empty, not gothic.
- Slow walking, long silence, repeated routes, almost no music.
- Stiff figures that hold a pose too long or turn as one piece.
- No explanation, and an abrupt end.

Our mood board is richer than this. The gap is useful: **make the place cheap and the intruder expensive.** Give the lighthouse ordinary things: a plastic chair, a mop bucket, a laminated tide table, a humming strip light.

**The exemption rule.** To make something not belong, exempt it from exactly one thing everything else obeys. Never two; two reads as a monster, one reads as a mistake in your own eyes.

- It has no grain.
- The flashlight does not brighten it.
- It moves at 8 frames a second while the world runs smoothly, or the reverse.
- It is dry in the rain.
- It stays the same size as you approach.
- Its reflection is late.

## Pipeline

| Option | For | Against |
| --- | --- | --- |
| Parallax layers from stills | Fastest, keeps full image quality | No real walking; a border cannot be crossed freely |
| Stills as panoramas | Easy looking around | Ours are 16:9 views, not 360°; you stand in a bubble |
| Pre-rendered frames or video | Best-looking single shots | Fixed paths, heavy downloads, poor for learning by dying |
| Simple 3D rooms with image textures | Real movement, light, borders, repeated deaths | Needs blockout; close surfaces look crude |

**Recommendation: simple 3D rooms (Three.js), with stills as textures and distant backdrops, under the tape effects.** Crude surfaces are correct for the genre, and low resolution, darkness and the beam hide most of the rest.

What the twelve images give us:

- `shore.png` and `night.png` share almost the same composition, as do `door.png` and `door-night.png`. One model can wear either image, so **a regime is a texture and lighting swap on the same room**.
- `lens.png` and `visitor.png` also line up closely, so the creature can be cut out by comparing them.
- The tape images have different angles and the flashlight baked in. Use them as the target, not as textures. Build tape surfaces from the daylight images: remove colour, darken, then light with the real flashlight. Baked sun and rainbow patches need painting out first.

### Build order

1. Grey-box one short route: beach strip, steps, door, round chamber. A cylinder, boxes and a water plane.
2. Effects 1 to 5. **Checkpoint: grey boxes should already be unsettling.** If not, fix this before adding art.
3. Backdrop card for sea, sky and distant lighthouse. Cropped, tileable wall, door, rust and sand textures.
4. The second regime as a swap set, and one flat shimmer sheet showing it.
5. One tentacle as a real tapered tube with bead suckers, bent along a curve. The full bell stays a flat cutout, distant and briefly seen.
6. Mundane props, then exemptions, then remaining effects.

**Tonight's slice: tape and blacklight.** They differ most, both hide weak geometry in black, and blacklight needs little beyond glow. Daylight exposes every seam, so show it only through a border or as the last shot.

Generate new stills only for gaps: flat, evenly lit, front-on surfaces (plaster, wet concrete, rusted plate, tentacle skin) with no people and no lettering. Keep textures at 1024 pixels or below; the tape look discards the rest.

**Fallback:** if walking is not working by the midpoint, keep the door and chamber as two fixed viewpoints with layered stills and the same effects. The mood, clock and death loop survive; free crossing does not.
