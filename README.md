# AXIOM  /  Low Water

Download the [game files](https://github.com/williamklett/Axiom/archive/refs/heads/main.zip), extract the folder and open **index.html** in desktop Chrome. Keep the audio and scenes alongside it. The bundled game works offline.

- **Low Water** · Restore two relays and the lighthouse. Try sending a probe across a seam. Tab reviews your recordings.
- **The Burn** · Choose the second recording on the title screen. Follow the red seam and listen for the swell. L controls the flashlight, E interacts and J opens or seals the jar.

Use WASD to walk, Shift to run, Space to jump, mouse or arrow keys to look, M for audio, H to hide the interface and Escape to pause. Reload to start over. Progress lasts for the current session.

The island turns over a generation every 2.25 seconds. Plants compete locally for space, and the route you take changes which traits spread. In Low Water, press Tab to see the generation and your signal loss. If the recording starts to disintegrate, follow the local survival rule to recover.

Occasional bright flashes leave a brief afterimage. You can turn **Light flashes** off in the start or pause menu. The setting defaults to off when your system prefers reduced motion.

Choose **Halation** (euphoric synths), **Underpass** (industrial ambient), **Afterimage** (ambient) or **Undertow** (deep house) in the start or pause menu. All four original instrumentals run at 122 BPM and share a 192-beat loop. Render them with Python, NumPy and SciPy using `afterimage.py --halation`, `afterimage.py --underpass`, `afterimage.py` and `score.py`.

For development, run `npm ci`, `npm test` and `npm run build`. Commit the rebuilt bundle with source changes so the download stays playable.

# AXIOM  /  Visual mood board

A first-person browser game about crossing into places where the rules of reality change.

## 01  /  Recovered footage

**Current direction.** Someone walked down this beach with a cheap camcorder just before dark. The flashlight catches the nearest few feet. Everything else is a guess.

[![The approach along the beach](scenes/shore-tape.png)](scenes/shore-tape.png)

| The threshold | The flooded chamber |
| --- | --- |
| [![Lighthouse door](scenes/door-tape.png)](scenes/door-tape.png) | [![The lens](scenes/lens-tape.png)](scenes/lens-tape.png) |

[![Something in the water](scenes/visitor-tape.png)](scenes/visitor-tape.png)

**Camera** · Keep the lens at human height. Let it lag behind a turn. Hold long enough for the eye to pick something out of the noise.

**Light** · Wet iron, grey surf, a little green in the shadows. Let the flashlight blow out the closest surface and lose the far wall.

**Sound** · Surf and handling noise give way to a 122 BPM instrumental. A sliding sub under a steady kick, swung hats, wet resonant synths and dotted echoes. At the peak, let the rhythm fall away until only breathing chords remain.

## Earlier studies

<details>
<summary>02  /  Daylight — salt, glass and impossible growth</summary>

| Strand | Threshold |
| --- | --- |
| ![Beach](scenes/shore.png) | ![Door](scenes/door.png) |
| ![Lens](scenes/lens.png) | ![Visitor](scenes/visitor.png) |

</details>

<details>
<summary>03  /  Blacklight — colour and disorientation</summary>

| Strand | Threshold |
| --- | --- |
| ![Beach](scenes/night.png) | ![Door](scenes/door-night.png) |
| ![Lens](scenes/lens-night.png) | ![Visitor](scenes/visitor-night.png) |

</details>

All twelve frames are AI-generated concept studies for Axiom. [Browse full-resolution images](scenes/).
