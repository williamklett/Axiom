# 21. Lore bible

For the team only. The game never states any of this. It extends fiction C in doc 05.

## (a) The one logic

**Nothing here stays by itself. Everything has to be kept, and each piece of ground keeps by a different habit.**

- **Laws.** The tower ground keeps what moves. The fen keeps what is still. The strand, home, keeps what comes back: adding there wraps round to where it began.
- **Seams.** Where two habits meet, a thing is kept twice, differently. That is why a signal is rewritten on crossing.
- **The lighthouse.** It was never for ships. Its beam returned to every place at the same interval, so everything on the island "came back" and home's habit held everywhere. When it failed, the island fell into patches.
- **Unwatched change.** Being looked at is the weakest kind of keeping, and it works anywhere. Look away and a thing is decided again: trees, litter, horizon, tower.
- **The tape.** It moves, it rests, it is watched and it repeats, so every habit keeps it. Its carrier is not kept. The tape goes on and someone new picks it up at the tideline. That is a take.
- **Hunters.** Each is what a habit leaves after keeping one thing too long.
- **The sea.** It holds whatever was let go, and returns it sorted by use, without knowing the meaning. So shoes come back in a ring, chairs in a row, dry washing on a line.
- **The city.** That is where the tape is watched. The Sounder checks how many steps there are, the Census checks who is left, and the observation room plays you back. The windows go out when the watchers look down.

## (b) Everything, in the logic

| Element | What it is | Rule a player can infer | Hint in the world |
|---|---|---|---|
| Waver | Kept by spending itself as light; takes the dark | Light its face; never go dark near it | Steam, ash, an empty raincoat hook |
| Bathers | Kept only between looks | Hold their gaze and they are released | Eyes closing one by one |
| Usher | Kept by certainty; stands where you are sure to be | Be sure, then change your mind | Knocks that count your steps |
| Runner | Belongs to no patch, so obeys whichever it is on | Use the ground against it | Cannot stop at the tower, lurches in the fen |
| Far figure | Kept by resembling you, at a distance | It is harmless; it cannot arrive | Glides level with you |
| Sea thing | Keeps whatever shows itself to the sea | No torch on water; run inland | Gulls face it |
| Trees | Kept by turned backs | Look up and they hold | Creaking, lean |
| Steps behind you | An earlier take still playing | Turn and it stops | One footfall too many |
| Sounder | City instrument: measures steps | It hears walking | A trumpet on a cable |
| Census, observation room | City instrument: counts who is kept | You are on the wrong side of the glass | Empty garments; your own footage |
| The Head | Patch that keeps what faces the sea | Face the water | Pale stone faces |
| The Bowl | Patch that keeps the dark | Torch off below the rim | 34 dead lanterns |
| Long Dune | Patch that keeps what is low | Stay off the skyline | Posts cut level |
| East Knolls | Patch that keeps the undecided | Alternate walking and resting | Pulse every 3 s |
| Odd pockets | Scraps of patches too small to have a law | Watch the rain first | Rain falling wrongly |
| Pits | Ground nobody kept; one hole with many mouths | Things dropped come out elsewhere | Splash before the pebble |
| Shack | A roof is its own small patch | Shelter; torch allowed | 112 tallies plus one per take |
| Trawler | Carried the lens; the sea returned it uphill | The hold hides you | Anchor chain running into dry sand |
| Mast | The island's voice to the city | Wants a value neither side has | Wires hush when you stop |
| Walls | The first keepers' house | One stone moves between takes | White stone |
| Causeway, islet | The old way out; its camera is the city's nearest eye | Cross at low water; looking costs time | Bell before the tide; someone standing where you began |
| The Stack | The city itself, laid over the island | It is another keeping: a signal taken there comes back mirrored | You see both at once |
| White stone where you died | The island keeping its place for you | Safe beside it, once | It was not there before |
| Slipway | Where relief keepers landed | Boat hides you | An oar too long |
| Stakes | A tally of ground still kept | One more per take | A pale new post |
| Well | The mouth that remembers | Lower something that listens | Lid scratched from below |
| Washing, cairns | Returned by use; one heap per lost carrier | Dry in rain; silence is a marker | New cairn each take |
| Shoes, chairs, coats, table, bed, wardrobe | Returned by the sea | Each counts something | One pair per take; one candle per relay |
| Swing | Never at rest, never gone: home's habit | Noise hides you | Creaks faster when hunted |
| Telephone, television, mirror, bicycle, vending machine, refrigerator | Machines still attending | They report what you missed | Late footsteps; one stroke per change |
| Photographer, eyes in cloud and tree | Something keeping you by looking | None. Never explain | Prints, nearer each time |
| Weird events | The island deciding again behind you | Look away, look back | Tower gone, light still there |
| Growing lighthouse | The one thing the city never stops watching | It is worse the longer you take | Taller each time you turn |
| Relays | Two patches agreeing on one number | Borrow the other law | Both want 3 |
| Bell, lens, tape, mast errands | The keeper's four duties: call, look, listen, answer | Three make a light | Shack tallies, voice on the tape |
| Recovery crew | Those sent for the tape before you | They lie where they stopped | Prone bodies |
| The Burn | The same evening with nothing coming back | Whatever is dimmest goes | Every 16 beats |

### Contradictions, and the smallest fix

1. **The game states its rules.** "PUT THE LIGHT ON IT", "Turn on six", "The torch would have stopped it" break "never told". *Fix, entities.js:* show the first two only after two deaths to that hunter; before that "It has stopped waving." and "It is counting." Shorten the kill line to "It takes whatever is dark."
2. **Relay clues** name a key and a place outright. *Fix, island.js:* "It lends you the other side. Hold C."
3. **Bathers** move while unwatched, but older notes say only the observed persists. *Fix:* use the table's reading; no code change.
4. **The tower grows unwatched** while other things decay. *Fix:* the city watches it when you do not. Optionally stop growth while `lampFailed` (living.js).
5. **"Low Water complete"** appears just before the lamp fails. *Fix, island.js:* "Beacon online".
6. **After the ending, hunters stand down for good,** though the lamp is held only by your staying. *Fix, missions.js:* walking on should clear `won` as well, or start a new take.
7. **Light kills in the Bowl but saves from the Waver.** Two patches, so consistent, but the Waver can follow you in and force a loss. *Fix, entities.js:* it stops at the rim.
8. **places.js calls the causeway scenery;** terrain.js now makes it walkable. *Fix:* correct the comment.
9. **Sounder and Census never touch the errands.** See mechanics 1 and 2.
10. **The recovery crew is never mentioned.** *Fix:* one taped line at the trawler, later.

## (c) The keepers

1. **Before the light.** People lived in the walls and learned each patch by losing someone to it.
2. **The light.** It was built to make the island one place. For decades nothing moved unseen.
3. **The bathers' summer.** A century ago, one night without a lamp. Nine went in and were not watched.
4. **The survey.** Pegs, stakes and mast: an attempt to measure what the ground does. The numbers did not agree.
5. **The last keeper** cut one tally each morning, then found marks they had not cut. They began recording so something would remember.
6. **The failure.** The lamp went out at 02.10. The trawler bringing a new lens was found uphill.
7. **The recovery crew** came for the tape. It left with none of them.
8. **You.** Relief keeper, 21 December 1998, finding a camcorder already running.

## (d) Three endings

1. **The lamp holds (exists).** Three duties done, you stand still in the light. A light needs something that always returns, and that is now you. The island is one place again. The camera at the tideline is still recording, so somebody will come.
2. **Leave it running.** With all four done, carry the camcorder to the well or across the causeway and put it down for good. No tape, so no next take. The HUD goes, the hunters lose interest, dawn comes, and nothing you learned is kept.
3. **The count comes out.** Repair the mast, ring the bell beneath it and stand still when the wires come down. The Census counts correctly for the first time and takes you across. You are at the monitors. On the screen someone small finds a camcorder, and you reach out to help.

## (e) Twenty fragments

Built in `Axiom-horror/horror/lore.js`. Read by looking from within 2 m. Six are conditional and arrive unseen.

| # | Place, object | Text | Hints at | Appears |
|---|---|---|---|---|
| 1 | Shack, page | Lamp out from 02.10. By 02.40 there were trees on the path. Nobody saw one move. | Trees move unwatched | always |
| 2 | Shack, plank | I cut one mark. I have the knife, and I cut one mark. | A tally per take | always |
| 3 | Shack, jar | LAMP OIL. Not to be opened this side of the rim. Ask the lanterns. | No light in the Bowl | always |
| 4 | Bowl rim, tape | We went down for him with lanterns. The last of us forgot hers, and walked out the other side. | Dark is safe there | two deaths in the Bowl |
| 5 | Slipway, page | Gulls all facing one patch of water, 19.40. Left the nets there and walked uphill. | Gulls find the sea thing | always |
| 6 | Slipway, board | Shone the lamp on the water to see what it was. It came to see what we were. | Torch draws it | always |
| 7 | Slipway, tape | Rang for the boat. They came from inland. | Bell calls hunters | first bell |
| 8 | Trawler, tape | HOLD, 11 MIN. It walks the deck. It stops at the hatch. It walks the deck. | The hold hides you | always |
| 9 | Tower, page | It ran exactly as well as the ground let it. Up here it could not stop. Neither could I. | Runner obeys the ground | first hunt survived |
| 10 | Well, tape | Dropped a bag of nails in. Heard them land outside, a long way behind me. | Pits connect | always |
| 11 | Well, page | With the light gone, lower something that listens. It comes up having heard. | The tape errand | lamp failed |
| 12 | Mast, jar | FUSES. Tried it with one. Tried it with three. It wants what neither side has. | Mast wants 2 | always |
| 13 | Causeway, page | The chair out there is closer. That is the second time I have been lost. | Chair moves per take | always |
| 14 | Cairns, board | One heap for each of us. I built none of them and I recognise my hands. | A cairn per take | fourth take |
| 15 | Washing, page | Five coats on the other line at noon. Four now. Whoever is waving, do not wave. | Empty hook: Waver is out | always |
| 16 | Stakes, board | Drove the last post Tuesday. There is one past it, still pale. | A post per take | always |
| 17 | Walls, page | The white stone has moved again. I watched it all night and it did not. It waits until I am new. | Moves between takes | always |
| 18 | The Head, page | The stones up here have faces. Not one looks at the lighthouse. We thought that was rude, at first. | Face the sea | always |
| 19 | Long Dune, board | Every post on the ridge is cut to one height. I measured it against myself. | Stay below the skyline | two deaths on the Dune |
| 20 | East Knolls, tape | Sat, and it came. Walked, and it came. The one who crossed could never settle on either. | Alternate | always |

**Effect.** With all three shack fragments found, every later take opens with 80 quiet seconds instead of 60. The game does not announce it. In the logic, a place whose record is complete is better kept.

## (f) Ten mechanics

1. **False count.** Stand on a cairn, where sound dies, and the Sounder counts one step too few and leaves. *Sounder + cairns; sounder.mjs owner.*
2. **Stand in line.** Enter the Census crowd and hold still and any hunter on stage loses you. *Census + hunters; census.mjs, chase.js.*
3. **Lure to the wrong ground.** Ring the bell in the tower patch and the Runner overshoots; ring it in the fen and it can only lurch. Links.js already frays hunters that break a law; this adds the bait. *Bell + Runner + laws; links.js.*
4. **Post by pit.** Throw a probe down one pit and it leaves another, its signal rewritten by the ground there: a second way to make the mast's 2. *Pits + probe + mast; links.js, with an island.js hook.*
5. **Bathers as lamps.** While all nine watch you, nothing unwatched near you changes and trees hold. *Bathers + trees; entities.js, living.js.*
6. **Glass shows them.** While you carry the lens, hunters show through fog as a glow. Looking through it strains the glass as running does. *Lens errand + fog + hunters; missions.js, links.js.*
7. **Coat on the hook.** Hang the wet raincoat back and the Waver stays away for the rest of the take. *Raincoats + Waver; anomalies.js, entities.js.*
8. **Photographs keep.** What is in a print cannot change until you leave the area, so stand where you want the path kept. *Photographer + shifting ground; anomalies.js, living.js.*
9. **Sit in the chair.** Once the islet chair is near enough, sitting shows your last death from the city's side, hunter included. *Causeway + observation room + tape; islet.js.*
10. **Duties make home.** Each finished errand turns the ground round its site into strand: no erasure, and signals add. The map heals as you work. *Errands + laws + seams; missions.js, with an island.js zone hook.*

Build 3, 7 and 10 first. The first two reward what players already do; the last makes progress visible.
