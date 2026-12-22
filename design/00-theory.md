# AXIOM / Theory of the game

Status: working notes from the first design conversation (21 Dec 2026). No code exists yet. This file records what we talked through, which ideas are winning, and what is still open. The other files in `design/` are explorations that branch from it.

## One-line pitch

A first-person browser horror game where you cross shimmering borders into regions whose laws of physics are different, die until you work out the law, and carry what you learn back out.

## What is dominating right now

1. **Regimes behind borders.** The world is divided by borders that look like a shimmer. Each side is a regime with its own laws. Crossing is the core verb. (Inspirations: Greg Egan's "Luminous", where two incompatible arithmetics share a border and each side can push it; the Shimmer in "Annihilation".)
2. **Guess the axiom.** Nothing tells you the law of a new regime. You learn it from what kills you. Each death is a clue. Laws can be arbitrary, but the good ones have unexpected consequences that you only see later.
3. **Each regime has a thermodynamic selection criterion.** A regime is not only a rule about objects; it is a rule about what gets to persist. One regime keeps whatever dissipates the most energy, another keeps whatever is observed, another whatever is coldest, stillest, most repeated. You are a thing that persists under your home criterion, and under a foreign one you are selected against. This is the reason to care about the border: your criterion has to hold somewhere, or you stop existing.
4. **Laws are tools you carry.** A cracked law becomes something you can use elsewhere. Level 10 is solved by going back to level 2 and exploiting its axiom. The power-ups are physics.
5. **Horror first.** The tone is the cheap, grungy, wrong-feeling Japanese indie horror game: found footage, a mundane space, and one thing that does not belong to an extreme degree. Terrifying, not cute.
6. **Sensual-grotesque creature aesthetic.** Tentacles, wet surfaces, iridescence, pearl-like suckers. Sensual in shape and light only; the game is not sexual in content.

## Setting, from the mood board

See `README.md` and `scenes/`. A beach at dusk, a lighthouse with a rusted porthole door, a flooded lens chamber with spiral stairs, and a visitor: a huge jellyfish-octopus thing. Three looks exist for the same four scenes:

- **Tape** (current direction): camcorder, rain on the lens, a flashlight that reaches a few feet.
- **Daylight:** golden, pink coral, rainbow refractions. Beautiful and wrong.
- **Blacklight:** red and purple glow, the creature filling the tower.

A natural reading: the three looks are three regimes of the same place.

## Ideas considered, in order

| Idea | Where it came from | Standing |
| --- | --- | --- |
| Anomaly spotting: walk a repeating space, turn back if something is off | Subway-anomaly horror games | Kept as a supporting mechanic: noticing a foreign regime leaking into yours |
| Gatekeeper: decide who or what comes through a door | Document-checking games | Parked. Possible single-room level at the porthole door |
| Water that chases you | Horror shorts | Parked. Fits the beach and flooded chamber |
| Simon Says on a TV while horror happens around you | Home-alone horror shorts | Parked. Possible single-room level |
| Hatchling run to the sea under attack | A turtle's-eye D-Day clip | Parked. Possible ending or bonus |
| "The rules are the anomaly": a posted axiom per floor, spot what breaks it | First axiom twist | Folded into guess-the-axiom |
| One of three posted axioms is a lie | Same | Parked. Good paranoid variant for one level |
| Camcorder viewfinder shows a different truth from your eyes | Same | Open. Strong fit with the tape look |
| Guess the hidden axiom by dying | Judge | **Dominant** |
| Borders between physics regimes, shimmer, Luminous | Klett | **Dominant** |
| Territory war: push your regime's border outward | Klett | Contested. "Why would I want to colonize?" Territory for its own sake is dull |
| Carry laws out as tools, Metroidvania where power-ups are physics | Reply to that objection | **Dominant**, answers "level 10 needs level 2" |
| Thermodynamic selection criterion per regime; expand so you can persist | Klett | **Dominant**, gives the missing incentive for expansion |
| Each law you carry changes you; at the end you are the anomaly | Fable | Open. Candidate ending |
| Controls change when you cross a border: keybinds remap and you relearn them, possibly while being chased | Judge | Parked. Judge's own verdict: probably terrible for gameplay, kept so it is not lost. A gentler form might work: one control changes meaning per regime (e.g. "hold still" replaces "run"), taught before any chase |

## Open questions

- **Scope for one night.** A full strategy layer with interacting levels is a lot. What is the smallest slice that shows the idea: one border, two regimes, one cracked law used back home?
- **Expansion versus adaptation.** Do you push your regime outward, adapt yourself to survive the foreign one, or choose? Which is scarier?
- **How a selection criterion feels in first person.** "This regime keeps what dissipates most" has to become something you see, hear and die from in seconds, without text.
- **How the laws combine.** We want unexpected conclusions when two laws meet. Which pairs produce a real surprise?
- **What the visitor is.** Native life of the far regime? The far regime's criterion made flesh? You, later?
- **Where anomaly spotting lives.** Probably as early warning that your home regime is being eaten.
- **Art pipeline.** The mood board is AI-generated stills. How do we get from stills to a walkable first-person browser space tonight?

## Division of work

Klett's side is leading. Judge's side is supporting. Ground rules for the repo are not written yet.
