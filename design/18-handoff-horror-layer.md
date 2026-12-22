# AXIOM / Handoff: the horror layer

Branch `horror` (pushed). It is main plus one folder, `horror/`, and an 11-line hook in `island.js`. Merge it or cherry-pick from it as you like.

## How it attaches

`island.js` calls `initHorror(ctx)` once and `horror.update(s)` each frame. The contract (what `ctx` and `s` contain) is documented at the top of `horror/index.js`. Each module exports `create(ctx)` and returns `{update(s)}`. A module that throws is switched off and the game carries on.

| File | What it does | State |
| --- | --- | --- |
| `horror/tape.js` | Nightfall over 90 s, camcorder overlay, tape tear that follows exposure, dread audio, rare events | Run in a browser by its builder. Nobody has listened to the audio mix |
| `horror/entities.js` | Three hunters: the Waver, the Bathers, the Usher | First pass. Not play-tested |
| `horror/anomalies.js` | Out-of-place objects in three clashing styles, and anomalies that change between takes | First pass. Not play-tested |

Tunable numbers for the tape layer are in the `TUNE` object at the top of `tape.js`.

## Help wanted: creature visuals

The hunters' behaviour is the part to keep. Their look is placeholder: built from primitives, and it reads as odd, not frightening. Judge's verdict: "too weird and goony". Please restyle them to match the island's materials and lighting. The designs are in `07-enemies.md`; references are `scenes/visitor-tape.png` and `scenes/door-tape.png`.

- **The Waver.** A distant figure waving for help; up close, a raincoat full of thrashing arms. Needs a believable silhouette at 40 m and a wet, heavy coat up close.
- **The Bathers.** Nine motionless figures in the shallows, facing you. They should look like people until you are near.
- **The Usher.** Always standing where your path leads. Tall, still, wrong proportions.

Each hunter's mesh is built in one function in `entities.js`, so the look can be replaced without touching the rules.

## Things the horror layer would like from island.js

1. `ctx.audio` or a `duck(seconds)` helper, so the music can drop out before a scare.
2. `s.damage` (the exposure value) passed in directly. The tape layer currently reads it from the `#loss` element's opacity.
3. A shared threat value that hunters can raise, so the heartbeat and tape tear respond to them as well as to exposure.

## Keeping the branches close

`island.bundle.js` is a built file and conflicts on every merge. Resolve by taking either side and running `npm run build`.
