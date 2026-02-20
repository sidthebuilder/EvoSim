<div align="center">

# 🧬 Evolution Simulator

**A production-grade neuroevolution ecosystem — watch creatures learn to walk, hunt, and survive.**

[![Made with TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-FF6F00?style=flat&logo=tensorflow&logoColor=white)](https://www.tensorflow.org/js)
[![Physics by Matter.js](https://img.shields.io/badge/Matter.js-Physics-blue?style=flat)](https://brm.io/matter-js/)
[![Rendered with p5.js](https://img.shields.io/badge/p5.js-ED225D?style=flat&logo=p5dotjs&logoColor=white)](https://p5js.org/)

</div>

---

## 🌍 What is this?

A real-time browser simulation where **three species co-evolve simultaneously** using neural networks and genetic algorithms:

| Species | Role | Brain | Color |
|---|---|---|---|
| 🔵 **Prey** (×18) | Find food, survive predators | RNN 10→64→3 | Blue |
| 🔴 **Predator** (×4) | Hunt and catch prey | RNN 8→48→3 | Red |
| 🟣 **Spider** (×8) | 4-legged food foragers | RNN 10→64→4 | Purple |

Each creature has a **Recurrent Neural Network** (with persistent hidden state) as its brain — evolved via a Genetic Algorithm with speciation, seasonal food cycles, and adaptive mutation rates.

---

## ✨ Features

### 🧠 AI / Evolution
- **Recurrent Neural Network** — hidden state memory persists between frames, enabling learned gaits
- **Genetic Algorithm** — fitness-proportionate selection, one-point crossover, Gaussian mutation
- **Speciation** — genome-distance clustering; top survivor per species guaranteed into next gen
- **Elitism** — best performers always survive to next generation
- **Adaptive Mutation** — rate rises (up to 28%) on stagnation, decays (to 2%) on progress
- **Body Genome** — limb dimensions (length, width) evolve alongside neural weights
- **Multi-Objective Fitness** — distance + food rewards + longevity score

### 🌱 Ecosystem
- **Predator-Prey dynamics** — predators evolve to chase, prey evolves to flee
- **Seasonal food cycles** — `🌞 Summer (60) → 🍂 Autumn (30) → ❄️ Winter (10) → 🌸 Spring (45)` — repeats every 20 generations
- **Dynamic food** — food items drift and bounce around the environment
- **Terrain** — ramps and raised platforms creatures must navigate

### 📊 Visualization
- **Real-time fitness graph** — avg + high score over last 80 generations
- **NN Weight Heatmap** — input weight matrix visualized live when a creature is selected
- **Creature Inspector** — click any creature to see type, score, energy, food count, limb dimensions
- **Energy bars** — floating above each creature
- **Mutation rate badge** — color-coded (🟢 healthy → 🔴 stagnating)

### 🛠 Tools
- **💾 Save / 📂 Load** — export best creature's brain as JSON, reload it later
- **🏆 Tournament** — pit last 2 auto-saved champions against each other
- **🎬 Record** — stream canvas to WebM video (VP9)
- **IndexedDB persistence** — champions auto-saved every 10 generations; survive page reload
- **Speed slider** — run simulation at 1×–10× speed

---

## 🚀 Getting Started

```bash
# Clone and serve locally (required — file:// doesn't work with IndexedDB)
npx serve .

# Then open in Chrome:
# http://localhost:3000
```

> **Requires Chrome or Edge** — Firefox has limited MediaRecorder + IndexedDB support in this setup.

---

## 📁 Project Structure

```
evolutionSimulator/
├── Models/
│   ├── Person.js       # Prey creature (2-legged, blue)
│   ├── Predator.js     # Predator creature (2-legged, red)
│   ├── Spider.js       # Spider creature (4-legged, purple)
│   └── Food.js         # Drifting food with glow
├── NeuroEvolution/
│   ├── nn.js           # Recurrent Neural Network (RNN)
│   └── ga.js           # Genetic Algorithm + Speciation + Seasons
├── Environments/
│   └── simple-boundary.js  # Ground, walls, ramps, platforms
├── utils/
│   ├── db.js           # IndexedDB champion persistence
│   └── recorder.js     # WebM canvas recorder
├── styles/
│   └── dashboard.css   # Dashboard + inspector UI
├── lib/                # TensorFlow.js, p5.js, Matter.js
├── sketch.js           # Main simulation loop
└── index.html          # Entry point
```

---

## 🧬 How Evolution Works

```
Each generation (~20 seconds):
  1. Creatures live, think, eat, die
  2. Fitness assigned: score / total_score
  3. Speciation: cluster by genome distance
  4. Top 1 per species → next gen (elitism)
  5. Remainder: crossover(pickOne(), pickOne()) + mutate
  6. Adaptive mutation rate adjusted
  7. Seasonal food count updated
  8. Repeat
```

**Crossover**: one-point split of flattened weight arrays between two parents  
**Mutation**: 5% chance per weight (Gaussian offset σ=0.5), 10% per body dimension (±3px)

---

## ⌨️ Controls

| Control | Action |
|---|---|
| **Click creature** | Inspect stats + show NN heatmap |
| **Speed slider** | 1×–10× simulation speed |
| **Mouse drag** | Interact with physics bodies |
| **💾 Save** | Download champion brain as JSON |
| **📂 Load** | Inject saved brain into best creature |
| **🏆 Tournament** | Compare 2 auto-saved champions |
| **🎬 Record** | Capture WebM video of simulation |
| **🕷 Spiders** | Toggle spider population on/off |

---

## 📜 License

MIT