# AXIOM / The rules right now, and a level plan

Written from the code on main at 22:30 on 21 Dec 2026. Part 1 describes what exists. Parts 2 and 3 are proposals.

## 1. How the game plays today

**The idea in one paragraph.** You are filming a field recording on a small island. The island is split into regions, and each region has two hidden rules: a rule for how signals combine, and a rule for what is allowed to persist. You carry a signal across the borders ("seams") to repair things, and you die ("END OF TAPE") when you break a region's survival rule for too long. Each death is a new take from the beach; what you learned stays in your recordings (Tab).

### Level 01, Low Water (Enter Island)

Goal: switch on two relays, then stand at the lighthouse door until the beacon lights.

| Region | Where | Signal rule (press F) | Survival rule | Gravity |
| --- | --- | --- | --- | --- |
| The strand | South beach, z > 7. You start here | Adds one, wraps at 4: 0, 1, 2, 3, 0 | Safe | Normal |
| The tower | North-east, around the lighthouse | Equal pulses cancel: 0 and 1 flip, 2 and 3 flip | Keep moving. Standing still erases you | Low |
| The fen | North-west, x < -9 | Kept once: 0 becomes 1, 2 becomes 3, then it sticks | Keep still. Moving erases you | High |

- **Signal.** One number from 0 to 3, shown bottom left. F pulses it using the region's rule. R clears it.
- **Seams.** Crossing a seam translates the signal into the closest equivalent in the new region's arithmetic. Strand to tower swaps 2 and 3.
- **Relays.** The Fen relay and the Tower relay each accept signal 3 (press E beside them). You cannot make 3 from 0 inside the tower at all, and in the fen you can only reach 1 from 0, so the route across the seams matters.
- **Exposure.** Breaking a survival rule fills the screen with static. About 3.6 seconds of it ends the take. Obeying the rule drains it twice as fast, so you cross the fen in short bursts and the tower without stopping.
- **Borrowed laws.** Each relay lends you the other region's law: after the Fen relay, hold C to stand still in the tower; after the Tower relay, hold C to move in the fen.
- **The door.** With both relays on, press E at the lighthouse door and hold still for five seconds. The door is in the tower, where stillness kills, so you need the borrowed stillness.
- **Probes.** Q throws a probe carrying your signal. It shows the translation when it crosses a seam, and it dies by the same survival rule you do, so it is a scout.

### Level 02, The Burn

A red seam opens west of the lighthouse. Inside it, on every sixteenth beat of the music, the dimmest visible thing is erased, in order, and eventually that is you. You fetch a jar of burning coral, carry it to the lighthouse door, and open it there to erase the door, flashing your light at the right moment. Dying rewinds the tape.

### The horror layer (branch `horror`, not yet on main)

Runs on top of Level 01: nightfall over the first 90 seconds, a camcorder overlay and dread audio, out-of-place objects and between-take anomalies, and three hunters (the Waver, the Bathers, the Usher). The hunters' exact rules will be added here once they have been play-tested. See `18-handoff-horror-layer.md`.

## 2. What is unclear to a new player, and fixes

| Problem | Fix |
| --- | --- |
| Nothing says what the signal is for until you reach a relay | First relay visible from spawn, already showing "needs 3" as three lit bars, not text |
| The survival rules are learned only by dying, with a one-line clue | Let the probe teach it first: a thrown probe visibly shrinks and dies when it stops in the tower |
| "Hold C" is told to you in text | The relay hums the borrowed law; the HUD shows a held-breath icon only while C works |
| The goal after the relays is easy to miss | The beacon pulses in time with the door once both are on |
| No reason to fear anything in level 01 | The horror layer, plus hunters that obey the same survival rules as you |

## 3. Level plan

**Decided 21 Dec, 22:40: one continuous island, no level select.** The table below is the order in which regions open on that one island, not a menu. The island should still feel small; depth comes from stretched space (walking toward some places takes longer than walking away, built in `horror/space.js` on the `horror` branch) and from interiors, not from more land.

Each stage opens a new region with one signal rule, one survival rule, and one hunter that embodies the survival rule.

| # | Level | Region added | Survival rule | Hunter | What you carry out |
| --- | --- | --- | --- | --- | --- |
| 01 | Low Water | Strand, tower, fen | Move / keep still | The Waver, far off | Borrowed stillness and motion |
| 02 | The Burn | The Burn, west | The dimmest is erased on the beat | The Drowned | The coral jar |
| 03 | Witness Cove | New land east of x = 34 | Only what is watched persists | The Bathers | The camcorder as a tool: what you film stays |
| 04 | The Causeway | Tidal spit to the south-west | Only what repeats persists | Your past self | The bell: an action done three times becomes permanent |
| 05 | The Lens | Inside the lighthouse | All of the above, one per floor | The visitor | Nothing. You stay |

Level 05 is where the earlier laws are used against each other, so "level 10 needs level 2" happens on the stairs.

### Map expansion, in order

1. **Witness Cove first.** The Bathers only need an in-view check, so it is the cheapest new region. See `16-larger-map.md` for coordinates.
2. Code that must change for any fourth region, all in files Klett's side owns: `ground()` in `island.js` sinks into the sea past radius 32; `zone()`, `exposure()` and the probe bounce table in `laws.mjs` assume three regions; `laws.test.mjs` checks them.
3. A radio mast visible from everywhere, so a larger island stays readable.

## 4. Decisions for the two of you

- Should hunters obey the survival rules (stare at a stillness hunter in the tower and it is erased)? The research says yes.
- Who extends `ground()` and `zone()` for Witness Cove?
