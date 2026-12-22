# 22 / How everything acts on everything else

Code: `horror/links.js`. It edits nothing else; it reads the scene and `ctx.shared`, and pulls the levers other modules already offer. **Nothing in it kills.**

One principle: **the ground's law applies to everyone.** What erases you erases what follows you. So every place on the island is also a tool, and the player learns it by watching something else break the rule.

Two supports for it: **one thing hunts at a time**, and **the island always tells you whether something is hunting now**.

## a. The matrix

Each cell: *today, before links.js* → **what the world's logic asks for**. ★ marks the 20 most valuable. ✔ is built in links.js; ● existed already or was built by another module; ○ is still open and needs a hook (section d).

### Hunters against the ground

| | Runner | Waver | Usher | Bathers | The sea |
| --- | --- | --- | --- | --- | --- |
| **Tower** (stillness erases) | ● curves, overshoots, never stands | ignores it → ★✔ standing there frays it | ignores it → ✔ same | cannot follow you in ● | out of reach |
| **Fen** (movement erases) | ● lurches only while you move | jogs through → ✔ moving there frays it | glides through → ✔ frays | arrive as usual → ○ should not arrive on fen | out of reach |
| **The Head** (face the sea) | runs inland freely → ✔ facing inland frays it | same → ✔ | same → ✔ | stand behind you, facing inland → ○ they should be the one exception, and turn to the sea | its best view of you |
| **The Bowl** (no light) | only a rock hid you → ★✔ torch off, it loses you | takes the dark → ✔ the dark still hides you from it | ✔ hidden | need you to see them → ○ blind there, both ways | cannot see in |
| **Long Dune** (below the skyline) | runs the crest → ★✔ frays on the crest | ✔ | ✔ | none | waits on its far side |
| **Knolls** (never one thing for 4 s) | runs straight → ★✔ breaks after 4.8 s of one thing | jogs in bouts → ✔ | waits → ✔ frays when still over 4 s | still for minutes → ○ should scatter | none |

### Hunters against places and objects

| | Runner | Waver | Usher | Bathers | The sea |
| --- | --- | --- | --- | --- | --- |
| **Shack, trawler hold, boat** | ● loses you behind a wall | ● gives up | ● leaves | do not care ● | ● sinks |
| **Shack lantern, lit** | none → ○ it should run to the light first | none → ○ drawn to it | none | none | took you at the shack's shore → ★✔ will not strike within 36 m |
| **Pits** | ran over them → ★✔ falls in | runs over → ○ | glides over: right | none | none |
| **Swing** (masks sound) | hid you only behind a rock → ★✔ hides you | ignored it → ✔ hides you | ✔ hides you | none | none |
| **Bell** | ● goes to it | ● turns to it | ignores it → ○ should walk to the ring and wait there | ○ should all face it | ○ should come up where it rang |
| **Bell in the Bowl, or among the cairns** | still called → ★✔ silent, calls nothing | ✔ | ✔ | none | none |
| **Cairns** (silence) | none → ○ cannot hear your steps | none | none | cross freely → ★○ will not cross a line of stones | none |
| **Where you died** | none → ★✔ cannot find you beside the stone, once | ✔ | ✔ | none: they were there | none |
| **Mast lamp** | none → ★✔ steady while it hunts | ✔ | ✔ | ✔ | ✔ |
| **Vending machine, swing tempo** | ● dark, faster | did not react → ✔ agrees now | ✔ | ✔ | ● |
| **Telephone** | rang at random → ★✔ rings before it comes | none | none → ○ a second kind of ring | none | none |
| **Raincoat hook** | none | ● empty while it is out | none | none | none |

### Hunters against each other

| | Waver | Usher | Bathers | The sea | Far figure |
| --- | --- | --- | --- | --- | --- |
| **Runner** | hunted together → ★✔ Waver stands off | ★✔ leaves | ✔ they hold the stage first | overlapped → ★✔ awake sea takes a Runner at its edge | ● never together |
| **Waver** | | ● never together | ● holds back | walked past each other → ○ the sea takes its light | ○ copies its wave |
| **Usher** | | | ● | none | ○ |
| **Sounder** | none | none | none | ○ it should ring for the sea | none |

### Signals, sea, weather and events

| | What happens |
| --- | --- |
| **Relay × mast** | nothing → ★✔ each tuned relay lights a green lamp on the mast, seen from anywhere |
| **Relay × fog** | nothing → ✔ each tuned relay thins the fog by 10% |
| **Lighthouse growth × fog** | nothing → ★✔ as it grows, the fog closes in by up to 50% |
| **Lighthouse growth × stretched space** | nothing → ○ longer as it grows |
| **Tide × causeway** | ★● islet.js: six-minute tide, a bell warns 25 s before it shuts |
| **Sea attention × tide** | separate clocks → ○ an awake sea should shorten low water |
| **No sea (weird) × the sea's hunt** | could be taken by a sea that was not there → ✔ it cannot strike |
| **Birds × shifting ground, Runner** | circled regardless → ★✔ settle round what is about to move, and leave as it does |
| **Any event × a hunt** | ● weird.js waits for calm |
| **Viewer on the islet × hunters, pits** | guessed from the scene → ✔ now given the real lists |
| **Prism carried × the Bowl** | nothing → ★○ its glint counts as light: it breaks the law, and holds the Waver |
| **Photographer × lore** | nothing → ○ the fifth photograph shows where something is |
| **Lore: "hunted" × threat** | ● earned after surviving a fright |

## b. ctx.shared as it really is

| Field | Written by | Read by |
| --- | --- | --- |
| `hides [{x,z,r}]` | places (shack, hold, boat), zones (the dark Bowl), anomalies (wardrobe), **links** (one, travels with the player) | entities, chase, sea; living, weird, anomalies when placing things |
| `threat 0..1` | entities, chase, sea, living, missions (ring), score, anomalies (swing lowers it), **links** (floor of .26 while hunted) | score, ambience, living, weird, anomalies, voices, lore; index decays it by .5 a second |
| `safeUntil` | index (+60 each take), missions, anomalies (+10), weird (+12), lore (+20) | entities, chase, sea, living, zones, **links** |
| `claim / release / onStage` | runner, mirror, sea; **links** for the Usher, Bathers and a charging Waver | chase, sounder, census, weird, ambience, anomalies, voices, islet, **links** |
| `bell {x,z,until}` | missions; **links** ends it early in a silent place | index, entities, chase, lore, **links** |
| `masked` | anomalies (swing) | chase, **links** (passes it on to the others) |
| `lampFailed` | missions | index, lore |
| `lid` | census | index, island, **links** |
| `indoors(x,z)` | places | census, sounder, ambience, sea, lore, index |
| `seaGone 0..1` | weird | **links** |
| `hush 0..1` | ambience **and** voices | nobody |
| `tide {level,open,left,phase}` | islet | nobody |
| `hunters [...]` | **links** | voices, islet, **links** |
| `quiet` | **links** | nobody yet |
| `pits [{x,z,r}]` | **links** | islet |

**The registry.** `ctx.shared.hunters` is one array, refilled every frame, holding only what is in the world now:

```js
{name, x, z, active, state, hunting}
```

`active` means it is there to be seen or heard; `hunting` means it is after you. voices.js and islet.js need that difference: the Waver creaks long before it is dangerous.

| name | states |
| --- | --- |
| `runner` | stand, run, leaving |
| `waver` | wave, follow, wind, charge, point, ash |
| `usher` | walk, wait |
| `bather` (nine entries) | home, near |
| `mirror` | glide |
| `sea` | calm, awake, strike |
| `sounder` | visit |

`ctx.shared.quiet` is true when no entry is hunting and nobody holds the stage.

**Gaps.**
1. entities.js never claims the stage. links.js claims for it, one frame late.
2. `hush` has two writers with different meanings (cairn silence; the far figure). Whichever runs last wins. Split it: `hush` and `dimmed`.
3. Hunter states are inferred from pose, speed and opacity. The modules know them exactly.
4. The sea's attention, the photographer's count, the telephone and the carried prism are private.
5. `anomalies` (a list islet.js can already draw) is written by nobody.

## c. The twelve that are built

| # | Rule | How a player finds it |
| --- | --- | --- |
| 1 **The mast lamp** | Blinks while nothing hunts. Steady red while something does, or while a hunter holds the stage. Threat is held at .26 or more at the same time, so the vending machine is dark and the swing quick for every hunter. | It is the highest light on the island. It stops blinking, and then something comes. |
| 2 **One at a time** | An Usher, a Bather within 22 m, or a Waver winding up or charging claims the stage. While the Runner is out, the Waver and Usher stand off (while it is running, only if one is within 16 m). | The Waver stops following when something else starts. |
| 3 **The telephone** | The Runner gets the stage, the phone rings twice from its booth (-20,-54), and it appears 7 s after the first ring. A rung bell skips this. | "A telephone, a long way off." The second time, they know. |
| 4 **The ground's law** | A hunter breaking a zone's law frays: a spray of points in the zone's colour, widening. Full after 2.5 s (Knolls: .8 s after its 4 s; Tower and Fen, Waver and Usher only: 3.6 s). The Runner then loses you; the others stand off 20 s. Waver and Usher count only within 30 m. | Be chased through the Knolls or along the crest and look back. |
| 5 **Cover** | In the Bowl with the torch off, a Runner within 17 m of the centre loses you. Beside the moving swing, all three do. | Turning the light off is what the Bowl asks for anyway. |
| 6 **Silent places** | A bell rung in the Bowl or within 8 m of the cairns dies at once and calls nothing. It still counts for the errand. | "The bowl kept it." The safe way to do a third of the bell errand. |
| 7 **The lit window** | With the shack lantern lit, the sea will not strike within 36 m of it; the glow flares each time it is refused. Nor will it strike while weird.js has it lying flat. | The window flares while the water pulls back. |
| 8 **Pits** | A Runner that crosses an open pit falls in, and is gone. | It runs straight at you. Stand behind one. |
| 9 **The sea** | A Runner on ground below .75 m, within 34 m of the wake of an awake sea, is dragged under. | Run along the edge once you have been noticed. Two dangers cancel. |
| 10 **The birds** | Three settle round ground that is about to shift, or round a standing Runner, within 60 m. They go up as it moves. | Birds on the ground: do not be there. |
| 11 **The fog** | Grows to 1.5x with the lighthouse; each tuned relay takes 10% off and lights a green lamp on the mast. | The island opens out when a relay is tuned. |
| 12 **Where you died** | A small white-topped cairn stands there next take (the last three deaths). Within 1.9 m no hunter but the sea or the Bathers finds you. The top trembles while it works, and drops after 6 s of use. | They go back to see, with something behind them. |

**How it makes the Runner stop.** chase.js gives up after 3 s if you are sheltered and a rock stands between you. links.js shelters you and stands an invisible rock on the Runner, so links 4, 5, 8, 9 and 12 all end in chase.js's own exit: it slumps, looks, fades. It cannot catch you while that runs.

All numbers are in `TUNE` at the top of the file.

## d. The next ten

| # | Link | The one line its owner adds |
| --- | --- | --- |
| 1 | Bathers will not cross a line of cairns, so stones become a wall you can stand behind | entities.js, before a Bather steps: `if(ctx.shared.wards?.some(w=>hypot(nx-w.x,nz-w.z)<w.r))continue` |
| 2 | The prism bends a zone's law: in the Bowl its glint counts as light | missions.js, each frame: `shared.carrying=lens.held?'lens':bell.held?'bell':tape.held?'tape':''` |
| 3 | An awake sea shortens low water | sea.js, each frame: `ctx.shared.tideAttention=state.attention`; islet.js multiplies its clock by it |
| 4 | Stretched space grows with the lighthouse | space.js: multiply its length by `ctx.shared.grown??1`; living.js writes `ctx.shared.grown` |
| 5 | The photographer's fifth picture shows something useful | anomalies.js, on each photo: `ctx.shared.photos=(ctx.shared.photos\|\|0)+1` |
| 6 | The lit lantern draws the Waver to the window, away from you | entities.js, Waver's goal: `const lure=ctx.shared.lure` in place of the player while it is in `wave` |
| 7 | The real telephone rings, with its light on, and can be answered to delay the Runner | anomalies.js, in the phone's tick: `if(ctx.shared.ringPhone>s.elapsed)ringNow()` |
| 8 | The Usher walks to a bell and waits there | entities.js, Usher's goal: the same `bell` test the Waver has |
| 9 | Exact hunter states instead of guesses | chase.js and entities.js: `ctx.shared.modes={...ctx.shared.modes,runner:run.mode}` |
| 10 | The viewer on the islet draws dashed boxes round what is wrong today | anomalies.js, on each take: `ctx.shared.anomalies=items.filter(i=>i.wrong).map(({x,z})=>({x,z}))` |
