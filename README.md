# Evolution Simulator

A browser-based neuroevolution ecosystem. Three species co-evolve in real time using recurrent neural networks and a genetic algorithm. Creatures learn to walk, forage, and hunt without any hand-coded movement logic — all behaviour emerges from evolution.

---

## Overview

Each creature has a Recurrent Neural Network as its brain. Every generation (~20 seconds), the genetic algorithm selects fitter individuals, breeds offspring via crossover, applies Gaussian mutation, and repeats. Three populations run simultaneously and interact with each other.

| Population | Count | Role | Brain shape |
|---|---|---|---|
| Prey | 18 | Walk, find food, survive | 10 inputs, 64 hidden, 3 outputs |
| Predator | 4 | Hunt and catch prey | 8 inputs, 48 hidden, 3 outputs |
| Spider | 8 | 4-legged food forager | 10 inputs, 64 hidden, 4 outputs |

---

## Architecture

```
evolutionSimulator-master/
|
+-- index.html                    Entry point
+-- sketch.js                     Main simulation loop (setup, draw, evolution tick)
+-- package.json
+-- .gitignore
+-- README.md
|
+-- Models/
|   +-- Person.js                 Prey creature: 2-legged biped
|   +-- Predator.js               Predator creature: hunts prey by proximity
|   +-- Spider.js                 Spider creature: 4 independently controlled legs
|   +-- Food.js                   Food item: drifts, bounces, pulsing glow
|
+-- NeuroEvolution/
|   +-- nn.js                     Recurrent Neural Network (input, recurrent, output layers)
|   +-- ga.js                     Genetic Algorithm: speciation, elitism, adaptive mutation
|
+-- Environments/
|   +-- simple-boundary.js        Physics walls, floor, 2 ramps, 2 platform bumps
|
+-- utils/
|   +-- db.js                     IndexedDB wrapper: auto-saves champions every 10 generations
|   +-- recorder.js               WebM canvas recorder via MediaRecorder API
|
+-- styles/
|   +-- dashboard.css             Dashboard panel and inspector UI
|
+-- lib/
    +-- tf.js                     TensorFlow.js (neural network operations)
    +-- p5.js                     p5.js (canvas rendering)
    +-- matter.js                 Matter.js (2D physics)
    +-- math.js                   Math utilities
```

---

## Neural Network

Each creature uses a simple Elman-style recurrent network:

```
h[t] = sigmoid( x[t] * W_ih  +  h[t-1] * W_hh  +  b_h )
y[t] = sigmoid( h[t] * W_ho  +  b_o )
```

The hidden state `h[t]` persists between frames, giving creatures temporal memory of their own movement. This allows learned gaits rather than purely reactive behaviour.

Weights trained: `W_ih`, `W_hh`, `W_ho`, `b_h`, `b_o`.  
All weights are subject to Gaussian mutation (sigma = 0.5) and one-point crossover.

---

## Genetic Algorithm

1. Fitness assigned proportionally: `fitness_i = score_i / sum(all scores)`
2. Speciation: creatures clustered by L2 distance of first 30 input weights
3. Top 1 creature per species survives unchanged (per-species elitism)
4. Remainder: `child = crossover(pickOne(), pickOne()); child.mutate(rate)`
5. Adaptive mutation rate: rises toward 28% on stagnation, decays to 2% on progress
6. Old generation killed and removed from physics world; new generation added

---

## Fitness Function

**Prey / Spider:**
```
score = max(x_position, 0)  +  food_score  +  ticks_alive * 0.03
```

**Predator:**
```
score = prey_catches * 500  +  ticks_alive * 0.01
```

---

## Seasons

Food count changes every 5 generations in a repeating cycle:

| Season | Food Target |
|---|---|
| Summer | 60 |
| Autumn | 30 |
| Winter | 10 |
| Spring | 45 |

---

## Inputs

**Prey / Spider (10 inputs):**

| Index | Value |
|---|---|
| 0 | Distance from ground (normalised) |
| 1 | Velocity X |
| 2 | Velocity Y |
| 3 | Angular velocity (torque) |
| 4–5 | Distance + angle to nearest food |
| 6–7 | Distance + angle to 2nd nearest food |
| 8–9 | Distance + angle to 3rd nearest food |

**Predator (8 inputs):**

| Index | Value |
|---|---|
| 0–3 | Body state (same as above) |
| 4–5 | Distance + angle to nearest prey |
| 6–7 | Distance + angle to 2nd nearest prey |

---

## Getting Started

```bash
# Serve locally — required for IndexedDB and ES modules
npx serve .
```

Open `http://localhost:3000` in Chrome or Edge.

> Firefox has limited support for `MediaRecorder` with VP9 in this configuration.

---

## Controls

| Action | Effect |
|---|---|
| Click creature | Open inspector panel + show NN weight heatmap |
| Speed slider | Run at 1x to 10x simulation speed |
| Save | Export best prey brain as JSON |
| Load | Inject a saved brain JSON into the top prey |
| Tournament | Pit last 2 auto-saved champions against each other |
| Record | Start/stop WebM video capture of the canvas |
| Hide Spiders | Toggle spider population on or off |

Champions are auto-saved to IndexedDB every 10 generations and persist across page reloads.

---

## License

MIT