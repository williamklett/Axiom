# 15 / Weird things: what else a border can change

Ideas only. F = fun, S = scare (1 to 5). ★ = one of the 8 to ship, with its realm.

**House rule for all of these:** one change per border, shown somewhere safe before it matters, and it undoes itself when you cross back. Weird is frightening when the player can test it; it is annoying when it feels like a broken game.

## Controls and the body

1. **Wave goodbye** ★ *(WITNESS)*. E means "look away from this" instead of "touch this": your head turns by itself, and you choose what stops existing. F4 S4. Risk: forced camera turns cause nausea, so make it slow and cancellable on release.
2. **Shadow left behind** ★ *(WITNESS)*. Your shadow stays at the seam, standing, and counts as a watcher that holds things up behind you. When you come back it has moved a few steps inland, toward your route. F4 S5.
3. **Shorter each crossing.** Your eye height drops 10 cm per trip into the realm and does not come back until you notice the doorframes. F2 S4. Risk: if never signposted, nobody sees it; a tally scratched at head height fixes that.
4. **Mirrored look, honest feet** *(COPY)*. Left and right swap for looking only, because you are now the copy. F2 S2. Risk: high; many players will quit. Limit it to one short corridor, never a chase.
5. **Run means hide** *(REPEAT)*. Shift no longer speeds you up; it makes you step exactly on the beat, which lets things pass you by. F4 S4. Risk: panic-pressing Shift must not kill instantly.
6. **Second pair of footsteps.** Releasing W produces one extra step behind you, then two, then they stop only when you do not. F3 S5.
7. **Your torch is held by someone else** *(JOIN)*. The beam lags your aim, then occasionally points where it wants to, which is usually correct. F4 S5. Risk: lag must read as a hand, not as frame drops.

## Time

8. **Rewound shore.** A strip where rain rises, footprints vanish ahead of you, and your death is something you walk into already lying there and must stand up out of. F4 S3. Risk: true reversal is costly; fake it with recorded props.
9. **Only when you move** ★ *(BURN)*. The visitor and the tide advance only while you walk, but standing still greys your hands. Each step is a bargain. F5 S4. Risk: without BURN's pressure it becomes a slow puzzle.
10. **Past self still walking** ★ *(REPEAT)*. Your previous run replays its route, torch on; the realm keeps what repeats, so it is solid and will not move for you. On the third loop it stops and looks at you. F5 S5. Risk: cheap to build from a position log, but it must not wall off a doorway for good.
11. **Thirty seconds ahead.** You hear everything here half a minute early, including your own scream. F4 S5. Risk: needs scripted spots; true prediction is impossible.
12. **Tide clock that skips.** Looking at the lighthouse is safe; each glance away removes a minute, then an hour, and it is night when you look back. F2 S3.
13. **Stale world** *(COLD)*. Distant things update only when you are close, so the far beach shows where the visitor was, not where it is. F4 S4.

## The interface and the recording

14. **The tape disagrees** ★ *(WITNESS)*. The REC counter says TAKE 07 when you are on take 03. The footage from takes 4 to 6 is in the Tab log, in the camcorder's flat captions. F3 S5.
15. **Pause menu in the world** ★ *(INSIDE)*. Esc opens a real shed door with the menu painted inside; while you read it you are sheltered, but the weather gets in if you leave it open. F4 S4. Risk: keep a genuine instant pause (second Esc), always, for accessibility and real life.
16. **One wrong tutorial line** *(UNGUESSED)*. In one region the hint text confidently says "Hold still". It is written in slightly different punctuation from every true line. F3 S3. Risk: players stop trusting all text; do it exactly once.
17. **Battery that is your pulse.** The HUD's battery bar is actually how much of you is left; turning the torch off drains it faster. F3 S3. Risk: unfair if the player cannot discover the link.
18. **Marker that lags behind you** *(JOIN)*. The bearing arrow to the relay begins naming a second distance, labelled with your take number, closing at walking pace. F3 S5.
19. **Caption track.** Subtitles describe sounds you cannot hear: "[breathing, close]", "[you, asking to be let in]". F3 S5. Risk: people who rely on captions need true ones; style these differently in the accessibility setting or let it turn them off.

## The rules of the game itself

20. **Dying is progress** ★ *(COLD)*. Your corpses are permanent and solid: die three times to build steps up the drowned stair. F5 S3. Risk: deaths must be fast (under 3 seconds) and the placement predictable, or it is a chore.
21. **The goal points at you.** The Beacon marker slowly swings round until it reads 0 m. Something has been told to come here. F3 S5. Risk: looks like a bug unless the number then moves on its own.
22. **The save is the monster.** The realm's only safe lamp records you; reload there and the visitor knows your last route and waits on it. F4 S4. Risk: punishes saving, so let players break a lamp to erase what it knows.
23. **Winning is the bad ending.** Lighting the Beacon tells everything across the sea where you are; the true exit is leaving it dark and walking out past your own marker. F3 S4.
24. **Rescue by being eaten** ★ *(INSIDE)*. The realm's total is fixed: walk into the mouth to force it to give back someone, perhaps an earlier take, who then walks beside you and does not speak. F4 S5.
25. **The law learns you** *(UNGUESSED)*. Whichever direction you dodge most becomes the direction the floor is missing. F4 S3. Risk: feels like cheating unless the holes visibly form.

## Shared and remembered runs, no server

26. **This machine remembers.** localStorage keeps every death; the next run has those bodies, torches still on, growing dim. F5 S4. Risk: the beach clutters; keep the last 12 and offer "wipe tape".
27. **Come find me.** A link carries the island seed, death spot and last eight seconds of path; your friend finds your corpse and can watch the final moments by standing on it. F5 S4. Risk: state in the URL fragment must stay short and be validated.
28. **Message in your own voice, typed.** Scratch three words from a fixed list into a wall; they travel in the link. In the far realm one word is swapped. F4 S3. A fixed list keeps it safe to share.
29. **Knock back.** Your friend's run returns a new link in which your body is gone and footprints lead away from it, toward theirs. F4 S5. Risk: two manual link swaps; make "copy link" one button.
30. **Opened twice.** A second tab is detected (BroadcastChannel): in one of them, something stands in the doorway the other is looking through. F3 S5. Risk: most players never find it, so treat it as a secret.

## The eight, by realm

| Realm | Ship | Why |
| --- | --- | --- |
| WITNESS | 1 look-away verb, 2 shadow, 14 tape disagrees | Cheap, all about watching |
| BURN | 9 only when you move | The existing greying already supplies the cost |
| REPEAT | 10 past self | The burn ending already records a tape of positions |
| COLD | 20 corpse stairs | Gives dying a use |
| INSIDE | 15 pause shed, 24 eaten rescue | Shelter and mouth |

Next in line: 27, the friend link, once runs record a path. It is the best reason to show the game to someone else.
