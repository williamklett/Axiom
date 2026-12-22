# 09 / Research: why this genre frightens, and what to do about it

Design research, not decided. Numbered claims link to the sources at the end; everything else is our own reading or judgement. Effort: **trivial** (minutes), **an hour**, **a night**.

## What the sources say

- **Not knowing is worse than knowing.** In a lab study, stress peaked when a shock was a coin-flip and was lowest when it was certain either way [1]. Creepiness is proposed to be the same thing socially: anxiety about whether there is a threat at all [2].
- **Almost-right places are uncanny.** Distorted structure in familiar built spaces drives the feeling. Adding people made distorted *public* interiors less uncanny, but *private* rooms more so [3].
- **Anomaly loops make you do the work.** The Exit 8 grew from underground passages, loops and anomaly spotting, with the Backrooms and Observation Duty as influences [4]. Our reading: "is that different?" turns every ordinary object into a suspect.
- **Players frighten themselves, for a while.** Frictional's Thomas Grip advises dark, quiet spaces that imagination can fill, but warns that emptiness wears off [5].
- **Low fidelity leaves gaps.** Critics credit PS1-style horror with making the mind finish blurry shapes [6]. Analog horror uses degraded recordings to feel believable while hiding information [7].
- **Hunters need to leave.** Alien: Isolation's director sends its creature toward the player's area without giving the exact position, tracks how menaced the player is, and withdraws it at a peak [8].
- **Unseen sound is an attack.** Sound researcher Tom Garner separates the slow, sourceless swell from the sudden burst [9].
- **Looking can cost something.** SCP: Containment Breach has a statue that moves only unseen, and a meter that forces you to blink [10].

## Why ours does not frighten yet

1. **Nobody is there.** Exposure is a timer, not an intention.
2. **The interface is calm and honest.** It names regions, shows distances, and explains each death.
3. **We can see everything.** The sky is bright and the fog thin.
4. **The music never stops,** so silence cannot mean anything.

The best thing we have is already in `laws.mjs`: **the Tower kills you for stopping, the Fen kills you for moving.** Those are the two things a frightened body does. Put something in each place that makes the *fatal* reaction feel right.

## Fifteen techniques, ranked

**1. The Fen walks up behind you** (an hour)
- *Player:* you stand still to let exposure drain. Wet footsteps start behind you, approach, and stop at your shoulder. Looking is allowed: nothing is there. Moving is what kills you.
- *Why:* the law removes the option to flee.
- *Build:* one positional sound on a path toward the player, started after about four seconds of stillness, never on the first visit.

**2. The figure that is only ever further on** (an hour)
- *Player:* a person stands far down the strand, facing the sea. Look away and back: same pose, different place.
- *Why:* a human shape without human behaviour, and no proof of a threat.
- *Build:* a dark, low-detail mesh in fog; relocate only when outside the view and beyond 25 m. Shadows are baked once, so refresh the shadow map or give it none.

**3. The extra footstep** (trivial)
- *Player:* you stop. One more step lands. Later, two.
- *Why:* your own body becomes unreliable, and you begin stopping on purpose to check.
- *Build:* we have no footstep sounds at all. Add them, driven by the existing `walking` value, then delay one after stopping.

**4. Kill the music and let sounds go missing** (an hour)
- *Player:* only surf, rain, cloth and breath. Then you notice the surf has stopped.
- *Why:* silence only works as an event if there was a bed to remove.
- *Build:* reuse the noise surf from Burn mode. Save the 122 BPM track for the ending. Drop one layer before anything visible happens.

**5. Something in the Tower that you cannot stop to look at** (an hour)
- *Player:* you must keep circling the lighthouse. Each lap a shape stands by the wall, slightly nearer your path. You want to stop and stare. You cannot.
- *Why:* a chase inverted: it is still, and you are the one forced to come back.
- *Build:* a static mesh, stepped along a short list of positions while out of view.

**6. The five seconds at the door** (an hour)
- *Player:* the final sync demands stillness in the region that punishes it. Hold C, face the metal, and listen to something descend the stairs inside. It reaches the bottom as the count ends.
- *Why:* a voluntary, visible countdown toward the thing you fear.
- *Build:* reuse `syncing`; replace the number with five descending footfalls. The door opens on nobody.

**7. A real chase, once, with a law in it** (a night)
- *Player:* the figure finally runs. You cross into the Fen, where running erases you. It stops at the seam too, and waits.
- *Why:* loss of control lands hardest after long stillness; the refuge asks for the opposite of panic.
- *Build:* straight-line pursuit with the existing blockers. It obeys the same exposure rule, so a player can beat it by reasoning.

**8. Dark that belongs to you** (trivial)
- *Player:* the island beyond the torch is guesswork.
- *Why:* supplies the gaps that imagination fills.
- *Build:* lower lights and sky, thicken fog, shorten the torch. Keep the horizon faintly readable so silhouettes work and navigation survives.

**9. The interface is slightly wrong** (trivial)
- *Player:* REC goes out for a second. The relay list has a third line, unnamed: 31 m. Then 24 m.
- *Why:* the most trusted thing on screen has noticed something you have not.
- *Build:* extra text in `hud()`, tied to the figure's true position. The interface may reveal too much; it must never lie about signals or relay goals.

**10. Something else pulses back** (an hour)
- *Player:* you press F. From the dark, your tone answers. Next time it answers before you press.
- *Why:* turns the puzzle tool into contact, and makes players reluctant to use it.
- *Build:* give F a sound first, then a delayed positional copy. It never changes the signal value.

**11. The returned probe** (an hour)
- *Player:* you throw a probe over a seam. Seconds later it rolls back to your feet.
- *Why:* a polite, impossible act.
- *Build:* spawn a slow probe outside view, aimed at the player.

**12. The changed way home** (an hour)
- *Player:* after each relay, the walk back has one wrong thing: a missing tree, all the grass still, the lighthouse door ajar.
- *Why:* the anomaly-loop engine, applied to a place we have taught as safe.
- *Build:* five swaps of standalone props made while unseen. Merged trees and rocks need a separate copy. Leave some returns clean, and never score them.

**13. Your last tape is still here** (an hour)
- *Player:* where you died, a body stands in the posture you died in, camera light on.
- *Why:* a private, familiar thing in the wrong place.
- *Build:* save death position and yaw; add a simple figure on respawn. Cap at four.

**14. The director that backs off** (an hour for a simple version)
- *Player:* events never arrive on a rhythm. After a bad minute, the island is just an island.
- *Why:* keeps the odds uncertain and lets fear rebuild.
- *Build:* one tension number, raised by proximity and exposure, falling with time. Above a threshold, nothing may trigger for 40 to 90 seconds.

**15. The tape look, with restraint** (an hour)
- *Player:* a low-resolution, smeared picture that hunts for focus on something in the dark.
- *Why:* makes evidence doubtful, so you lean in.
- *Build:* render small, scale up, add grain and slight colour bleed. Ranked last because a filter supports fear and cannot create it.

## The five to build first

1. **Dark that belongs to you** (8).
2. **Sound bed and removals** (4).
3. **The extra footstep** (3). The first moment of doubt, on safe ground.
4. **The figure further on** (2). The first evidence, with the unnamed distance (9) as a cheap addition.
5. **The Fen walks up behind you** (1). The set-piece, and the one scare that only this game can do.

Suggested order for a first run: a clean minute; an extra step; the figure, far away; the first relay in quiet; then the Fen footsteps on a *later* visit.

**Test:** play alone, in the dark, with headphones. Watch whether a new player starts stopping to listen, turning around, or hesitating at a seam.

## Five things that would make it less scary

1. **Explaining it.** Naming the figure, giving it lore, or saying "the tape lost me when I stopped" after a death.
2. **Showing it well and often.** A lit, close, animated monster becomes a model with a walk cycle.
3. **Cheating the law.** If a player obeys the Fen and still dies, fear becomes annoyance. Scares may pressure a player into breaking a law; they may never break it for them.
4. **Constant events and frequent death.** Keep to one loud jolt a session at most, and make respawns quick.
5. **Giving players a comfortable answer.** A weapon, a danger meter, a reliable detector, or a full remap of the controls during a chase.

## Sources

1. de Berker et al., *Nature Communications*, 2016; [UCL summary](https://www.ucl.ac.uk/news/2016/mar/uncertainty-can-cause-more-stress-inevitable-pain).
2. McAndrew and Koehnke, 2016, [On the nature of creepiness](https://www.gwern.net/doc/psychology/collecting/2016-mcandrew.pdf). Survey-based and exploratory.
3. Diel and Lewis, 2022, [uncanny valley of physical places](https://orca.cardiff.ac.uk/id/eprint/151790).
4. [The Exit 8, Wikipedia](https://en.wikipedia.org/wiki/The_Exit_8), citing developer interviews.
5. Thomas Grip in [Game Developer](https://www.gamedeveloper.com/design/four-ways-to-design-for-horror-from-i-amnesia-i-dev-frictional-games), 2014.
6. [Kotaku on Murder House](https://kotaku.com/murder-house-is-everything-terrifying-about-low-poly-ho-1847950021).
7. [Backstage on analog horror](https://www.backstage.com/magazine/article/analog-horror-explained-examples-78326/) and similar overviews.
8. [Game Developer, Revisiting the AI of Alien: Isolation](https://www.gamedeveloper.com/design/revisiting-the-ai-of-alien-isolation).
9. Tom Garner in [Designing Sound](https://designingsound.org/2013/07/nightmares-and-soundscapes-implementation-of-acoustic-ecology-rela), 2013.
10. [SCP: Containment Breach, Wikipedia](https://en.wikipedia.org/wiki/SCP_%E2%80%93_Containment_Breach).

Confidence: 5 and 8 were read as summaries of the article page; the rest came from search summaries and abstracts, not full texts. Studies 1 to 3 did not test games, so applying them here is inference.
