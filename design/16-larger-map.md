# 16 / A larger map

Coordinates are (x, z) in the game's metres. **East is +x, north is −z.**

## The map now (from `island.js` and `laws.mjs`)

- Terrain is a 124 × 124 m mesh (±62). The walkable land (height above 0.04) is about 5,500 m², before rocks and trees, spanning roughly x −34 to 44, z −50 to 48. The player cannot enter the sea.
- **Regions:** Strand (z > 7, safe, gravity 16), Fen (x < −9, z ≤ 7: moving kills, gravity 25), Tower ground (x ≥ −9, z ≤ 7: standing still kills, gravity 5). Death takes 3.6 s of exposure.
- **Seams:** spray along z = 7 (x −42 to 42) and along x = −9 (z 7 to −46).
- **Landmarks:** start (0, 32); lighthouse (6, −16) on a low dune, door at (6, −12); Fen relay (−22, −3); Tower relay (17, 0). Rocks, bare trees and grass are scattered. A cleared path runs from the start to the lighthouse.
- **The player can:** walk, run, jump, use the torch, pulse (F), throw a probe (Q), reset (R), borrow a learned law (hold C), read recordings (Tab). Tune both relays to 3, then stand still 5 s at the door. The gallery is reached only by winning.
- **Burn mode (`#burn`)** reuses the island: red region x < −9, z < 7; coral jar (−26, −8); lamps around (−19, −1).

## The expanded island

About 13,500 m² walkable (≈2.5×), x −75 to 75, z −90 to 60. Existing coordinates do not move.

```
                                N (−z)
 z−90                  [SEA CAVE]
                 COLD REACH            |      RING HEAD
 z−70            ice house             |   mast . . bell chapel
 z−50 --------------------------------+. . . . . . . . . . . . . .  x=22, z−34
                      :                                |
          FEN         :          TOWER GROUND          |   WITNESS COVE
 W    boathouse  trawler        LIGHTHOUSE  figures    |                    E
 (−x) pool       Fen relay :        Tower relay        |   BATHERS (in surf) (+x)
 z+7  ================:================================+=================
      DROWNED FLATS  |               THE STRAND
 z+25 cottage ~~causeway~~           start, wrack line, Mended
 z+40 [SECOND LIGHT]
      x−70        x−30     x−9           x6            x34            x70
                                S (+z)
```

| # | Region | Law (from 01-regimes) | Bounds, tested in this order |
|---|---|---|---|
| 1 | Drowned Flats (new) | Inside: the open sky takes you | z > 7 and x < −30 |
| 2 | Strand | Home, safe | z > 7 |
| 3 | Cold Reach (new) | Cold: heat marks you | z < −50 and x ≤ 22 |
| 4 | Ring Head (new) | Ring: sound stays | z < −34 and x > 22 |
| 5 | Witness Cove (new) | Witness: unseen things go | x > 34 |
| 6 | Fen | as now | x < −9 |
| 7 | Tower ground | as now | everything else |

Each new region needs a pulse operation and a bounce value so relays and probes keep working.

## Landmarks

1. **Lighthouse** (6, −16). Unchanged; the gallery opens as a lookout.
2. **Fen relay** (−22, −3).
3. **Tower relay** (17, 0).
4. **Wrecked trawler** (−9, −28). Lies across the seam: bow in the Fen, stern on Tower ground. Walking its length changes the law inside one room.
5. **Still pool** (−28, −18). Your reflection lags.
6. **Boathouse** (−32, −34). A yellow raincoat on a hook.
7. **Field of standing figures** (26, −28). About 40 weathered posts, roughly human. One is sometimes not a post.
8. **Bathers** (62, −8). Nine figures waist-deep, facing in.
9. **Upturned boat** (37, 9) and its twin (31, 4). Identical hides either side of two seams.
10. **Radio mast** (44, −40). Tall with a red lamp: the compass for the north-east.
11. **Bell chapel** (60, −55). Roofless, one bell.
12. **Ice house** (10, −68). Half buried, black doorway.
13. **Sea cave** (−4, −84). Built as a rock roof over flat ground, since the terrain cannot overhang.
14. **Keeper's cottage** (−50, 16). Door and shutters that close. A chair faces the wall.
15. **Tidal causeway and second light** (−38, 28) to the islet (−66, 42). The causeway floods on a visible cycle: wet stones, then ankle water, then gone.

## Critical path

1. **Act 1, as now:** both relays, then the beacon.
2. **The sweep** now shows a second light, dark, to the south-west.
3. **Act 2:** fetch its lens from the sea cave (north through Cold) and its power cell from the mast (north-east through Witness and Ring). Either order.
4. **Act 3:** carry both across the flats and over the causeway at low water.

## Loops and shortcuts

- **Home loop (open at start):** strand → Fen → trawler → Tower → strand.
- **East loop:** Tower relay → cove → chapel → mast → figures → lighthouse. *Shortcut:* at the mast, drop a stay-cable that fells a driftwood bridge from the figures field into the cove.
- **North loop:** lighthouse → ice house → cave → boathouse → trawler. *Shortcut:* kick out the trawler's hull plate from the north side.
- **West loop:** boathouse → cottage → causeway → strand. *Shortcut:* lower a boardwalk from the cottage to the Fen relay.
- **Cave chimney:** once the lens is taken, a one-way slide from the cave to the ice house.

## Seeing it long before it arrives

- **The lantern gallery.** From about 19 m up you watch the Waver jogging from the far beach, waving. Is that a person?
- **The causeway.** 40 m of flat stones with water both sides. The Mantle leaves the islet as you start across. It is slow, and the tide is not.

Also useful: from the trawler's deck you can see the Drowned's straight wake coming across the Reach.

## Hides that betray you

| Hide | Safe under | Deadly under |
|---|---|---|
| Trawler hold | Fen: lie still until it passes | Tower: the same stillness, two steps aft |
| Keeper's cottage, door shut | Inside: the mist stops | Witness (twin hut in the cove): unwatched, you vanish |
| Black water in the ice house, torch off | Cold: too cold to interest the Drowned | Tower: motionless, you die |
| Sea cave niche | Cold: thick walls, no heat seen | Ring (matching niche under the chapel): your heartbeat builds and calls |
| Upturned boat | Strand: simply safe | Its twin, across the seam: you learn not to trust shapes |

Teach the safe version first, then show the same silhouette elsewhere.

## Where each enemy lives

| Enemy | Home | Note |
|---|---|---|
| Waver | Tower ground, far north beach | Burn mode: the western red region |
| Bathers | Witness Cove (62, −8) | They never leave |
| Drowned | Cold Reach, ice house | May cross the seam toward the warmest thing |
| Held Note | Bell chapel | Comes down to sound |
| Mantle | Drowned Flats | Carries you over open ground |
| Remainder | Keeper's cottage | The chair: your shelter has a tenant |
| Coat | Boathouse | Lets you cross bare rock |
| Second Operator | Still pool | Follows from then on |
| Greeter | Lighthouse door, after Act 1 | Home has changed |
| Usher | Figures field | Stands among the posts, always ahead |
| Mended | Strand wrack line | Takes from your deaths |

## Build tonight: Witness Cove and three landmarks

1. **The cove** (x > 34, −34 < z < 7): a new lobe of land from x 34 to 68, the seam, and one law.
2. **The Bathers** (62, −8). Cheapest enemy with no chase: flat cut-outs and an in-view check.
3. **The radio mast** (44, −30, moved south to sit inside tonight's land). Visible everywhere, so the map reads as bigger immediately.
4. **The upturned boat pair** (37, 2) and (31, 2), either side of the new x = 34 seam.

The relays and beacon can stay as they are; put one optional reward under the mast. Before building, note:

- `ground()` sinks toward the sea past radius 32, so new land must be added as a raised lobe (take the higher of the old height and the lobe).
- `zone()`, the bounce list, `exposure()` and `laws.test.mjs` assume three regions.
- Scatter new props with a second random seed, or the existing rocks and trees will move.
- Check Burn mode afterwards; it shares the terrain.

## Keeping the frame rate up

- **Fog is the draw distance.** Keep density 0.014 outdoors: shapes stay readable to about 60 m and are mostly gone by 120 m. Hide any group more than about 110 m away. Only the mast lamp and the lights need to show farther, as sprites.
- **Terrain:** grow to about 190 m, but with 1 m cells instead of 0.5 m. That is fewer triangles than now. Coarsen the sea grid too.
- **Instance** posts, rocks, causeway stones, grass clumps and Bathers: one shape, many copies.
- **Merge** other static geometry per region, not island-wide, so off-screen regions are skipped.
- **Simple shapes:** 6 to 8 sided cylinders for new props (the current helper uses 32).
- **No new real lights** where a glowing material or sprite will do; each point light costs on every lit surface.
- **Shadows:** keep the single baked update. Enlarging its box to cover everything blurs it, so let far regions go without, or give enemies a dark blob underfoot.
- **Run enemy logic** only for the player's region and its neighbours.

Measure on the weakest laptop with the camera at the gallery, the worst case.
