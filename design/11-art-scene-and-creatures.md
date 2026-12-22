# 11 / Horror art: scene and creatures

Ideas only. Fear is 1 to 5. The aim is stillness, pursuit and uncanny wrongness: one thing on screen breaking one rule.

**Two catches in `island.js`:** the sea and sky are custom shaders that ignore scene lights and fog colour, and the sea fades to a hard-coded grey. Both need shared darkness and haze uniforms, or night will leave them glowing like afternoon.

## Creatures and figures

1. **The Bathers.** Nine grey figures waist-deep in the surf, facing you, a pearl in each eye socket; now and then one shuts its eyes. *Fake:* capsule and sphere silhouettes (or cutouts) with two small bright dots that switch off, never moving otherwise. **5**
2. **The rock that is an arm.** A dark mottled mound on the path that, seen again, shows a row of pale suckers along its underside. *Fake:* one tapered tube on a curve, half buried, with instanced bead spheres; it rolls a few degrees only while off screen. **5**
3. **Arm over the lamp room.** A thick limb wraps the gallery, tip curled, as in `visitor-tape.png`. *Fake:* a tapered tube along a spiral curve round the tower, glossy Phong, unmoving except after you look away. **4**
4. **The distant bell.** A translucent jellyfish bell, house-sized, standing in the fog offshore with hanging strands. *Fake:* a half-sphere with additive rim glow and a few dangling lines, faded by fog; it is always a little nearer after a death. **4**
5. **The Waver.** Far down the beach, someone waves for help; closer, it is a raincoat full of too many arms. *Fake:* a yellow cone coat with six jointed cylinders swinging fast, stepped at 8 fps while the world runs smooth. **4**
6. **The Remainder.** A keeper in oilskins on a kitchen chair, face to the sea wall, pearl knuckles. *Fake:* boxes and cylinders; while you stand still it advances one pose (seated, leaning, standing). **5**
7. **The Drowned.** A face-down swimmer sliding headfirst over dry sand in a straight line, through rocks. *Fake:* a flattened capsule with a hair fan of thin strips, translated at constant speed, leaving a dark decal trail. **4**

## Environment dressing

8. **Wet track.** A broad glistening drag mark runs from the sea, up the steps, under the door. *Fake:* a ribbon mesh hugging `ground()`, dark with very high shininess so only the torch finds it. **4**
9. **Coats on the wrack line.** Yellow raincoats and boots laid out flat in a neat row, all facing the tower, all dry. *Fake:* a few extruded coat shapes with a matte material that ignores the rain's gloss. **3**
10. **Chairs in the shallows.** A ring of kitchen chairs standing upright in the sea, facing inward, one empty space. *Fake:* merged boxes, placed with no wave motion at all while the water moves round them. **3**
11. **Egg pearls.** Clusters of iridescent beads packed into the tower's window frames and rock cracks, a dark fleck in each. *Fake:* instanced spheres with a view-angle colour shift; the flecks are offset toward the camera so they appear to watch. **4**
12. **Coral that grew since.** Dead branching coral climbs the door and wall, in a different place each visit, as in `door-tape.png`. *Fake:* reuse the existing `branch()` recursion; prebuild three arrangements and swap while unseen. **3**
13. **Porthole occupant.** Something pale and round presses the door's porthole from inside, then is gone. *Fake:* a dark disc and ring with a sucker-textured plane behind, shown only between certain distances. **4**
14. **Your footprints, ahead of you.** Wet prints lead where you have not yet been, stopping mid-beach. *Fake:* a pool of small dark decals laid along your path from a previous take. **4**
15. **The wrong tide.** One patch of sea is perfectly flat and mirror-still, and slowly tracks alongside you. *Fake:* in the sea shader, zero wave height and noise inside a moving circle. Very cheap. **4**

## Lighting and weather states

16. **Night.** Near-black, with the sea only a faint line of foam and the tower a silhouette against slightly lighter cloud. *Fake:* drop hemisphere and directional lights to almost nothing, darken sky and sea through the shared uniform, raise fog density. **4**
17. **Torch only.** A cream hot spot at your feet, nothing past five metres, a lagging beam that arrives after your turn. *Fake:* shorten the existing spotlight, ease its target behind the camera, and let exposure recover slowly after bright surfaces. **5**
18. **Storm.** Slanted heavy rain lit only in the beam, lens drops, surf swallowing sound; a slow sky glow shows a shape that the next glow does not. *Fake:* rain shader that brightens near the beam axis; a gentle one-second sky brightening, no strobing. **4**
19. **Blacklight regime.** Black world, glowing coral edges, ember cracks through arms and ground, unlit objects dissolving. *Fake:* swap to dark materials with emissive crack textures and additive rim glow; extends the current Burn tint. **3**
20. **Golden wrong daylight.** Warm, lovely, completely stopped: rain hangs as beads, a wave is held mid-break, one gull is a smear. *Fake:* freeze the time uniform and rain, turn drops into glinting points, warm the grade; only the pink coral advances. **5**

## At the edge of vision

21. **The one who stops.** A tall sheeted figure stands among the trees at the screen edge and is absent when centred. *Fake:* a billboard whose opacity rises with angle from view centre, zero within about 20 degrees. **5**
22. **Beacon shadow.** Each time the red pulse fires, a figure stands on the gallery; some pulses it is at the rail nearest you. *Fake:* toggle and move a cutout between pulses, while the light is at its dimmest. **4**
23. **Late reflection.** Wet sand or a pool shows you, or a figure beside you, a second behind. *Fake:* a dim upside-down silhouette mesh under the pool, fed a delayed copy of player position from a short buffer. **4**
24. **Trees that turn.** Bare branches that were random now all lean toward you. *Fake:* split a handful of trees from the merged batch and rotate them only while behind the camera. **3**
25. **The camera notices.** The autofocus box hunts and locks on empty air near the dunes, and drifts as if something walks. *Fake:* an HTML corner-bracket overlay positioned by projecting an invisible 3D point. **5**

## Rules that keep it frightening

- One intruder at a time. Show a trace (8, 14) long before a body.
- Nothing has an idle loop. Change position only out of view, then hold.
- Creature forms stay wet, slow and architectural; no human anatomy, no contact with the player's body.
- Offer a reduced-effects toggle; keep all light changes slow or local.

## Best value for effort

1. **Night plus torch only (16, 17).** Everything else looks better and cruder geometry disappears.
2. **Autofocus on nothing (25).** A few lines of overlay, no model.
3. **Edge-of-vision figure (21).** One billboard and one angle check.
4. **The Bathers (1).** Trivial shapes, maximum uncanny stillness.
5. **Frozen golden daylight (20).** Mostly stopping things that already move.
6. **Still patch of sea (15).** A few shader lines for something deeply wrong.
7. **Wet track (8).** One ribbon that tells a story and pulls the player to the door.
8. **The rock that is an arm (2).** One reusable tentacle tube, which also serves item 3.
