# Sol Bloom Kickball — Gameplay Engagement Proposals

This document diagnoses why **Sol Bloom Kickball** currently feels flat in playtesting and outlines concrete design proposals—centered around a **"Pitcher & Batter Only" (auto-fielding / auto-baserunning)** core loop—to make every pitch, kick, and schoolyard bounce genuinely exciting.

---

## 1. Diagnosis: Why It Isn't Fun Yet

Looking at the current simulation numbers in `src/input/BattingController.js`, `src/physics/BallPhysics.js`, and `src/game/GameEngine.js`, four structural issues stand out:

1. **Batting has 4-axis input overload inside a 0.64-second window.**
   - Mound-to-plate distance is `~223 px`. A fast pitch (`~347 px/s`) arrives in **0.64 seconds** (curve: `0.87s`, slow: `1.17s`).
   - Meanwhile, the player is asked to simultaneously steer Aim (`A`/`D`), adjust Loft (`W`/`S`), hold `Space` for `0.4–0.5s` to charge a power bar, cancel with `Shift` if the pitch bounces, *and* release `Space` inside a `~0.11s` contact window.
   - Instead of reading the pitch and feeling a crisp *PONG!*, the player fights the controls.

2. **Pitching lacks tension, skill ceiling, and mind games.**
   - The Smooth-Roll green zone spans **~44% of the bar** (`greenHalfWidth = 0.22` for a skill-7 pitcher), and hitting dead-center gives the exact same `smoothQuality = 1.0` as barely grazing the edge.
   - There is no batter scouting, no visible tells, and no reward for pitch sequencing (e.g., setting up a slow changeup after two fastballs). The AI batter just rolls a probability check (`Math.random() < swingProb`).

3. **Fielding & baserunning sit in an awkward "uncanny valley."**
   - Fielders auto-run and auto-throw after `1.45s`, *unless* the player takes over on a zoomed-out `1920×1080` canvas with tiny sprites and multi-button throw/peg bindings.
   - The player is never sure whether to intervene or watch—so fielding feels neither fully skillful nor cleanly automatic.

4. **Missing "game feel" (juice) and under-leveraged schoolyard landmarks.**
   - The codebase already has incredible NYC schoolyard rules (basketball hoop swish HRs, fence-gap HRs, 1-carom catches off chain-link/trees, below-the-shoulder pegs, head-shot safe, 5-foul limit, Last Licks, streetlights curfew, wandering toddlers).
   - Right now, those feel like random background events rather than **intentional targets and dramatic payoffs**, and there is no hitstop, screen shake, ball trail, or close-play slow-mo to sell big moments.

---

## 2. Core Direction: "Pitcher & Batter Only"

> **Idea:** The player *only* ever directly controls the **Pitcher** (on defense) or the **Batter** (on offense). Fielders and baserunners are automatic.

**Why this works:** Classic arcade ballgames (*Wii Sports Baseball*, *Baseball 9*, *Super Mega Baseball* on auto-fielding) are wildly addictive precisely because they put **100% of player skill into the 1-on-1 Pitcher vs. Batter duel**. Removing clunky manual fielding frees the player to:
- Focus completely on reading spin, timing, and mind games at the plate/mound.
- Actually *enjoy* watching the schoolyard chaos unfold—caroms off the fence, hoop swishes, diving catches, and close plays at first—without panicking over which button throws to second.

To make a **Pitcher & Batter Only** game deeply engaging, three things must shine:
1. **Batting** must feel effortless to learn and electric to master.
2. **Pitching** must feel like a tactical chess match + precision execution.
3. **Ball-in-play** must feel dramatic (with optional *one-button* Captain calls, or pure broadcast-style excitement).

---

## 3. Concrete Gameplay Proposals

### Proposal A — Batting Overhaul: "Aim Pre-Pitch, Pure Timing Kick"

Remove the hold-to-charge power bar during pitch flight. Split batting into two clean, readable phases:

1. **Pre-Pitch (Before Release):**
   - `A` / `D` (or `←` / `→`): Aim direction (Pull Left, Center, Push Right).
   - `W` / `S` (or `↑` / `↓`): Choose **Kick Style** (3 discrete stances, clearly shown on the batter):
     - **Grounder / Burner** (hard low roller—aim for the fence gaps or infield holes, never pops up).
     - **Line Drive** (balanced, highest sweet-spot contact window).
     - **Big Boot / Moonshot** (high arc—aim over the fence or at the basketball hoops, smaller sweet spot, higher pop-up risk).
2. **Pitch in Flight (Pure Read & React):**
   - **One button (`Space` / Click / `A`) to KICK.** No holding, no canceling!
   - **Timing = Power + Spray:**
     - **Dead-Center Sweet Spot:** Crushed kick! Brief hitstop, big *PONG!*, gold ball trail.
     - **Slightly Early / Late:** Pulls hard toward 3B or slices toward 1B—allowing skilled players to *intentionally* poke balls down the lines.
     - **Very Early / Late:** Weak grounder (risking the Minimum-Kick Bunt Line) or foul ball (ticking up the 5-foul limit!).
   - **Bouncy / Wide Pitches:** Simply *don't press anything* to take the ball! Because you aren't mid-charge, laying off a bouncy pitch feels natural and rewarding instead of panicked.
3. **Slightly Longer Pitch Read Window:**
   - Slow pitch flight ~25–30% (Fast `~0.85s`, Curve `~1.05s`, Slow `~1.35s`) and add a clear **pitcher windup beat** (audio + animation) so every pitch has a rhythmic *"one… two… KICK!"* flow.

#### Alternative Batting Twist: "Kickball Run-Up" (2-Tap Rhythm)
In real kickball, you don't stand still—you take a **2-step run-up** into the ball!
- **Tap 1** (or hold) as the ball leaves the mound to start your kid's sprint toward home plate.
- **Tap 2** (or release) right as foot meets rubber.
- *Tradeoff:* More physically unique to kickball than baseball, though pure 1-tap timing is immediately intuitive on try #1.

---

### Proposal B — Pitching Overhaul: Precision + Aftertouch + Mind Games

Make pitching just as fun as batting—even when you don't manually field afterward:

1. **4-Zone Precision Meter (with a "Filthy" Bullseye):**
   - Shrink the generic green zone and add a razor-thin **Gold Bullseye** in the center:
     - **Gold (Perfect Roll):** Max speed/break, paints the corner, shrinks the AI batter's contact quality. On a Bouncy Bait, disguises the bounce until late!
     - **Green (Smooth Roll):** Clean legal strike.
     - **Yellow (Edge):** Slightly flat/hittable ("meatball" warning!).
     - **Red (Miss):** Accidental bounce (automatic Ball if taken!) or wild wide pitch.
2. **Live Pitch Aftertouch (Optional Arcade Secret Weapon):**
   - While the ball is rolling from mound to plate, let the player subtly steer `A` / `D` to **bend the spin** late across the corner (like *Wii Sports* bowling/baseball).
   - Suddenly the player is actively *piloting* the ball all the way to home plate instead of waiting passively after releasing the meter!
3. **Batter Scouting Badges & Visible Tells:**
   - Show a compact 1-line scouting card for every AI batter when they step up:
     - e.g., *"Maya — Pull Hitter • Chases Bouncies"*
     - e.g., *"Devon — Big Boot • Loves Fastballs"*
     - e.g., *"Zoe — Patient Eye • Weak vs. Changeups"*
   - **Pitch Sequencing Bonus:** Throwing the same pitch twice in a row makes the AI batter "sit on it" (higher contact/power). Mixing speeds (`Fast → Slow`, `Outside → Inside`, `Smooth → Bouncy Bait`) visibly throws off the batter's timing ("FOOLED 'EM!" popup on whiffs/weak pop-ups).
4. **1-Key Defensive Shift Call (Pre-Pitch Captaincy):**
   - Since fielders are automatic, let the pitcher call the defense before throwing (`Q`/`E` or click):
     - **Standard**
     - **Infield In** (cuts down grounders & sets up fast force-outs/pegs, vulnerable to deep flies)
     - **Deep / No Doubles** (guards the fence gaps & caroms, leaves short singles open)
     - **Shift Left / Right** (punish known pull hitters!)
   - Now watching your auto-fielders make a diving play feels like *your* tactical win.

---

### Proposal C — Keeping "Ball in Play" Exciting (Zero Clunk, High Drama)

With fielders and runners on automatic, here are two clean options for what happens after the kick:

#### Option 1 (Recommended): Automatic + One Optional "Gamble" Button
Everything runs smoothly on autopilot, *except* the player gets **one single high-stakes call** during the play:
- **When Batting — `[Space]` = "STRETCH IT!" (Wave Runner Home / Extra Base):**
  - By default, runners play it safe and smart.
  - Pressing `Space` waves the lead runner to gamble for an extra base (e.g., turning a single into a double, or tagging up from 3rd). High risk of getting **pegged** or thrown out at the plate—high reward if they slide in safe!
- **When Pitching — `[Space]` = "PEG 'EM!" (Call the Peg Throw):**
  - By default, auto-fielders make the safe throw to the base.
  - When a runner is caught off-base, a pulsing **`[SPACE] PEG!`** prompt flashes briefly. Hitting it commands the fielder to fire a fastball peg directly at the runner—huge hype if it lands below the shoulders, hilarious drama if it sails high for **"HEAD SHOT — SAFE!"**

#### Option 2: 100% Pure Auto + Broadcast Spectacle
- Zero inputs after contact.
- Lean into **dynamic camera + micro slow-motion** (0.35x speed for `0.4s`) on:
  - Ball heading toward a **Basketball Hoop** rim (will it swish?!)
  - Ball bouncing off the **Chain-Link Fence / Tree** while a fielder sprints for a **1-Carom Catch**
  - Bang-bang races at 1st base or Home Plate.

---

### Proposal D — Make Sol Bloom's Schoolyard Landmarks Intentional Targets

Turn the environment from passive scenery into an active risk-reward board:

- **Visible Landmark Callouts When Aiming:**
  - Aiming high toward the left/right **Basketball Hoops** briefly glints the hoop rim (`SWISH = AUTO HR!`).
  - Aiming low toward the **Fence Gaps** highlights the narrow corridor (`GAP = ROLLING HR!`).
  - Aiming near the **Overhanging Trees / Fence** warns of carom territory (`CAROM RISK!`).
- **Dynamic Wind / Playground Conditions (Subtle):**
  - As the game transitions from **Afternoon → Golden Hour → Streetlights**, maybe the outfield shadows lengthen and the stakes rise ("Streetlights on — 2 outs per half, Last Licks!").

---

### Proposal E — "Juice", Momentum & Pacing

Small polish changes that multiply perceived fun immediately:

1. **Impact Feedback (Hitstop + Shake + Trails):**
   - `50ms` freeze-frame + tiny camera punch + expanding shockwave ring on **Sweet-Spot Kicks**, **Pegs**, and **Carom Catches**.
   - Color-coded ball trails: Gold for crushed kicks, cyan shimmer for spinning curves, bright orange pulse for live caroms.
2. **Streak / "Locked In" Momentum:**
   - **Pitcher:** 2 straight strikes or a clean strikeout triggers *"DEALING!"* (slightly bigger Gold Bullseye).
   - **Batter / Team:** Back-to-back hits trigger *"RALLY TIME!"* (crowd/bench kids cheer louder, slight sweet-spot boost).
3. **Snappier Game Pacing:**
   - Cut dead downtime between pitches (`PLAY_RESET` `1.1s → 0.65s`, `PRE_PITCH` `0.85s → 0.55s`).
   - **Default to a 3-Inning or 5-Inning game** (with a toggle for 9 innings) and scale the Dusk → Streetlights arc to fit! A punchy 5–7 minute game where *every* inning matters and "Last Licks!" happens almost every session is far more replayable than a 20-minute 9-inning slog.

---

## 4. Suggested Implementation Roadmap

If we want the biggest jump in fun with the least churn, here is a clean 3-phase rollout:

| Phase | Focus | Key Changes |
| :--- | :--- | :--- |
| **Phase 1: Core Duel** | Make Pitching & Batting feel *great* | • Replace Hold-Charge batting with **Pre-Pitch Stance + 1-Tap Timing Kick** (`BattingController.js`)<br>• Tune pitch flight speeds (`0.85s–1.35s`) + windup beat<br>• Add **Gold Bullseye** precision zone + **Live Spin Aftertouch** to pitching<br>• Remove manual fielding; set fielders & runners to **Full Auto** + optional 1-button **Stretch / Peg** gamble |
| **Phase 2: Mind Games & Targets** | Add depth & schoolyard strategy | • Add **Batter Scouting Traits** + **Pitch Sequencing** AI (AI adapts to repeated pitches, gets fooled by mixups)<br>• Add 1-key **Defensive Shift** pre-pitch (`Standard / Infield In / Deep / Shift`)<br>• Highlight **Hoop / Fence Gap / Carom** risk-reward zones while aiming |
| **Phase 3: Juice & Pacing** | Make every big play pop | • Add **Hitstop, Screen Shake, Ball Trails**, and brief **Close-Play Slow-Mo**<br>• Add **3-Inning / 5-Inning** default match length with scaled Dusk → Streetlights arc<br>• Tighten between-pitch timers and add rally/pitcher-streak momentum |

---

## 5. Questions to Align On

Before we start coding, a few quick calls to make:
1. **Batting feel:** Do you prefer **1-Tap Pure Timing** (instant, classic arcade) or the **2-Tap Kickball Run-Up** (unique to kickball)?
2. **Ball-in-play:** Do you want **100% hands-off auto** after contact, or the **single Gamble button** (`Space` to Stretch a base / Call a Peg)?
3. **Pitching aftertouch:** Should the pitcher be able to subtly curve/bend the ball *while* it rolls toward home plate?
4. **Match length:** Should we default to **3 or 5 innings** (with 9 innings as an option) so games are fast and dramatic?
