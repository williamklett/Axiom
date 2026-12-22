# 12 / Glitch, tape and creepypasta vocabulary

Status: ideas only. Extends the camcorder rules in `03-art-direction.md`.

## Ground rules

- **Damage means something.** Each effect has one trigger: a broken law, a hunter, or a seam. A player should be able to learn to read it.
- **The tape lies about the past and the frame, never about controls.** Laws stay honest.
- **One big lie per visit,** never repeated on the next run.
- **Nothing strobes.** Changes ease over at least 300 ms or happen once, with no large light or red flashes. Add a reduced-effects toggle and follow `prefers-reduced-motion`.
- **The page stays in the page.** No notifications, popups, leave-page traps, forced fullscreen or personal data. Real Esc and pause always work.

Format: **what they see / when / how / fear (1–5)**.

## A. Tape and signal

**1. Tracking band.** A torn, grainy strip creeps up from the bottom; its height is the hunter's closeness. / Hunter near. / Copy a few canvas slices sideways into a 2D overlay, in the same frame as the 3D render. / **3**

**2. Dropouts with something in them.** Short white scratches across one scanline. All land at the same screen height: eye level of something tall. / Hunter behind you; they sit on its side of the frame. / A few thin divs, faded in and out. / **3**

**3. Foreign chroma bleed.** Colour smears sideways, only on the half facing the seam, in the other region's accent colour. / Within a few metres of a border. / Two faint, offset, tinted canvas copies, masked by a gradient. / **2**

**4. Head-switching noise.** The crooked static line at the very bottom grows, and in it is a strip of the other region's ground. / Just before a moving seam reaches you. / An 8 px strip from a pre-captured still, jittered slowly. / **2**

**5. The clock obeys the law.** Home: runs. Watched: runs only while you move the view. Burn: races, and loses whole minutes when you stand still. / Always, in foreign regions. / Text updated by the region's own clock variable. / **3**

**6. Timestamp from before.** For two seconds the date reads that of your last death, then corrects. / Passing within 2 m of where you fell. / Store death position and time; swap the text. / **4**

**7. Sound stays, picture holds.** The image freezes; surf and your footsteps carry on. Then you hear one footstep too many. / Breaking a law badly, not yet fatally. / Stop redrawing for 1.5 s, keep audio and input, resume on a slightly turned view. / **4**

## B. HUD and text that misbehaves

**8. REC goes out.** The red dot disappears. Nothing else changes. While it is off, nothing is being witnessed. / Watched: you break line of sight with everything. / Toggle one span. Slow fade back. / **4**

**9. STBY, not stopped.** `● REC` reads `❚❚ STBY`, but the counter keeps climbing. / The hunter stops moving to listen. / Text swap. / **3**

**10. Extra digit.** The take number is two higher than your deaths. / The visitor has learned a route you used twice. / Add to `take` in the display only. / **2**

**11. Field notes rewrite themselves.** Opening Tab, one old entry has a changed verb: "it cannot see me lit" becomes "I cannot see it lit". / After you break the law that note describes. / Keep alternate strings; swap while the panel is closed. / **4**

**12. A note you did not write.** A new entry, in your handwriting style, timestamped two minutes from now, describing a place ahead. / First crossing into a region. It is true. The second such note, much later, is not. / Append to the log. / **4**

**13. Label text in the world's voice.** The interact prompt reads `E  OPEN`, then once reads `E  LET IN`. / At a door with the hunter on the far side. / One string. / **5**

**14. Address to the player.** Small, lower left, typed at human speed with a correction: `you looked away` … `you looked away first`. / Only after three deaths to the same cause. Once per save. / Timed text in the footer font; no jump, no sound. / **4**

## C. Image-level anomalies

**15. Viewfinder-only figure.** It exists through the camera and is missing when you lower it (or set it down). / Standing near a seam, unmoving, for five seconds. / A sprite on a layer drawn only in camera mode, with no grain and no flashlight response. / **5**

**16. One frame from later.** A still of this same spot, seen from floor height, sideways, holds for half a second with a soft fade. It is where you die if you continue. / Approaching a fatal law-break for the first time. / Snapshot the canvas at each death; show it over the view. / **5**

**17. Horizon list.** The frame tilts slowly up to 7°, toward the hunter, as if the holder is leaning away. / Hunter within earshot. / Camera roll, one number. / **3**

**18. The twin object.** A second identical chair, lantern or relay, with the same scratch. One casts no reflection. / After carrying an object across a seam it is not protected in. / Clone the mesh. / **3**

**19. Late reflection.** Wet sand and the porthole show you 1 s behind; once, the reflection stops while you walk on. / Border regime, both laws overlapping. / Draw a player silhouette at a stored past position. / **4**

**20. Held exposure.** You turn away from the light and the afterimage keeps a tall shape that was not there. It fades with the glare. / Hunter just left your view. / Draw a soft dark silhouette over the slow-exposure white, fading over 1 s. / **4**

## D. Browser-level, harmless

**21. Tab title.** `Axiom • Low Water` becomes `● REC 00:14:07`, and keeps counting while the tab is hidden. On return it says `you left it running`. / Player switches away during a chase. Game stays paused. / `visibilitychange` and `document.title`; restore afterwards. / **3**

**22. Favicon eye.** The red record dot becomes a lid that is open when you return. / Watched region only. / Swap a canvas-generated icon. / **2**

**23. The pause that is still recording.** On a real pause, after 20 seconds, the frozen backdrop has one new shape in the doorway. Unpausing, it is gone. Nothing harms you while paused. / Paused while hunted. / Layer a silhouette behind the dialog. / **4**

**24. False pause.** The pause card appears unasked, one menu item reading `STAY`. It dissolves into play after two seconds, or instantly on any key. / Very rare: fourth crossing of the same seam. No damage during it. / A lookalike div. / **3**

**25. The page remembers.** After reload, a body-shaped mark, dropped torch and a lower take number's footage are where you died. Title card: `RECORDING 04 (recovered)`. / Every new session. / localStorage: positions, causes, count; cap the list; offer `erase tape`. / **5**

## Eight best value for effort

1. **25 Page remembers deaths.** A few stored numbers make the whole tape feel haunted.
2. **8 REC goes out.** One element, and it teaches the Watched law.
3. **16 Frame from later.** Snapshot plus overlay; a warning that frightens.
4. **5 and 6 Law-bound clock and death timestamp.** Text only, and learnable.
5. **13 `E LET IN`.** One string. Use it once.
6. **7 Picture holds, sound stays.** Nearly free.
7. **1 Tracking band as hunter distance.** A readable threat meter with no UI.
8. **11 Rewritten field notes.** Cheap, and makes players distrust their own memory.

Spend 13, 14 and 24 like matches: they work once.
