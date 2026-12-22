# 10 / The mechanics of being hunted

Status: research and proposal for the Low Water island. Numbers are starting values, not playtested.

**Main idea: hunters obey the same exposure rule as the player.** In the tower region, stillness erases them. In the fen, movement does. The law that threatens you is your only weapon.

## What good pursuers do

| Technique | Seen in | Use here |
| --- | --- | --- |
| Director knows where you are; the monster gets only a rough area and must find you | Alien: Isolation | Director picks who and when. Hunters see and hear |
| Menace gauge fills near the monster; when full, it is sent away | Alien: Isolation | One tension number |
| Hold a peak 3-5 s, let it finish, then 30-45 s of rest | Left 4 Dead | Rest starts only once the hunter is gone |
| Hurries when out of view (reportedly about four times faster) | Resident Evil 2 | Only beyond 45 m. A cheat the player catches breaks the laws |
| Appears closer and more often with each page found | Slender | Relays escalate, not only the clock |
| Readable but not mechanical | SOMA | One firm rule each, varied timing |
| Rooms it never enters | Resident Evil 2 | One safe place, never violated |
| Frozen while observed | SCP-173 | The Stander |
| Hiding and holding your breath | Alien: Isolation | No lockers. Still and dark is hiding, and in the tower it is fatal |

**Cheap tricks that read as intelligence:** go where the player was last *heard*; pause before searching; spawn ahead, not behind; replay the player's own path; let sound arrive before the body. None need pathfinding.

## Shared rules

The player **walks at 3.9 m/s and runs at 7**. Exposure kills at 3.6 s and drains twice as fast as it fills.

- **One active hunter at a time.** A second may be visible but not advancing.
- **Hearing:** still 0 m, walk 10, run 22, pulse 30. Each probe bounce carries 18 m, so probes are decoys.
- **Sight:** 14 m with your torch off, 35 m with it on. Rocks and the lighthouse block it.
- **Spawning:** at least 30 m away. **Leaving:** they walk into the sea.
- **Crossing a seam:** a hunter halts for one second, then takes the new law.
- **Safe place:** the landing beach (z above 24). The director's clock stops there too, so waiting gains nothing.
- **Fog:** at today's density, figures show across the whole island. While a hunter is out, use the Burn's (0.034), so shapes dissolve at about 45 m.

## 1. The Counter (chaser)

A tall, narrow, soaked shape with no arms, leaning forward. It glides; only its sound has feet.

**Spawns** after the first relay, or on a pulse after minute 4. It goes to the noise, not to you.

| Region | How it moves | Escape | Teaches |
| --- | --- | --- | --- |
| **Strand** (wraps at 4) | Three strides, then one silent beat. Averages 4.1 m/s: just beats a walk | Run, break sight | Things here go in fours |
| **Tower** (stillness erases) | 5.5 m/s, never stops, turns only 60° a second | Sidestep late. Pin it against the lighthouse or a big rock for 3.6 s and it is erased | Stopping is death |
| **Fen** (motion erases) | 5.5 m/s for 3 s, then stands 1.5 s, facing you | Run when it runs, stop when it stops. Walking loses | Spend movement, then repay it |

**Fen bait:** if you are within 6 m when its 3 s end, greed keeps it going. At 3.6 s it comes apart.

- **Seen or unseen:** no change. It loses you after 6 s without sight or sound, then checks three points at 12, 8 and 4 m from your last one.
- **Lit:** turns toward the light. The torch shows you where it is and tells it where you are.
- **Sound:** wet footfalls: three and a gap; unbroken; a burst, then silence. You can know the law with your eyes shut.
- **Kills** by contact within 1.2 m. Footsteps stop, the picture tilts to the sea.

## 2. The Stander (stillness)

A grey, upright, person-shaped post. At 40 m it could be a dead tree. Place three real posts among which it can hide.

**Spawns** 30-40 m ahead, already still, in plain sight. The first time, it is simply somewhere else when you look back.

**One rule:** it moves only while you are not looking.

- **Seen:** frozen, if inside the view plus a small margin, within 45 m and not behind a rock.
- **Unseen:** after 0.3 s it comes at 3.9 m/s, exactly your walk. Walk and it keeps its distance; stop at a relay and it gains; run and you pull ahead.
- **Lit:** frozen as usual, but its head has turned toward you. No other effect.
- **Sound:** dry wood creaking, only while it moves. Within 8 m the surf drops away.
- **Kills** from behind. It stops at arm's length and your breathing cuts out. Turn round within 1.5 s and it is frozen, filling the frame. Otherwise, tape ends.

| Region | What looking does |
| --- | --- |
| **Strand** | Holds it. Back away until fog takes it |
| **Tower** | **Kills it.** Stare for 3.6 s and it is erased, but keep strafing or you go first |
| **Fen** | **Protects it.** Held still, it recovers. Unseen, it moves in 3 s bursts with 1.5 s rests |

Same creature, same stare, opposite result: the clearest lesson in the set.

**Escape:** erase it in the tower, outrun it, or reach the landing beach.

## 3. The Second Take (your double)

Your outline: raincoat, camcorder, a torch that is never lit. It has **no AI**. It replays your recorded movement from 14 seconds ago. The Burn already keeps an eight-second tape for its rewind; this needs a longer one, running in Low Water too.

It hesitates where you hesitated. One error only: its head always faces you, whichever way its body walks.

**Spawns** after the second relay, or after a death past minute 8, where you stood 14 s ago. First show it far off across open ground.

- **Unseen:** replays 8% fast, closing the gap in just under three minutes.
- **Seen, unlit:** normal speed. The gap holds.
- **Lit within 20 m:** stops mid-stride, and the gap regrows one second per second, up to 14. In the tower, 3.6 s of this erases it. Your light also draws the Counter.
- **Sound:** your own footsteps and breath, late. Under a 4 s gap they fall almost in step. Stop, and you hear one extra.
- **Kills** by contact within 1 m, or when the gap drops below 1 s. The view cuts to its camera, looking at your back. Retracing your path walks you into it.

**How it teaches the law.** Its path is legal because yours was. To destroy it, record a path only *you* could survive. Relay rewards let you hold C to stand still in the tower or keep moving in the fen. The double copies your steps, not your borrowed law:

- **Tower:** hold C, stand for 5 s, walk on. It later stands there and is erased.
- **Fen:** hold C, move for 5 s without stopping. It follows and comes apart.

On the strand nothing kills it. Light buys time; crossing a seam is the answer.

## The director

- **Tension (0-100), per second:** hunter within 10 m +8; visible within 30 m +4; only heard +2; no hunter -3.
- **At 100,** hold 4 s, then the hunter leaves. Any pursuit ends after 45 s.
- **Rest:** at least 40 s, with full surf and breath restored.
- **Never** the same hunter twice running, except in the finale.
- **After a death:** 45 s without hunters. After three deaths to one, spawn it 15 m further out and show its law acting on something else. Never change its rule or speed.

Relays override this clock:

| Time | What happens | Tension |
| --- | --- | --- |
| 0:00 | Nothing. Learn the surf, your steps, your breath | 0 |
| 2:00 | A Stander among far posts, gone on the second look | 15 |
| 3:30 | Counter's footsteps cross ahead in fog. No body | 25 |
| 4:30 | **First chase:** Counter on the strand, where running works | 80 |
| 5:15 | Rest | 10 |
| 6:30 | **Stander,** while you must stop at a relay | 60 |
| 7:45 | Rest, longer than is comfortable | 5 |
| 8:30 | **Second Take** seen far off, walking your route, then closing | 75 |
| 10:45 | Rest. Players check behind them anyway | 10 |
| 11:45 | **Counter** in the region least mastered | 90 |
| 12:45 | Last rest | 15 |
| 13:30 | **Finale at the tower door:** hold C and stand still for 5 s as the Counter circles. A Stander watches and does not advance | 100 |
| 14:30 | Beacon lit. Its beam shows an empty island | 0 |

The finale works because the Counter cannot stop: a full circle takes it about 6 s, so starting just after it overshoots leaves barely enough time. **Test this first.**

## Sound

Four voices suffice: wet step, wood creak, late footstep, breath. Always play them from the hunter's true position, muffled behind rocks. Give each a small viewfinder meter flicker for players without sound. Removing sound is the strongest cue.

## Build order

1. **Stander:** one post, one in-view check, one creak.
2. **Tension and rests,** before any second hunter.
3. **Counter:** straight-line steering. Its clumsiness is the escape.
4. **Second Take:** longer tape, one silhouette.

**Risks**

- Running crosses the island in roughly 12 s. Fifteen minutes needs the larger map; otherwise compress the table.
- The tower region needs several big rocks for pinning the Counter.
- Players may miss the C trick. Let one double destroy itself in view.

## Sources

- Game Developer: *Revisiting the AI of Alien: Isolation*; and its SOMA monsters interview.
- Mike Booth, *The AI Systems of Left 4 Dead* (Valve, 2009).
- Secondary, not confirmed with developers: Wikipedia and Vandal (Mr. X), GamesBeat preview (breath-holding), community pages (Slender, SCP-173).
