# 13 / Strategy from the algebra

Status: proposal. Signal is 0 to 3, 0 is silence, F does `value = value ∘ 1` with the local operation. Borders use the rule in `laws.mjs`: silence stays silence, most agreement wins, same tie-break.

## 1. Six new regions

"F" lists where 0,1,2,3 go. "Map" lists where 0,1,2,3 land, leaving the first region named.

| Region | Law (one line) | F | Feels like |
| --- | --- | --- | --- |
| **Shelf** (AND) | Only what both hold survives | 0,1,0,1 | Stripping. You cannot make anything here, only lose it |
| **Crown** (max) | The louder one stays | 1,1,2,3 | A room that will not be talked over |
| **Hollow** (min) | The quieter one stays | 0,1,1,1 | Being hushed. Silence cannot be broken |
| **Mill** ((a+1)(b+1) mod 5, minus 1) | Voices multiply | 1,3,0,2 | A strange order: 0, 1, 3, 2, 0 |
| **Ebb** (a−b mod 4) | Each pulse takes back | 3,0,1,2 | Walking backwards. Order of voices matters |
| **Salt** (NAND on both bits) | Keep what is not shared | 3,2,3,2 | Silence screams. Then it flickers forever. Grouping matters |

**Surprising borders**
- **Mill ↔ Strand: 16/16, map 0,1,3,2.** Multiplying mod 5 is adding mod 4 in disguise. The one border that loses nothing, though 2 and 3 trade names.
- **Fen ↔ Crown: 14/16, identity.** Nearly the same world. They differ only where 1 meets 2.
- **Fen ↔ Hollow: map 0,2,3,1.** A rotation, not a swap.
- **Shelf → Crown: map 0,2,3,1.** Another rotation.
- **Crown ↔ Hollow: map 0,3,2,1.** Loudest and quietest trade places.
- **Salt ↔ Shelf and Salt ↔ Hollow: 0/16.** Nothing at all survives.
- Every other border used below is identity (Strand–Fen, Fen–Crown, Shelf–Hollow) or swaps 2 and 3.

**Loops change you.** Fen → Hollow → Shelf → Fen turns 1 into 3 and 3 into 1, with no pulse.

**Warning about the current code.** Strand ↔ Tower agrees 12/16 under *all six* possible maps. The 2/3 swap comes from the tie-break alone, so changing loop order in `closest()` changes puzzle answers.

## 2. Ten puzzles

Adjacency: Strand–Tower, Strand–Fen, Tower–Fen, Fen–Hollow, Fen–Crown, Crown–Hollow, Hollow–Shelf, Shelf–Crown, Crown–Ebb, Tower–Ebb, Strand–Mill, Tower–Salt.

Rules: a lock takes an exact value and leaves you at 0. In puzzles 6 to 10, **an opened lock also kills F in its region**, so order matters. Start each at 0. `F` is a pulse; `>X 2` means cross into X, arriving as 2. ★ = a late lock opened by going back.

1. **Two first.** Tower wants 3. `Strand F F (2) >Tower 3`. Crossing first gives 1, then 0.
2. **What the room cannot say.** Tower wants 2, and Tower pulses only make 0 and 1. `Strand F F F (3) >Tower 2`.
3. **Three doors down.** Shelf wants 2. `Strand F F F (3) >Fen 3 >Crown 3 >Shelf 2`.
4. **Shout to whisper.** Hollow wants 3, but Hollow only makes 1. `Crown F (1) >Hollow 3`.
5. **Jammed mouth.** You hold 1 in the Fen, F is broken, the lock wants 3. Walk the loop: `>Hollow 2 >Shelf 2 >Fen 3`.
6. ★ **The long way home.** The first door you saw, in the Fen, wants 2, which the Fen cannot make from silence. `>Crown F (1) >Hollow 3 >Fen 2`. Going straight back from the Crown gives 1.
7. ★ **Salt door.** Tower lock wants 1, Salt lock wants 1. Salt only makes 3 and 2, so the answer is made in the Tower. Open Salt first: `Tower F (1) >Salt 1`, then return and `F` for the Tower. Tower first still works, the far way: `Ebb F F F (1) >Tower 1 >Salt 1`.
8. ★ **Dead shore.** Strand has a near lock (1) and a late one (3). After the near one your home cannot pulse. `>Mill F F F (2) >Strand 3`.
9. ★ **The trap order.** Tower wants 2, Strand wants 1. Right: `Strand F F F (3) >Tower 2`, walk back, `F` for Strand. Wrong order is recoverable only from far away: `>Tower >Ebb F (3) >Tower 2`.
10. ★ **Three locks.** Crown wants 1, Hollow 3, Fen 2. The Crown door is in front of you and is the wrong one. Right: `Crown F >Hollow 3` (open); back, `F >Hollow 3 >Fen 2` (open); back, `F` (1, open). If Crown goes first: `Ebb F F (2) >Crown 1 >Hollow 3`, then that again and `>Fen 2`.

## 3. The algebra as a hazard

- **The Tuner hunts 3.** It hears three pips from any region and walks the straight line to you, across seams, while your value changes under you. Fleeing through the right border is the weapon: `>Shelf` from Hollow with a 3 keeps it, but from Crown a 3 arrives as 2.
- **The Witness Fish sees 2.** A carried 2 is invisible in the Shelf (the next pulse would erase it anyway) and blazing in the Fen. The same 2, taken Hollow → Fen, arrives as 1, so there is a quiet door and a loud door into the same room.
- **The tide presses F.** Every 16 beats the region pulses you, free. Strand climbs 0,1,2,3 and rolls over; Shelf drains; Ebb counts down; Hollow holds 1; Salt flickers 3, 2, 3, so in the Salt you are the Tuner's target every other count. Waiting is now a move, and standing still to hide from one thing summons another.
- **Stillness in the Crown.** The Crown never lowers a value. If you enter as 3 you stay 3 until you leave or press R. R makes a click, and something listens for clicks.
- **Echo.** A thrown probe keeps its value and translates at seams. Throw a 3 and the Tuner follows the probe. Lining the throw across two borders is the skill.

## 4. The contested border

Each seam asks one question when you cross carrying `v`: **do both sides agree what `v` pulsed with itself is?** Compute `v∘v` on your side and translate it; compare with translating `v` and applying `∘` there.

- Agree: the seam holds. You hear one chord.
- Disagree: the seam advances 2 m into the region you entered, taken by the region you left. You hear two notes grinding.

Strand → Tower: carrying 1, Strand says 1+1=2, which arrives as 3; Tower says 1⊕1=0. **Push.** Carrying 3, Strand says 2, arriving 3; Tower says 2⊕2=0. **Push.** Carrying 2, both say 0. **Hold.**

Walking back with the same value pushes it back, so you gain nothing by pacing. To keep the ground, change value on the far side: enter the Tower with 1, pulse to 0, walk home. Net 2 m to the Strand.

Limit each seam to five steps either way. Pushing moves real things: a lock, a lantern or your tape can end up under another law. Once a puzzle: push the Hollow past a door until the only pulse available beside it is the one you need. The enemy pushes too, carrying its 3, and you find the shore nearer than you left it.

## 5. Teaching it with no maths

- **A value is a count you can hear and see:** 0 is silent and dark, 1 to 3 are that many knocks and that many pips on the camcorder. Each also has a fixed pitch and colour. Never show digits or symbols.
- **F always plays "before, pulse, after".** Before playing with a new region, the player hears a pattern: Strand climbs and drops, Tower goes to and fro, Fen rises and sticks.
- **Each region carries its law in the ambience.** Its drip or lamp cycles through the F pattern on its own, so you can watch for 10 seconds before pressing.
- **Crossing plays old then new**, pips flipping. Same note means nothing changed.
- **Locks show their want** as lit pips on the door and hum that pitch. Matching beats audibly stop.
- **Teach in order:** (1) Strand alone, count to 3. (2) Tower: the same key undoes itself. (3) The first seam, with puzzle 2: a number the room cannot make, walked in from outside. (4) Loops. (5) Only then the tide and the Tuner.
- **Recordings are the notebook:** Tab replays heard transitions as pip pairs, so discoveries need no memory and no algebra.

## Build first

Shelf, Hollow and Crown are one line each and give rotations and loops. Add the lock-kills-F rule, then puzzles 6 and 10, then the tide pulse.
