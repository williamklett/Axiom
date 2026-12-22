# 06 / The one-night slice, and a skeptic's review

**Recommendation:** build two regimes, one beach used twice, one door and one jar. The foreign law is "the dimmest thing goes next." You learn it by dying in the dark, then use it at home to delete a door nothing can open.

## Part 1: Five ways this fails

**1. Too abstract to read in first person.** "Dissipation" is not something you can see.
*Fix:* each law gets one visible quantity. Here it is brightness. If a law can't be shown by objects in a silent ten-second clip, it is not in the game.

**2. Guessing by dying becomes trial and error.** If the player can't say what they did differently, a death is only a reload.
*Fix:* the law kills objects before it kills you, on a steady beat, so an attentive player can solve it without dying. Each death replays the last eight seconds as a tape rewind.

**3. Thermodynamic selection is invisible.** Without help, it is just "red zone hurts."
*Fix:* make it literal selection. Everything in the area is ranked, and on every beat the lowest-ranked thing is removed.

**4. Scope.** Interacting laws, territory and many levels won't fit in a night.
*Fix:* two laws that are opposites, one shared piece of geometry, one combined puzzle. No territory layer, menu or save.

**5. Horror and puzzle-solving fight.** Fear says run, puzzles say stand and think.
*Fix:* make the frightening act and the solving act the same act (here, switching on your light). The creature is never fully seen before the last minute.

## Part 2: The slice

### The laws

**Home, tape look: what shows itself is taken.** Home keeps what is dark and quiet. If your flashlight is on within reach of the water for three seconds, a tentacle takes you. After one second the surf goes silent and something surfaces: that is the warning. Dusk is bright enough to walk without the light.

**The Burn, blacklight look: the dimmest thing goes next.** The Burn keeps what gives off the most. Every 16 beats of the 122 BPM track (about 7.9 seconds) the dimmest object in the area is erased. The last four beats are a rising swell, so the moment is always audible. Brightness is checked only at that moment.

| Brightness | Things |
| --- | --- |
| 0 | dead gull, bucket |
| 1 | you, flashlight off |
| 2 | guttering lanterns; the lighthouse door, with a faint glow behind its porthole |
| 3 | you, flashlight on |
| 4 | burning coral |

Ground and walls are never ranked.

The habit that keeps you alive at home kills you in the Burn.

**The carried law: a lidded jar of burning coral.** Closed, it does nothing. Open, the Burn applies within about four metres of you, anywhere.

### Ten minutes, beat by beat

**0:00, the beach.** Tape look, rain, dusk. A lighthouse ahead, a red shimmer further along the shore. Controls: move, look, flashlight, use.

**0:45, home's law shown.** A lit lantern bobs offshore. The surf stops. Something pulls it under.

**2:00, the door.** Rusted, no keyhole, handle dead. Amber light behind the porthole. A wet shape slides across the glass.

**3:00, crossing.** Sound drops out as you pass through. It is the same beach, in red and purple. Close by are a dead gull, a bucket and four lanterns. A jar of burning coral sits at the far end.

**3:15, first death.** Most players arrive dark. Swell: the gull goes. Swell: the bucket goes. Swell: you go.

**3:45, the rewind.** The tape replays it: gull, bucket, you. You restart outside the border with the Burn's objects restored.

**4:00 to 6:00, cracking it.** Light on, the lanterns go before you do. But the lanterns are also your clock: gull, bucket and four lanterns give six safe beats, and on the seventh you are the dimmest thing left. That is about 55 seconds to fetch the jar and leave. Dawdling teaches that *bright enough* is only ever relative.

**6:30, home again.** The jar's red glow leaks through your fingers. Tentacle marks cross your old path.

**7:00, the impossible thing.** Open the jar at the door. The door is a 2. In the dark you are a 1, so you go first. With the light on you are a 3, but the steps are within reach of the water, and three seconds of light gets you taken. Solution: stand in the dark through the count, light on for the final swell (two seconds), light off. The door is erased. Dying here restarts you at the steps with the jar.

This proves the game: two laws, learned separately, combine into something neither suggests.

**8:30, the lens chamber.** Flooded, silent. The visitor is wrapped around the dead lens, dark and motionless. It should be the dimmest thing here. The way out behind you has filled with water. All you can do is open the jar.

**9:15, the turn.** Swell. It does not go. It lights up, sucker by sucker, and the lens lights with it. It adapted. The rule still holds, and now the dimmest thing is you. The beam sweeps out and the beach turns red behind it.

**9:45, end.** Your light flickers. Swell. Cut to tape static, then the title. You expanded a regime. It was not yours.

### How the player knows what killed them

| | Home death | Burn death |
| --- | --- | --- |
| Warning | surf goes silent, a shape surfaces | four-beat swell, object edges fray |
| Moment | violent sideways yank, loud, black water | no impact; hands dim and crumble like ash, sound thins to nothing |
| Rewind shows | your beam on the water, then the reach | objects going in order, then you |

If testers still miss it after three deaths, the lanterns visibly flare when your light switches on. No text hints.

### Done checklist

- [ ] Opens from a public link in desktop Chrome, with no install.
- [ ] Start to ending is playable without a developer explaining anything.
- [ ] Crossing changes look, sound and law together.
- [ ] Both deaths work, look different, and return control within four seconds.
- [ ] The beat, the swell and the erasure are in sync.
- [ ] The door can be erased by the light-timing solution and in no other way.
- [ ] No state traps the player: every death restores a solvable setup.
- [ ] Someone who has never seen it can say the Burn's law in their own words after at most four deaths.
- [ ] They flinch at least once.

## Part 3: Build plan

### Approach

**Use Three.js with simple geometry, not 2D panoramas.** The puzzle depends on distance to the water, a light you aim and objects vanishing around you.

- Keep a copy of the library in the repo and use plain browser modules, no build step. Publish on a static host such as GitHub Pages. Check in the first hour that the repo's plan and visibility allow it.
- Render at low resolution and scale up, with grain, rain, vignette and heavy fog. This is the art style, and it hides simple shapes.
- The mood-board stills are single camera angles, so they can't be walked through. Use them as distant backdrops, cropped surface textures (door, wall, suckers), and full-screen flashes during deaths and the ending. They are 2 to 3 MB each: make smaller copies.
- The Burn is the same beach model, recoloured.
- The visitor is a few tapered, bending tubes with sucker discs, seen in pieces.

### Who owns what

| Side A (Klett, lead): rules and places | Side B (Judge): look, sound, creature |
| --- | --- |
| `src/core/` start-up, main loop, shared state | `src/look/` tape and blacklight looks, shimmer, rain |
| `src/player/` movement, flashlight, jar | `src/creature/` tentacles, visitor |
| `src/laws/` home law, Burn law, the ranking | `src/audio/` beat clock, swell, surf, deaths |
| `src/levels/` beach, door, chamber, object positions | `src/tape/` rewind, static, title, ending |
| `index.html` | `assets/` resized images and sounds |

One shared file, `CONTRACT.md`, is written together in the first 30 minutes and changed only by agreement. It lists shared state (player position, light, jar, regime, each object's brightness) and named events (beat, swell, object erased, player died and why, regime changed, door erased, ending).

Side A announces events and Side B reacts to them. Neither edits the other's folders. Side B's audio clock is the single source of the beat; until it exists, Side A uses a plain timer with the same event name.

### Hour by hour

| Hour | Side A | Side B | Must be true at the end |
| --- | --- | --- | --- |
| 1 | Contract, then walkable grey-box beach with flashlight | Contract, publish an empty page, resize images, tape look on a test scene | Public link works; you can walk |
| 2 | Burn law with coloured cubes, death and restart | Beat clock and swell, blacklight look | **The law is learnable with cubes** |
| 3 | Border crossing, jar, home law | Shimmer, one tentacle, both death effects | Both laws kill you |
| 4 | Door puzzle, reset rules | Rewind, surf, rain, wall and door textures | Playable from beach to erased door |
| 5 | Chamber, ending trigger | Visitor, lens lighting up, ending | Playable start to finish |
| 6 | Watch a new player, tune timings | Watch the same player, fix sound and darkness | Checklist passed, no new features |

**Hour 2 is the go or no-go.** If someone can't work out the law from cubes and a beat, art won't save it. Change the law then, not at hour five.

### What to cut, in order

1. Tentacle marks on the sand, shape behind the porthole.
2. The walkable chamber: replace it with the visitor stills, cut to the beat, when you step through the doorway.
3. The true rewind: replace it with a freeze on the last frame and a list of silhouettes going out in order.
4. The animated tentacle: replace it with silence, a camera yank and black.
5. Rain and lens droplets.

**Never cut:** the beat, objects dying before you do, the door puzzle, or sound.

### Leave for later

Territory, more regimes, viewfinder truth, single-room levels, carrying several laws. Each new regime can reuse the ranking with a different measure: stillest, most watched, most repeated.
