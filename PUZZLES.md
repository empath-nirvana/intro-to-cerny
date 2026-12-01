# Puzzles: a catalogue

Status: built and reordered, 2026-11-30; tour puzzles added 2026-12-01. 35 puzzles, 16 settings, 7 of them impossible.

Restructure of 2026-11-30 (evening): the chapters were renumbered (see `REDUNDANCY.md`, section 6). The puzzle order and numbers did not change: they already follow the new reading order. Section ids (`#sp-1`, `#s2-4`, `#s5-1`, …) are stable; the section numbers below are the new ones. Puzzle 5 is now embedded in P.2, puzzle 11 a second time in 2.1, and puzzle 30 is in the room only, named in 3.2 as the round building in another costume.

Every puzzle is a finite automaton in disguise. Something hidden is in one of a few states. Each
move is a letter: it sends every state to one fixed state. The reader wins when one possibility
is left, so an answer is a reset word and the par is the reset threshold. An impossible puzzle is
an automaton that is not synchronizing.

- Data: `site/js/puzzles-data.js` (one JSON list; this catalogue is printed from it).
- Engine: `site/js/puzzles.js`. Room: `#puzzles`.
- Check: `node explainer/checks/puzzles_check.js` (output in `checks/puzzles_check.out`). Every par
  below is the length of a shortest reset word found by breadth-first search on sets of states.
  Every "impossible" is confirmed by exhausting the reachable sets and by a pair that never merges.
- To add a puzzle: add an entry to the data, run the check with `--par`, and copy `par` and
  `solution` from its output. Regenerate the tables below with `--md`.

## The order, and the measures behind it (revised 2026-11-30)

The order is a difficulty ramp derived from measures computed by `checks/puzzles_measures.js`:

- **n, k**: states and letters. **par**: length of a shortest reset word. **sets**: sets of states reachable from the full set (the size of the search). **opt**: number of shortest reset words.
- **setup**: the fewest setup moves (moves that do not shrink the set) in any shortest reset word.
- **greedy**: "yes" if some reset word consists of shrinking moves only, so that obvious play (always take a move that helps) solves it.

Rules used: (1) the first section holds only greedy puzzles, sorted by par; (2) puzzles that need a setup move come after it, sorted by par, then setup, then sets; (3) no impossible puzzle before Section 2.1 (`#s5-1`), where the first two stand directly before the explanation; the other five follow the pair criterion in 2.5 (`#s5-6`), easiest reason first; (4) a puzzle that builds on another comes after it.

Findings that changed the order: only four puzzles are greedy (1 to 4). The dark house with six rooms was in the first section and needs a setup move, so it moved to P.3. The two impossible puzzles left the prologue, and two solvable setup puzzles took their place, so 14 puzzles still come before the diagram (4 + the belt + 5 + 4).

| new | old | puzzle | n | k | par | sets | opt | setup | greedy | section | reason |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | The broken remote (`remote-home`) | 5 | 2 | 1 | 6 | 1 | 0 | yes | `#sp-1` | One move; the only puzzle with a reset letter. Smallest par. |
| 2 | 3 | The lift with no numbers (`elevator-5`) | 5 | 2 | 2 | 14 | 1 | 0 | yes | `#sp-1` | Greedy, par 2, two letters, one optimal answer. |
| 3 | 5 | The marble tray (`tilt-open`) | 9 | 4 | 2 | 9 | 8 | 0 | yes | `#sp-1` | Greedy, par 2; more states and letters than the lift, but any two crossing tilts work (8 optimal answers). |
| 4 | 2 | Robot in a dark corridor (`corridor-4`) | 4 | 2 | 3 | 10 | 2 | 0 | yes | `#sp-1` | Greedy, par 3: the longest of the four puzzles that need no setup move. Was first; the remote and the lift are shorter. |
| 5 | 6 | The block on the belt (`belt-gate`) | 4 | 2 | 3 | 7 | 1 | 1 | no | `#s0-1` | First puzzle with no all-payoff answer (1 setup move, par 3). Embedded in the belt section P.2. |
| 6 | 7 | Three cups and a ball (`cups-3`) | 3 | 2 | 3 | 7 | 1 | 1 | no | `#sp-2` | Smallest setup puzzle: 3 states, par 3, 1 setup move. Opens the section that names setup moves. |
| 7 | 4 | Robot in a dark building (`building-6`) | 6 | 4 | 4 | 17 | 4 | 1 | no | `#sp-2` | Needs a setup move (no greedy answer), so it cannot be in P.1. Par 4, 1 setup, every first move helps, 4 optimal answers. |
| 8 | 8 | The fog train (`train-5`) | 5 | 2 | 4 | 11 | 1 | 2 | no | `#sp-2` | Par 4 with 2 setup moves and one optimal answer: harder than the house. |
| 9 | 9 | Three lamps behind a curtain (`lamps-3`) | 8 | 2 | 5 | 8 | 1 | 2 | no | `#sp-2` | Par 5, 2 setup moves, only 8 reachable sets (a forced pattern). |
| 10 | 10 | Simon says: huddle! (`simon-5`) | 5 | 2 | 5 | 21 | 1 | 2 | no | `#sp-2` | Par 5, 2 setup moves, 21 reachable sets: the widest search in P.3. |
| 11 | 12 | The hamster and the two bells (`hamster-1`) | 4 | 2 | 4 | 12 | 1 | 1 | no | `#sp-3` | Par 4, 1 setup move. First in P.4 because it is the shortest there; P.5 refers back to it. |
| 12 | 11 | The marble maze (`tilt-walls`) | 9 | 4 | 5 | 24 | 2 | 1 | no | `#sp-3` | Par 5, 1 setup move, 4 letters, 24 reachable sets. |
| 13 | 16 | Four cups and a ball (`cups-4`) | 4 | 2 | 5 | 15 | 1 | 2 | no | `#sp-3` | Par 5, 2 setup moves; moved before the diagram to replace an impossible puzzle. Builds on puzzle 6. |
| 14 | 15 | Frogs and the snake (`frog-ring-5`) | 5 | 2 | 5 | 21 | 1 | 3 | no | `#sp-3` | Par 5, 3 setup moves: the first puzzle where setup moves are the majority. Moved before the diagram. |
| 15 | 17 | The dark house with nine rooms (`building-9`) | 9 | 4 | 6 | 90 | 4 | 1 | no | `#s2-4` | Par 6, 1 setup, but 90 reachable sets: the widest search in the book. |
| 16 | 18 | The stubborn lift (`elevator-6`) | 6 | 2 | 9 | 17 | 1 | 6 | no | `#s2-4` | Par 9, 6 setup moves, 17 reachable sets. |
| 17 | 19 | The remote with a Skip button (`remote-skip`) | 5 | 2 | 9 | 21 | 1 | 6 | no | `#s2-4` | Par 9, 6 setup moves, 21 reachable sets, only one useful first move. |
| 18 | 20 | The lock with a spring (`lock-5`) | 5 | 2 | 10 | 21 | 1 | 7 | no | `#s2-4` | Par 10, 7 setup moves: the longest before the round building. |
| 19 | 13 | The shuffler (`cups-swaps`) | 3 | 2 | none | 1 | - | - | - | `#s5-1` | Impossible. Moved out of the prologue to 2.1, directly before the text on permutations that explains it. |
| 20 | 14 | The fog train on a bigger loop (`train-6`) | 6 | 2 | none | 4 | - | - | - | `#s5-1` | Impossible, for a reason 2.1 does not cover (a stuck pair); it motivates 2.3. Moved out of the prologue. |
| 21 | 22 | The hamster with two nests (`hamster-nests`) | 5 | 2 | none | 4 | - | - | - | `#s5-6` | Impossible, the most visible reason (two sinks). |
| 22 | 23 | The marble tray with a box (`tilt-box`) | 9 | 4 | none | 13 | - | - | - | `#s5-6` | Impossible, visible reason (a sealed square); 13 reachable sets. |
| 23 | 21 | Two lamps in a locked room (`lamps-2`) | 4 | 2 | none | 3 | - | - | - | `#s5-6` | Impossible by a symmetry, which is harder to see. |
| 24 | 27 | The shuffler learns to tip (`cups-swaps-tip`) | 3 | 3 | 4 | 7 | 1 | 2 | no | `#s5-6` | Solvable, par 4, 2 setup; needs puzzle 19 first. |
| 25 | 25 | Simon says: cross over! (`mats-4`) | 4 | 2 | none | 4 | - | - | - | `#s5-6` | Impossible; the stuck pair must be found among the players. |
| 26 | 26 | Simon says: one more call (`mats-4c`) | 4 | 3 | 7 | 15 | 4 | 4 | no | `#s5-6` | Solvable, par 7, 4 setup, 3 letters; must follow puzzle 25. |
| 27 | 24 | The lock with six numbers (`lock-6`) | 6 | 2 | none | 3 | - | - | - | `#s5-6` | Impossible, and the smallest reachable set still has 3 states; needs puzzle 18. Hardest of the section, so last. |
| 28 | 28 | The round building, three rooms (`round-3`) | 3 | 2 | 4 | 7 | 1 | 2 | no | `#s6-1` | C₃: par 4 = (n − 1)². |
| 29 | 29 | The round building, four rooms (`round-4`) | 4 | 2 | 9 | 15 | 1 | 6 | no | `#puzzles` | C₄: par 9. Room only since 2026-12-01 (2.2 proves 9; the belt of 3.3 is the same machine). |
| 30 | 31 | The round building, five rooms (`round-5`) | 5 | 2 | 16 | 31 | 1 | 12 | no | `#s6-2` | C₅: par 16. |
| 31 | 32 | The round building, six rooms (`round-6`) | 6 | 2 | 25 | 63 | 1 | 20 | no | `#s6-2` | C₆: par 25, the longest. |
| 32 | 30 | A badly designed belt (`belt-kick`) | 4 | 2 | 9 | 15 | 1 | 6 | no | `#s6-5` | Opens the tour: the round building as a parts orienter. |
| 33 | new | The haunted house (`ghost-house`) | 4 | 4 | 3 | 11 | 8 | 1 | no | `#s6-5` | The oldest machine of this kind that experts have traced. Two of the eight shortest answers end in silence. |
| 34 | new | Lost in the beeps (`beeps-4`) | 4 | 2 | 4 | 10 | 1 | 2 | no | `#s6-5` | Decoder of a code of beeps; the only shortest answer is short, long, long, short. |
| 35 | new | Directions from anywhere (`town-4`) | 4 | 2 | 7 | 15 | 1 | 4 | no | `#s6-5` | A road colouring: seven colours, unique, ends at D. |

## What the engine gives every puzzle

Input (added 2026-11-30, revised with the restructure): moves are entered with buttons before words are
introduced (the prologue and Section 1.1), as a typed word in the rest of Chapter 1, from Section 1.2 "Words" on
(one letter for each move; the letters are the `key` fields, shown as a legend; deleting a letter takes
the move back; stars count the letters played), and with either after Chapter 1, by the switch
*Buttons* / *Type a word*. The engine reads this from the page: `data-chapter="c1"` with `data-words="in"` means typing. `data-input="buttons|type|choice"` on a puzzle overrides the rule.

- Its own SVG scene and sprite, with sliding and merging animations (off under reduced motion).
- Two views: *One hidden thing* (dark, with Peek and "Hide it somewhere new") and
  *All possibilities* (ghosts that merge). In the Simon-says puzzles nothing is hidden, and the
  views are *One player* and *The whole class*.
- Undo, Start again, a move counter, and par (hidden until solved where the puzzle may be impossible).
- Stars: 3 for par, 2 for at most par + max(2, par/2), 1 for any answer. 3 for a correct
  "It cannot be done". Kept in `localStorage` under `reset-word-stars`, with a fallback in memory.
- A trail of the moves, each with the number of possibilities left: green if it fell (payoff),
  amber if not (setup).
- Hints (two per puzzle), and *Show me*, which replays a shortest answer (no stars for a replay)
  or explains why nothing works.
- Three linked representations of the same live state, chosen with a switch above the picture:
  *Picture* (the scene), *Dots and arrows* (the automaton, drawn on the faded picture with a dot where
  each place was and one arrow per letter and state), and *Sets* (the diagram, the current set as a row
  of named chips, and either the landscape of all reachable sets with the route so far, or the grid of
  pairs with the fewest moves that merge each pair, "never" for a stuck pair). A move made in one view
  is made in all. Switching rings every place, hovering a chip rings its place, and hovering a move
  button shows only that move's arrows. The switch is offered only after the reader has opened
  Section P.5 (`#s0-3`), or where a page sets `data-diagram="on"`; `data-rep` and `data-sets` choose
  what opens first.
- The sets sections each start from a puzzle the reader knows: 2.1 from puzzle 11 (hamster, with its
  drawing), 2.2 from puzzle 8 (fog train, landscape), 2.3 from puzzle 20 (fog train on six stations, pair grid).

## The ramp

| Where | Puzzles | What the reader learns |
|---|---|---|
| Contents page | 2 (first taste) | the game |
| P.1 Lost in the dark (`#sp-1`) | 1 to 4 | all possibilities; a reset button; moves that merge; shortest answers |
| P.2 The belt without sensors (`#s0-1`) | 5 | ghosts never multiply; Gate, Turn, Gate: the first move that only gets ready |
| P.3 Moves that only get ready (`#sp-2`) | 6 to 10 | setup and payoff moves; a state can be a pattern; all tokens real |
| P.4 Tubes, mazes and longer plans (`#sp-3`) | 11 to 14 | the hamster house is already a diagram; small rule changes; setup moves in the majority |
| P.5 One drawing that fits every puzzle (`#s0-3`) | 6 again, with its diagram | states, letters, words, reset word |
| 1.4 Four puzzles with long answers (`#s2-4`) | 15 to 18, typed | long words are mostly setup |
| 2.1 Reset words (`#s5-1`) | 11 again (as a word), 19, 20 | reset words; the first impossible puzzles, directly before "Machines that cannot be reset" |
| 2.2 The map of sets (`#s5-2`) | 8 again, Sets view | the map of sets |
| 2.3 Pairs are enough (`#s5-3`) | 20 again, Pairs view | the pair test |
| 2.5 Can it be done? (`#s5-6`) | 21 to 27 | sinks, separate parts, symmetry, stuck pairs; one added letter can make a puzzle solvable |
| 3.1, 3.2 (`#s6-1`, `#s6-2`) | 28, 30, 31 (29 in the room only) | the round building: 4, 16, 25 = (n − 1)² |
| 3.3 (`#s6-5`) | 32, 33, 34, 35 | where reset words turn up |
| Puzzle room (`#puzzles`) | all 35, in this order | stars |

Embedded copies: 39 in the book (35 first meetings less puzzle 29, plus 5 repeats: 6 in P.5, 11 in 2.1, 8 in 2.2, 20 in 2.3, and 2 on the contents page).

The reader meets 14 puzzles (1 to 14) before the dots-and-arrows picture.
Every puzzle opens in the view *All possibilities*; the hidden-thing view is the other side of the switch.

Greedy play solves 1 to 4 only. Every other solvable puzzle needs at least one setup move.
Impossible: 19, 20, 21, 22, 23, 25, 27.
Par equals (n − 1)² in 24 (three letters, n = 3) and in 28 to 32 (the Černý automata C₃ to C₆, and C₄ as a belt). Section 3.5 has no puzzle: its workshop is the challenge.

## The puzzles

### 1. The broken remote  (`remote-home`)

- **Setting.** Broken remote. The TV screen has gone black, but the TV still works. It is on one of five channels and you cannot see which.
- **Rules, in a child's words.** *Next*: goes to the next channel. After channel 5 comes channel 1. *Home*: jumps to channel 1 from anywhere.
- **Goal.** Be sure which channel the TV is on.
- **Hidden automaton.** States: 1, 2, 3, 4, 5 (5). Letters: n = Next, h = Home.

  | state | n | h |
  |---|---|---|
  | 1 | 2 | 1 |
  | 2 | 3 | 1 |
  | 3 | 4 | 1 |
  | 4 | 5 | 1 |
  | 5 | 1 | 1 |

- **Shortest reset (BFS).** `h`, 1 letters (1 merging, 0 setup).
- **Par.** 1. **Difficulty.** 1 of 5. **Met in.** `#sp-1`.
- **Idea.** A reset letter: one move sends every state to the same state. A cyclic shift alone never helps.

### 2. The lift with no numbers  (`elevator-5`)

- **Setting.** Lift. You are inside a lift with no windows, and the floor display is broken. The building has a ground floor G and floors 1 to 4.
- **Rules, in a child's words.** *Up 2*: goes up two floors, or as far as the top floor if that is nearer. *Down 1*: goes down one floor. On the ground floor it stays.
- **Goal.** Be sure which floor the lift is on.
- **Hidden automaton.** States: G, 1, 2, 3, 4 (5). Letters: u = Up 2, d = Down 1.

  | state | u | d |
  |---|---|---|
  | G | 2 | G |
  | 1 | 3 | G |
  | 2 | 4 | 1 |
  | 3 | 4 | 2 |
  | 4 | 4 | 3 |

- **Shortest reset (BFS).** `uu`, 2 letters (2 merging, 0 setup).
- **Par.** 2. **Difficulty.** 1 of 5. **Met in.** `#sp-1`.
- **Idea.** Several reset words exist; the reset threshold is the length of a shortest one.

### 3. The marble tray  (`tilt-open`)

- **Setting.** Marble maze. A marble lies on a tray with nine squares and a rim. A cloth covers the tray. When you tilt the tray, the marble rolls until the rim stops it.
- **Rules, in a child's words.** *Tilt up*: the marble rolls up the picture until something stops it. *Tilt right*: the marble rolls right until something stops it. *Tilt down*: the marble rolls down the picture until something stops it. *Tilt left*: the marble rolls left until something stops it.
- **Goal.** Be sure which square the marble is in.
- **Hidden automaton.** States: 1, 2, 3, 4, 5, 6, 7, 8, 9 (9). Letters: u = Tilt up, r = Tilt right, d = Tilt down, l = Tilt left.

  | state | u | r | d | l |
  |---|---|---|---|---|
  | 1 | 1 | 3 | 7 | 1 |
  | 2 | 2 | 3 | 8 | 1 |
  | 3 | 3 | 3 | 9 | 1 |
  | 4 | 1 | 6 | 7 | 4 |
  | 5 | 2 | 6 | 8 | 4 |
  | 6 | 3 | 6 | 9 | 4 |
  | 7 | 1 | 9 | 7 | 7 |
  | 8 | 2 | 9 | 8 | 7 |
  | 9 | 3 | 9 | 9 | 7 |

- **Shortest reset (BFS).** `ur`, 2 letters (2 merging, 0 setup).
- **Par.** 2. **Difficulty.** 1 of 5. **Met in.** `#sp-1`.
- **Idea.** A letter with a small image merges many states at once; a corner is reached in two letters.

### 4. Robot in a dark corridor  (`corridor-4`)

- **Setting.** Robot in the dark. A robot stands in one of four rooms in a row. The lights are out and its camera is broken. You can only radio it commands.
- **Rules, in a child's words.** *Left*: rolls one room to the left. In room 1 it bumps the wall and stays. *Right*: rolls one room to the right. In room 4 it bumps the wall and stays.
- **Goal.** Be sure which room the robot is in.
- **Hidden automaton.** States: 1, 2, 3, 4 (4). Letters: l = Left, r = Right.

  | state | l | r |
  |---|---|---|
  | 1 | 1 | 2 |
  | 2 | 1 | 3 |
  | 3 | 2 | 4 |
  | 4 | 3 | 4 |

- **Shortest reset (BFS).** `lll`, 3 letters (3 merging, 0 setup).
- **Par.** 3. **Difficulty.** 1 of 5. **Met in.** `#sp-1`.
- **Idea.** Merging at a wall: two states with the same image. The shortest reset has n − 1 letters because the end rooms start n − 1 apart.

### 5. The block on the belt  (`belt-gate`)

- **Setting.** Conveyor. A square block with one peg rides a conveyor belt that runs to the right. The peg points forwards, down, backwards or up, and no camera can see which.
- **Rules, in a child's words.** *Gate*: two rails catch a peg that sticks out sideways and drag it round to the back. A peg pointing forwards or backwards slips through. *Turn*: a turntable gives the block a quarter turn clockwise.
- **Goal.** Be sure which way the peg points.
- **Hidden automaton.** States: forwards, down, backwards, up (4). Letters: g = Gate, t = Turn.

  | state | g | t |
  |---|---|---|
  | forwards | forwards | down |
  | down | backwards | backwards |
  | backwards | backwards | up |
  | up | backwards | forwards |

- **Shortest reset (BFS).** `gtg`, 3 letters (2 merging, 1 setup).
- **Par.** 3. **Difficulty.** 2 of 5. **Met in.** `#s0-1`.
- **Idea.** The prologue's automaton: a setup letter (a permutation) between two merging letters.

### 6. Three cups and a ball  (`cups-3`)

- **Setting.** Cups and ball. A ball is under one of three cups. You did not see which. You may not lift a cup, but you may move the cups.
- **Rules, in a child's words.** *Tip*: tip the right-hand cup towards the middle. If the ball is under it, the ball rolls under the middle cup. *Round*: slide every cup one place to the right, ball and all. The cup pushed off the right end goes to the left end.
- **Goal.** Be sure which cup hides the ball.
- **Hidden automaton.** States: left, middle, right (3). Letters: t = Tip, r = Round.

  | state | t | r |
  |---|---|---|
  | left | left | middle |
  | middle | middle | right |
  | right | middle | left |

- **Shortest reset (BFS).** `trt`, 3 letters (2 merging, 1 setup).
- **Par.** 3. **Difficulty.** 2 of 5. **Met in.** `#sp-2`.
- **Idea.** A setup move: a letter that merges nothing now and makes the next merge possible.

### 7. Robot in a dark building  (`building-6`)

- **Setting.** Robot in the dark. Six rooms, two floors of a doll's house seen from the front. Thick lines are walls. The robot goes where it is told unless a wall is in the way; then it stays.
- **Rules, in a child's words.** *Up*: moves one room up, if nothing is in the way. *Right*: moves one room to the right, if no wall is in the way. *Down*: moves one room down, if nothing is in the way. *Left*: moves one room to the left, if no wall is in the way.
- **Goal.** Be sure which room the robot is in.
- **Hidden automaton.** States: 1, 2, 3, 4, 5, 6 (6). Letters: u = Up, r = Right, d = Down, l = Left.

  | state | u | r | d | l |
  |---|---|---|---|---|
  | 1 | 1 | 1 | 4 | 1 |
  | 2 | 2 | 3 | 5 | 2 |
  | 3 | 3 | 3 | 6 | 2 |
  | 4 | 1 | 5 | 4 | 4 |
  | 5 | 2 | 5 | 5 | 4 |
  | 6 | 3 | 6 | 6 | 6 |

- **Shortest reset (BFS).** `uldr`, 4 letters (3 merging, 1 setup).
- **Par.** 4. **Difficulty.** 2 of 5. **Met in.** `#sp-2`.
- **Idea.** Merging in two dimensions; the order of the letters matters.

### 8. The fog train  (`train-5`)

- **Setting.** Train on a loop. A toy train runs clockwise round a loop with five stations. Fog hides it. Stations A and C are big stations with a star.
- **Rules, in a child's words.** *Express*: the train runs on, past the small stations, and stops at the next big station. *Chug*: the train moves on one station.
- **Goal.** Be sure which station the train is at.
- **Hidden automaton.** States: A, B, C, D, E (5). Letters: e = Express, c = Chug.

  | state | e | c |
  |---|---|---|
  | A | C | B |
  | B | C | C |
  | C | A | D |
  | D | A | E |
  | E | A | A |

- **Shortest reset (BFS).** `ecce`, 4 letters (2 merging, 2 setup).
- **Par.** 4. **Difficulty.** 2 of 5. **Met in.** `#sp-2`.
- **Idea.** Two setup letters in a row; the merging letter only works from the right position.

### 9. Three lamps behind a curtain  (`lamps-3`)

- **Setting.** Lamps. Three lamps stand on a turntable behind a curtain. Each is on or off, so there are eight patterns they could show. The little pictures show all eight; the lamp at the bottom of each picture is the one at the front.
- **Rules, in a child's words.** *Snuff*: switches off the lamp at the front. If it was off already, nothing happens. *Turn*: the table turns a third of the way round, and another lamp comes to the front.
- **Goal.** Be sure of all three lamps.
- **Hidden automaton.** States: 000, 001, 010, 011, 100, 101, 110, 111 (8). Letters: s = Snuff, t = Turn.

  | state | s | t |
  |---|---|---|
  | 000 | 000 | 000 |
  | 001 | 001 | 100 |
  | 010 | 010 | 001 |
  | 011 | 011 | 101 |
  | 100 | 000 | 010 |
  | 101 | 001 | 110 |
  | 110 | 010 | 011 |
  | 111 | 011 | 111 |

- **Shortest reset (BFS).** `ststs`, 5 letters (3 merging, 2 setup).
- **Par.** 5. **Difficulty.** 3 of 5. **Met in.** `#sp-2`.
- **Idea.** States need not be places: a state is a whole configuration. Each merging letter halves the set.

### 10. Simon says: huddle!  (`simon-5`)

- **Setting.** Simon says. Five tiles in a row, and a player on each. Here nothing is hidden. Simon calls, and every player obeys at the same time.
- **Rules, in a child's words.** *Huddle*: players on the two end tiles step one tile inwards. Everybody else stays. *Shuffle*: everybody steps one tile to the right. Players on tile 5 run round to tile 1.
- **Goal.** Get the whole class onto one tile.
- **Hidden automaton.** States: 1, 2, 3, 4, 5 (5). Letters: h = Huddle, s = Shuffle.

  | state | h | s |
  |---|---|---|
  | 1 | 2 | 2 |
  | 2 | 2 | 3 |
  | 3 | 3 | 4 |
  | 4 | 4 | 5 |
  | 5 | 4 | 1 |

- **Shortest reset (BFS).** `hshsh`, 5 letters (3 merging, 2 setup).
- **Par.** 5. **Difficulty.** 3 of 5. **Met in.** `#sp-2`.
- **Idea.** The subset view made concrete: all tokens are real and move together.

### 11. The hamster and the two bells  (`hamster-1`)

- **Setting.** Hamster tubes. A hamster lives in four dens joined by coloured one-way tubes. It hides, so you never see it. It has learned two bells.
- **Rules, in a child's words.** *Blue bell*: the hamster runs through the blue tube out of its den. *Red bell*: the hamster runs through the red tube out of its den. A den with no red tube has a red wheel instead: the hamster runs in the wheel and stays.
- **Goal.** Be sure which den the hamster is in.
- **Hidden automaton.** States: A, B, C, D (4). Letters: a = Blue bell, b = Red bell.

  | state | a | b |
  |---|---|---|
  | A | B | D |
  | B | C | B |
  | C | A | C |
  | D | A | D |

- **Shortest reset (BFS).** `baba`, 4 letters (3 merging, 1 setup).
- **Par.** 4. **Difficulty.** 3 of 5. **Met in.** `#sp-3`.
- **Idea.** The transition diagram itself, as a habitat. One setup move, three merges.

### 12. The marble maze  (`tilt-walls`)

- **Setting.** Marble maze. The marble tray again, with three little walls glued on. The marble rolls until the rim or a wall stops it.
- **Rules, in a child's words.** *Tilt up*: the marble rolls up the picture until something stops it. *Tilt right*: the marble rolls right until something stops it. *Tilt down*: the marble rolls down the picture until something stops it. *Tilt left*: the marble rolls left until something stops it.
- **Goal.** Be sure which square the marble is in.
- **Hidden automaton.** States: 1, 2, 3, 4, 5, 6, 7, 8, 9 (9). Letters: u = Tilt up, r = Tilt right, d = Tilt down, l = Tilt left.

  | state | u | r | d | l |
  |---|---|---|---|---|
  | 1 | 1 | 1 | 7 | 1 |
  | 2 | 2 | 3 | 5 | 2 |
  | 3 | 3 | 3 | 9 | 2 |
  | 4 | 1 | 6 | 7 | 4 |
  | 5 | 2 | 6 | 5 | 4 |
  | 6 | 3 | 6 | 9 | 4 |
  | 7 | 1 | 8 | 7 | 7 |
  | 8 | 8 | 8 | 8 | 7 |
  | 9 | 3 | 9 | 9 | 9 |

- **Shortest reset (BFS).** `uldlu`, 5 letters (4 merging, 1 setup).
- **Par.** 5. **Difficulty.** 3 of 5. **Met in.** `#sp-3`.
- **Idea.** A small change of the table changes the reset threshold a lot.

### 13. Four cups and a ball  (`cups-4`)

- **Setting.** Cups and ball. The cups-and-ball trick with four cups. The moves are the same as with three.
- **Rules, in a child's words.** *Tip*: tip the right-hand cup towards its neighbour. If the ball is under it, the ball rolls under the neighbour. *Round*: slide every cup one place to the right, ball and all. The cup pushed off the right end goes to the left end.
- **Goal.** Be sure which cup hides the ball.
- **Hidden automaton.** States: 1, 2, 3, 4 (4). Letters: t = Tip, r = Round.

  | state | t | r |
  |---|---|---|
  | 1 | 1 | 2 |
  | 2 | 2 | 3 |
  | 3 | 3 | 4 |
  | 4 | 3 | 1 |

- **Shortest reset (BFS).** `trtrt`, 5 letters (3 merging, 2 setup).
- **Par.** 5. **Difficulty.** 3 of 5. **Met in.** `#sp-3`.
- **Idea.** A family of puzzles: the threshold grows with the number of states (3 letters for three cups, 5 for four).

### 14. Frogs and the snake  (`frog-ring-5`)

- **Setting.** Frog pond. Five lily pads lie in a ring, and a frog sits on one of them in the dark. A snake lives between pads 1 and 2, the two dark pads.
- **Rules, in a child's words.** *Hop*: the frog hops to the next pad, clockwise. *Snake*: the snake pops up. A frog on pad 1 or pad 2 leaps to pad 3. A frog anywhere else has not seen it and stays.
- **Goal.** Be sure which lily pad the frog is on.
- **Hidden automaton.** States: 1, 2, 3, 4, 5 (5). Letters: h = Hop, s = Snake.

  | state | h | s |
  |---|---|---|
  | 1 | 2 | 3 |
  | 2 | 3 | 3 |
  | 3 | 4 | 3 |
  | 4 | 5 | 4 |
  | 5 | 1 | 5 |

- **Shortest reset (BFS).** `shhhs`, 5 letters (2 merging, 3 setup).
- **Par.** 5. **Difficulty.** 3 of 5. **Met in.** `#sp-3`.
- **Idea.** Setup moves outnumber payoff moves: the merging letter acts in one place only.

### 15. The dark house with nine rooms  (`building-9`)

- **Setting.** Robot in the dark. A bigger doll's house: nine rooms on three floors, and four walls. The robot moves one room at a time and stays where it is when a wall or the outside of the house is in the way.
- **Rules, in a child's words.** *Up*: moves one room up, if nothing is in the way. *Right*: moves one room to the right, if no wall is in the way. *Down*: moves one room down, if nothing is in the way. *Left*: moves one room to the left, if no wall is in the way.
- **Goal.** Be sure which room the robot is in.
- **Hidden automaton.** States: 1, 2, 3, 4, 5, 6, 7, 8, 9 (9). Letters: u = Up, r = Right, d = Down, l = Left.

  | state | u | r | d | l |
  |---|---|---|---|---|
  | 1 | 1 | 1 | 4 | 1 |
  | 2 | 2 | 3 | 5 | 2 |
  | 3 | 3 | 3 | 6 | 2 |
  | 4 | 1 | 5 | 7 | 4 |
  | 5 | 2 | 5 | 5 | 4 |
  | 6 | 3 | 6 | 9 | 6 |
  | 7 | 4 | 7 | 7 | 7 |
  | 8 | 8 | 9 | 8 | 8 |
  | 9 | 6 | 9 | 9 | 8 |

- **Shortest reset (BFS).** `ruuldr`, 6 letters (5 merging, 1 setup).
- **Par.** 6. **Difficulty.** 4 of 5. **Met in.** `#s2-4`.
- **Idea.** Planning: each letter should be chosen for what it makes possible later.

### 16. The stubborn lift  (`elevator-6`)

- **Setting.** Lift. An old lift in a building with a ground floor G and floors 1 to 5. It is stubborn: if it cannot make the whole trip, it does not move at all.
- **Rules, in a child's words.** *Up 3*: goes up exactly three floors. If there are not three floors above, it stays. *Down 2*: goes down exactly two floors. If there are not two floors below, it stays.
- **Goal.** Be sure which floor the lift is on.
- **Hidden automaton.** States: G, 1, 2, 3, 4, 5 (6). Letters: u = Up 3, d = Down 2.

  | state | u | d |
  |---|---|---|
  | G | 3 | G |
  | 1 | 4 | 1 |
  | 2 | 5 | G |
  | 3 | 3 | 1 |
  | 4 | 4 | 2 |
  | 5 | 5 | 3 |

- **Shortest reset (BFS).** `ddudududd`, 9 letters (3 merging, 6 setup).
- **Par.** 9. **Difficulty.** 4 of 5. **Met in.** `#s2-4`.
- **Idea.** The last pair is the expensive one: two adjacent states that most letters move in parallel.

### 17. The remote with a Skip button  (`remote-skip`)

- **Setting.** Broken remote. The black TV again. The Home button has fallen off. Channels 2 and 4 show only adverts, and there is a button for skipping them.
- **Rules, in a child's words.** *Next*: goes to the next channel. After channel 5 comes channel 1. *Skip*: on an advert channel (2 or 4) it jumps to the next channel. On any other channel it does nothing.
- **Goal.** Be sure which channel the TV is on.
- **Hidden automaton.** States: 1, 2, 3, 4, 5 (5). Letters: n = Next, s = Skip.

  | state | n | s |
  |---|---|---|
  | 1 | 2 | 1 |
  | 2 | 3 | 3 |
  | 3 | 4 | 3 |
  | 4 | 5 | 5 |
  | 5 | 1 | 5 |

- **Shortest reset (BFS).** `snnsnsnns`, 9 letters (3 merging, 6 setup).
- **Par.** 9. **Difficulty.** 4 of 5. **Met in.** `#s2-4`.
- **Idea.** The same states with a weaker merging letter: the threshold jumps from 1 to 9.

### 18. The lock with a spring  (`lock-5`)

- **Setting.** Combination lock. A bicycle lock has one dial with the numbers 0 to 4, and its window is taped over. To open it you must first know where the dial is. The odd numbers, 1 and 3, sit on a spring.
- **Rules, in a child's words.** *Click*: turns the dial on by one number. After 4 comes 0. *Squeeze*: if the dial is at an odd number, the spring pushes it back by one. At an even number nothing happens.
- **Goal.** Be sure which number the dial is at.
- **Hidden automaton.** States: 0, 1, 2, 3, 4 (5). Letters: t = Click, s = Squeeze.

  | state | t | s |
  |---|---|---|
  | 0 | 1 | 0 |
  | 1 | 2 | 0 |
  | 2 | 3 | 2 |
  | 3 | 4 | 2 |
  | 4 | 0 | 4 |

- **Shortest reset (BFS).** `ststtttsts`, 10 letters (3 merging, 7 setup).
- **Par.** 10. **Difficulty.** 4 of 5. **Met in.** `#s2-4`.
- **Idea.** A long reset word: the stubborn pair must be carried once round the cycle.

### 19. The shuffler  (`cups-swaps`)

- **Setting.** Cups and ball. Three cups and a ball again. This time the only moves are swaps: two cups change places, and the ball travels with its cup.
- **Rules, in a child's words.** *Swap left pair*: the left and middle cups change places. *Swap right pair*: the middle and right cups change places.
- **Goal.** Be sure which cup hides the ball. Or decide that it cannot be done.
- **Hidden automaton.** States: left, middle, right (3). Letters: a = Swap left pair, b = Swap right pair.

  | state | a | b |
  |---|---|---|
  | left | middle | left |
  | middle | left | right |
  | right | right | middle |

- **Shortest reset (BFS).** None: not synchronizing. A swap never puts two possibilities under the same cup. Three possible balls go to three different cups, every time. Shuffling loses no information, so it never gives you any.
- **Par.** none; three stars for answering "It cannot be done". **Difficulty.** 2 of 5. **Met in.** `#s5-1`.
- **Idea.** Not synchronizing: every letter is a permutation, so no two states ever merge.

### 20. The fog train on a bigger loop  (`train-6`)

- **Setting.** Train on a loop. The fog train has a new loop with six stations. The big stations are A and D, on opposite sides of the loop.
- **Rules, in a child's words.** *Express*: the train runs on, past the small stations, and stops at the next big station. *Chug*: the train moves on one station.
- **Goal.** Be sure which station the train is at. Or decide that it cannot be done.
- **Hidden automaton.** States: A, B, C, D, E, F (6). Letters: e = Express, c = Chug.

  | state | e | c |
  |---|---|---|
  | A | D | B |
  | B | D | C |
  | C | D | D |
  | D | A | E |
  | E | A | F |
  | F | A | A |

- **Shortest reset (BFS).** None: not synchronizing. Think of two trains on exactly opposite sides of the loop. After a Chug they are still opposite. After an Express they are at the two big stations, which are opposite too. Two possibilities that start opposite stay opposite for ever, so they never become one.
- **Par.** none; three stars for answering "It cannot be done". **Difficulty.** 3 of 5. **Met in.** `#s5-1`.
- **Idea.** Not synchronizing: a symmetry keeps a pair of states apart. One stuck pair is enough.

### 21. The hamster with two nests  (`hamster-nests`)

- **Setting.** Hamster tubes. Another hamster house, with five dens. Dens B and D are cosy nests: both bells there only spin a wheel.
- **Rules, in a child's words.** *Blue bell*: the hamster runs through the blue tube out of its den, or in the blue wheel if there is no blue tube. *Red bell*: the hamster runs through the red tube out of its den, or in the red wheel if there is no red tube.
- **Goal.** Be sure which den the hamster is in. Or decide that it cannot be done.
- **Hidden automaton.** States: A, B, C, D, E (5). Letters: a = Blue bell, b = Red bell.

  | state | a | b |
  |---|---|---|
  | A | B | C |
  | B | B | B |
  | C | D | C |
  | D | D | D |
  | E | A | C |

- **Shortest reset (BFS).** None: not synchronizing. A hamster in nest B never leaves it, and a hamster in nest D never leaves it. Those two possibilities can never meet. At best you get down to two.
- **Par.** none; three stars for answering "It cannot be done". **Difficulty.** 2 of 5. **Met in.** `#s5-6`.
- **Idea.** Not synchronizing: two different sink states. A reset word can end in only one state.

### 22. The marble tray with a box  (`tilt-box`)

- **Setting.** Marble maze. Somebody has built a little box round the middle square of the marble tray.
- **Rules, in a child's words.** *Tilt up*: the marble rolls up the picture until something stops it. *Tilt right*: the marble rolls right until something stops it. *Tilt down*: the marble rolls down the picture until something stops it. *Tilt left*: the marble rolls left until something stops it.
- **Goal.** Be sure which square the marble is in. Or decide that it cannot be done.
- **Hidden automaton.** States: 1, 2, 3, 4, 5, 6, 7, 8, 9 (9). Letters: u = Tilt up, r = Tilt right, d = Tilt down, l = Tilt left.

  | state | u | r | d | l |
  |---|---|---|---|---|
  | 1 | 1 | 3 | 7 | 1 |
  | 2 | 2 | 3 | 2 | 1 |
  | 3 | 3 | 3 | 9 | 1 |
  | 4 | 1 | 4 | 7 | 4 |
  | 5 | 5 | 5 | 5 | 5 |
  | 6 | 3 | 6 | 9 | 6 |
  | 7 | 1 | 9 | 7 | 7 |
  | 8 | 8 | 9 | 8 | 7 |
  | 9 | 3 | 9 | 9 | 7 |

- **Shortest reset (BFS).** None: not synchronizing. A marble inside the box stays inside, and a marble outside never gets in. The marble in the box and any marble outside it are two possibilities that never meet.
- **Par.** none; three stars for answering "It cannot be done". **Difficulty.** 2 of 5. **Met in.** `#s5-6`.
- **Idea.** Not synchronizing: the automaton falls into two parts that never mix.

### 23. Two lamps in a locked room  (`lamps-2`)

- **Setting.** Lamps. Two lamps, left and right, in a room you cannot see into. Each is on or off: four patterns. In the little pictures the left lamp is on the left.
- **Rules, in a child's words.** *Flip*: the left lamp changes: on becomes off, off becomes on. *Match*: the right lamp becomes the same as the left lamp.
- **Goal.** Be sure of both lamps. Or decide that it cannot be done.
- **Hidden automaton.** States: both off, only right on, only left on, both on (4). Letters: f = Flip, m = Match.

  | state | f | m |
  |---|---|---|
  | both off | only left on | both off |
  | only right on | both on | both off |
  | only left on | both off | both on |
  | both on | only right on | both on |

- **Shortest reset (BFS).** None: not synchronizing. Imagine a second room in which every lamp is the opposite of the lamp in the first. Flip and Match keep the two rooms opposite. So whatever you press, a pattern and its opposite are both still possible, and you never get below two.
- **Par.** none; three stars for answering "It cannot be done". **Difficulty.** 3 of 5. **Met in.** `#s5-6`.
- **Idea.** Not synchronizing: the complement symmetry commutes with every letter. Partial information is possible; full reset is not.

### 24. The shuffler learns to tip  (`cups-swaps-tip`)

- **Setting.** Cups and ball. The shuffler's two swaps, and one new move.
- **Rules, in a child's words.** *Swap left pair*: the left and middle cups change places. *Swap right pair*: the middle and right cups change places. *Tip*: tip the left-hand cup towards the middle. If the ball is under it, the ball rolls under the middle cup.
- **Goal.** Be sure which cup hides the ball. Or decide that it cannot be done.
- **Hidden automaton.** States: left, middle, right (3). Letters: a = Swap left pair, b = Swap right pair, t = Tip.

  | state | a | b | t |
  |---|---|---|---|
  | left | middle | left | middle |
  | middle | left | right | middle |
  | right | right | middle | right |

- **Shortest reset (BFS).** `tabt`, 4 letters (2 merging, 2 setup).
- **Par.** 4. **Difficulty.** 3 of 5. **Met in.** `#s5-6`.
- **Idea.** A single non-permutation letter plus enough permutations gives a synchronizing automaton. With three letters it reaches (3 − 1)² = 4.

### 25. Simon says: cross over!  (`mats-4`)

- **Setting.** Simon says. Four mats in a circle: red, yellow, green and blue, with a player on each. Simon has two calls.
- **Rules, in a child's words.** *Cross over*: everybody runs to the mat on the opposite side of the circle. *Reds move*: players on the red mat step onto the yellow mat. Everybody else stays.
- **Goal.** Get the whole class onto one mat. Or decide that it cannot be done.
- **Hidden automaton.** States: red, yellow, green, blue (4). Letters: x = Cross over, r = Reds move.

  | state | x | r |
  |---|---|---|
  | red | green | yellow |
  | yellow | blue | yellow |
  | green | red | green |
  | blue | yellow | blue |

- **Shortest reset (BFS).** None: not synchronizing. Watch the players on yellow and on blue. Cross over swaps their two mats. Reds move does not touch them. So there is always somebody on yellow and somebody on blue.
- **Par.** none; three stars for answering "It cannot be done". **Difficulty.** 3 of 5. **Met in.** `#s5-6`.
- **Idea.** Not synchronizing: a pair of states that every letter maps to itself as a pair.

### 26. Simon says: one more call  (`mats-4c`)

- **Setting.** Simon says. The four mats again. Simon has learned a third call.
- **Rules, in a child's words.** *Cross over*: everybody runs to the mat on the opposite side of the circle. *Reds move*: players on the red mat step onto the yellow mat. Everybody else stays. *Clockwise*: everybody steps onto the next mat, clockwise.
- **Goal.** Get the whole class onto one mat. Or decide that it cannot be done.
- **Hidden automaton.** States: red, yellow, green, blue (4). Letters: x = Cross over, r = Reds move, c = Clockwise.

  | state | x | r | c |
  |---|---|---|---|
  | red | green | yellow | yellow |
  | yellow | blue | yellow | green |
  | green | red | green | blue |
  | blue | yellow | blue | red |

- **Shortest reset (BFS).** `rxcrxcr`, 7 letters (3 merging, 4 setup).
- **Par.** 7. **Difficulty.** 4 of 5. **Met in.** `#s5-6`.
- **Idea.** Adding a permutation letter can make an automaton synchronizing.

### 27. The lock with six numbers  (`lock-6`)

- **Setting.** Combination lock. The same kind of lock, with the numbers 0 to 5. The odd numbers 1, 3 and 5 sit on the spring.
- **Rules, in a child's words.** *Click*: turns the dial on by one number. After 5 comes 0. *Squeeze*: if the dial is at an odd number, the spring pushes it back by one. At an even number nothing happens.
- **Goal.** Be sure which number the dial is at. Or decide that it cannot be done.
- **Hidden automaton.** States: 0, 1, 2, 3, 4, 5 (6). Letters: t = Click, s = Squeeze.

  | state | t | s |
  |---|---|---|
  | 0 | 1 | 0 |
  | 1 | 2 | 0 |
  | 2 | 3 | 2 |
  | 3 | 4 | 2 |
  | 4 | 5 | 4 |
  | 5 | 0 | 4 |

- **Shortest reset (BFS).** None: not synchronizing. Follow two possibilities that are two numbers apart, such as 0 and 2. Click moves both on by one: still two apart. Squeeze moves both back or neither, because they are both odd or both even: still two apart. With six numbers that never changes, even past the step from 5 to 0. Two apart is not together.
- **Par.** none; three stars for answering "It cannot be done". **Difficulty.** 4 of 5. **Met in.** `#s5-6`.
- **Idea.** Not synchronizing: a stuck pair. Synchronizability can depend on arithmetic (here, n even).

### 28. The round building, three rooms  (`round-3`)

- **Setting.** Round building. Three rooms in a ring, and a robot in the dark. A chute leads from room 2 down into room 0.
- **Rules, in a child's words.** *Walk*: the robot walks into the next room, clockwise. *Chute*: a robot in room 2 slides down the chute into room 0. A robot in any other room stays.
- **Goal.** Be sure which room the robot is in.
- **Hidden automaton.** States: 0, 1, 2 (3). Letters: a = Walk, b = Chute.

  | state | a | b |
  |---|---|---|
  | 0 | 1 | 0 |
  | 1 | 2 | 1 |
  | 2 | 0 | 0 |

- **Shortest reset (BFS).** `baab`, 4 letters (2 merging, 2 setup).
- **Par.** 4. **Difficulty.** 3 of 5. **Met in.** `#s6-1`.
- **Idea.** The Černý automaton C₃, with reset threshold 4 = (3 − 1)².

### 29. The round building, four rooms  (`round-4`)

- **Setting.** Round building. Four rooms in a ring. The chute leads from room 3 into room 0.
- **Rules, in a child's words.** *Walk*: the robot walks into the next room, clockwise. *Chute*: a robot in room 3 slides down the chute into room 0. A robot in any other room stays.
- **Goal.** Be sure which room the robot is in.
- **Hidden automaton.** States: 0, 1, 2, 3 (4). Letters: a = Walk, b = Chute.

  | state | a | b |
  |---|---|---|
  | 0 | 1 | 0 |
  | 1 | 2 | 1 |
  | 2 | 3 | 2 |
  | 3 | 0 | 0 |

- **Shortest reset (BFS).** `baaabaaab`, 9 letters (3 merging, 6 setup).
- **Par.** 9. **Difficulty.** 4 of 5. **Met in.** `#puzzles`.
- **Idea.** The Černý automaton C₄, with reset threshold 9 = (4 − 1)².

### 30. The round building, five rooms  (`round-5`)

- **Setting.** Round building. Five rooms in a ring. The chute leads from room 4 into room 0.
- **Rules, in a child's words.** *Walk*: the robot walks into the next room, clockwise. *Chute*: a robot in room 4 slides down the chute into room 0. A robot in any other room stays.
- **Goal.** Be sure which room the robot is in.
- **Hidden automaton.** States: 0, 1, 2, 3, 4 (5). Letters: a = Walk, b = Chute.

  | state | a | b |
  |---|---|---|
  | 0 | 1 | 0 |
  | 1 | 2 | 1 |
  | 2 | 3 | 2 |
  | 3 | 4 | 3 |
  | 4 | 0 | 0 |

- **Shortest reset (BFS).** `baaaabaaaabaaaab`, 16 letters (4 merging, 12 setup).
- **Par.** 16. **Difficulty.** 5 of 5. **Met in.** `#s6-2`.
- **Idea.** The Černý automaton C₅, with reset threshold 16 = (5 − 1)².

### 31. The round building, six rooms  (`round-6`)

- **Setting.** Round building. Six rooms in a ring, and the chute from room 5 into room 0. This is the longest puzzle in the book.
- **Rules, in a child's words.** *Walk*: the robot walks into the next room, clockwise. *Chute*: a robot in room 5 slides down the chute into room 0. A robot in any other room stays.
- **Goal.** Be sure which room the robot is in.
- **Hidden automaton.** States: 0, 1, 2, 3, 4, 5 (6). Letters: a = Walk, b = Chute.

  | state | a | b |
  |---|---|---|
  | 0 | 1 | 0 |
  | 1 | 2 | 1 |
  | 2 | 3 | 2 |
  | 3 | 4 | 3 |
  | 4 | 5 | 4 |
  | 5 | 0 | 0 |

- **Shortest reset (BFS).** `baaaaabaaaaabaaaaabaaaaab`, 25 letters (5 merging, 20 setup).
- **Par.** 25. **Difficulty.** 5 of 5. **Met in.** `#s6-2`.
- **Idea.** The Černý automaton C₆, with reset threshold 25 = (6 − 1)².

### 32. A badly designed belt  (`belt-kick`)

- **Setting.** Conveyor. The block on the belt again, with a worse tool than the gate. The flipper only reaches a peg that points up.
- **Rules, in a child's words.** *Kick*: a flipper kicks a peg that points up round to the front. Any other peg passes untouched. *Turn*: a turntable gives the block a quarter turn clockwise.
- **Goal.** Be sure which way the peg points.
- **Hidden automaton.** States: forwards, down, backwards, up (4). Letters: k = Kick, t = Turn.

  | state | k | t |
  |---|---|---|
  | forwards | forwards | down |
  | down | down | backwards |
  | backwards | backwards | up |
  | up | forwards | forwards |

- **Shortest reset (BFS).** `ktttktttk`, 9 letters (3 merging, 6 setup).
- **Par.** 9. **Difficulty.** 4 of 5. **Met in.** `#s6-5`.
- **Idea.** The same automaton C₄ in another setting: only the table matters.

### 33. The haunted house  (`ghost-house`)

- **Setting.** Haunted house. Two ghostly noises haunt an old house, a Singing and a Laughter. Each minute each one is either sounding or silent. The owner is away. You write a letter of instructions for the housekeeper, who cannot hear ghosts at all, so the letter must work whatever the ghosts are doing when it arrives. In the little pictures the left lamp is the Singing and the right lamp is the Laughter. Each minute the letter says what to do.
- **Rules, in a child's words.** *Nothing*: the Singing goes on as it was. The Laughter does the opposite of what the Singing was doing at the start of the minute. *Organ*: if the Laughter was silent, the Singing changes; if not, it goes on as it was. There is no incense, so the Laughter does the opposite of what the Singing was doing at the start of the minute. *Incense*: the Singing goes on as it was. The Laughter copies what the Singing was doing at the start of the minute. *Organ and incense*: if the Laughter was silent, the Singing changes; if not, it goes on as it was. The Laughter copies what the Singing was doing at the start of the minute.
- **Goal.** Write a letter after which you are sure what the ghosts are doing. Then try again, and end with a quiet house.
- **Hidden automaton.** States: quiet, only the Laughter, only the Singing, both (4). Letters: n = Nothing, o = Organ, i = Incense, b = Organ and incense.

  | state | n | o | i | b |
  |---|---|---|---|---|
  | quiet | only the Laughter | both | quiet | only the Singing |
  | only the Laughter | only the Laughter | only the Laughter | quiet | quiet |
  | only the Singing | only the Singing | quiet | both | only the Laughter |
  | both | only the Singing | only the Singing | both | both |

- **Shortest reset (BFS).** `noi`, 3 letters (2 merging, 1 setup).
- **Par.** 3. **Difficulty.** 3 of 5. **Met in.** `#s6-5`.
- **Idea.** Ashby (1956), An Introduction to Cybernetics, §4/15 Ex. 1; the earliest synchronizing automaton Volkov could trace [V08]; Ashby starts from both sounding. rt = 3, eight shortest reset words, two of them end in silence (noi, nbi). Organ and Organ-and-incense are permutations.

### 34. Lost in the beeps  (`beeps-4`)

- **Setting.** Beep code. A radio sends letters as beeps, with no gaps: A is short short, B short long, C long short, D long long short, E long long long. A listener has lost count and does not know how far into the current letter they are. You are the sender. In the picture, start is the start of a letter, S is after a short beep, L after one long beep, LL after two long beeps.
- **Rules, in a child's words.** *Short beep*: at the start of a letter, the listener has now heard one short beep. After one beep, a short beep ends a letter (A or C). After two long beeps, it ends a D. *Long beep*: at the start of a letter, the listener has now heard one long beep. After a short beep, a long beep ends a B. After one long beep, the listener has heard two. After two long beeps, it ends an E.
- **Goal.** Send beeps until you are sure where the listener is.
- **Hidden automaton.** States: start, S, L, LL (4). Letters: s = Short beep, l = Long beep.

  | state | s | l |
  |---|---|---|
  | start | S | L |
  | S | start | start |
  | L | start | LL |
  | LL | start | start |

- **Shortest reset (BFS).** `slls`, 4 letters (2 merging, 2 setup).
- **Par.** 4. **Difficulty.** 3 of 5. **Met in.** `#s6-5`.
- **Idea.** Decoder of the maximal prefix code {00, 01, 10, 110, 111} (Biskup's thesis, code C1); 0110 is its unique shortest synchronizing string. rt = 4.

### 35. Directions from anywhere  (`town-4`)

- **Setting.** Coloured town. A friend is lost in a town with four crossroads. From each crossroads two one-way roads lead out, one blue and one red. The phone line is bad: you can only send a list of colours.
- **Rules, in a child's words.** *Blue*: your friend takes the blue road. The blue roads go round a loop: A to B, B to C, C to D, D to A. *Red*: your friend takes the red road: A to D, B to D, C to B, D to C.
- **Goal.** Be sure where your friend is.
- **Hidden automaton.** States: A, B, C, D (4). Letters: b = Blue, r = Red.

  | state | b | r |
  |---|---|---|
  | A | B | D |
  | B | C | D |
  | C | D | B |
  | D | A | C |

- **Shortest reset (BFS).** `rbbrbbr`, 7 letters (3 merging, 4 setup).
- **Par.** 7. **Difficulty.** 4 of 5. **Met in.** `#s6-5`.
- **Idea.** Road colouring: a synchronizing colouring of a 4-vertex aperiodic digraph of out-degree 2. rt = 7, unique shortest reset word, ends at D.
