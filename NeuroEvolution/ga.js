/**
 * Generation — manages one population (prey, predator, or spider).
 * Features: elitism, adaptive mutation, speciation, seasonal food control.
 */
class Generation {

    constructor(popSize, label = 'prey') {
        this.population = popSize;
        this.label = label;
        this.species = [];
        this.generation = 1;
        this.high_score = 0;
        this.avg_score = 0;
        this.progress = 0;
        this.fitness = 0;
        this.food = []; // owned by prey generation only
        this.mutationRate = 0.05;
        this.stagnantCount = 0;
        this.fitnessHistory = []; // { avg, high } per generation, max 80 entries
        this.speciesMap = {}; // species_id → [ creature ]
    }

    // ── Food management (prey gen only) ────────────────────────
    addFood(item) { this.food.push(item); item.add_to_world(world); }

    cleanupFood() {
        for (let i = this.food.length - 1; i >= 0; i--)
            if (this.food[i].eaten) this.food.splice(i, 1);
    }

    // ── Initialization ─────────────────────────────────────────
    initialize(CreatureClass) {
        for (let i = 0; i < this.population; i++) {
            const c = new CreatureClass({
                upper_length: random(22, 38), upper_width: random(6, 12),
                lower_length: random(22, 38), lower_width: random(4, 10),
                body_w: random(28, 44), body_h: 12,
                x: width * 0.12 + random(-20, 20), y: height * 0.82,
                id: i
            });
            this.species.push(c);
        }
    }

    // ── Speciation ─────────────────────────────────────────────
    /** Compute L2 distance between first `n` input weights as species fingerprint */
    _genomeFingerprint(c, n = 30) {
        return Array.from(c.brain.input_weights.dataSync()).slice(0, n);
    }

    _genomeDist(a, b) {
        const fa = this._genomeFingerprint(a);
        const fb = this._genomeFingerprint(b);
        return Math.sqrt(fa.reduce((s, v, i) => s + (v - fb[i]) ** 2, 0));
    }

    /** Group creatures into species clusters. Returns array of clusters. */
    computeSpecies(threshold = 0.8) {
        const clusters = [];
        this.species.forEach(c => {
            let placed = false;
            for (const cl of clusters) {
                if (this._genomeDist(c, cl[0]) < threshold) { cl.push(c); placed = true; break; }
            }
            if (!placed) clusters.push([c]);
        });
        return clusters;
    }

    // ── Selection ───────────────────────────────────────────────
    pickOne() {
        let idx = 0, r = Math.random();
        while (r > 0 && idx < this.species.length) { r -= this.species[idx].fitness; idx++; }
        return this.species[Math.max(0, idx - 1)].clone();
    }

    // ── Adaptive mutation ────────────────────────────────────────
    _adaptMutation() {
        if (this.progress <= 0) {
            this.stagnantCount++;
            if (this.stagnantCount >= 3) this.mutationRate = Math.min(this.mutationRate * 1.6, 0.28);
        } else {
            this.stagnantCount = 0;
            this.mutationRate = Math.max(this.mutationRate * 0.82, 0.02);
        }
    }

    // ── Evolution ───────────────────────────────────────────────
    evolve() {
        this.generation++;

        const gen_high = Math.max(...this.species.map(c => c.score));
        this.high_score = Math.max(gen_high, this.high_score);
        const total = this.species.reduce((s, c) => s + c.score, 0);
        this.progress = (total / this.population) - this.avg_score;
        this.avg_score = total / this.population;

        this.fitnessHistory.push({ avg: this.avg_score, high: gen_high });
        if (this.fitnessHistory.length > 80) this.fitnessHistory.shift();

        const denom = total === 0 ? 1 : total;
        this.species.forEach(c => { c.fitness = c.score / denom; });

        this._adaptMutation();

        // ── Speciation elitism — keep top 1 per species ──────────
        const clusters = this.computeSpecies();
        const elites = clusters
            .map(cl => cl.sort((a, b) => b.score - a.score)[0].clone())
            .slice(0, Math.min(3, Math.floor(this.population * 0.15)));

        // ── Breeding ─────────────────────────────────────────────
        const newGen = [];
        for (let i = 0; i < this.population - elites.length; i++) {
            const pA = this.pickOne();
            const pB = this.pickOne();
            const child = pA.crossover(pB);
            child.mutate(this.mutationRate);
            child.id = i + elites.length;
            if (child.params) child.params.id = child.id;
            child.parents = [{ id: pA.id, score: pA.score ?? 0 }, { id: pB.id, score: pB.score ?? 0 }];
            newGen.push(child);
        }

        // Kill old generation
        this.species.forEach(c => c.kill(world));
        if (this.label === 'prey') this.cleanupFood();

        // Assign elite IDs
        elites.forEach((e, i) => { e.id = i; if (e.params) e.params.id = i; });

        this.species = [...elites, ...newGen];
        this.species.forEach(c => c.add_to_world(world));
    }
}

// ── Seasonal food management ─────────────────────────────────────
const Seasons = {
    CYCLE: ['🌞 Summer', '🍂 Autumn', '❄️ Winter', '🌸 Spring'],
    FOOD: [60, 30, 10, 45],
    current(genNum) { return Math.floor(genNum / 5) % 4; },
    name(genNum) { return this.CYCLE[this.current(genNum)]; },
    foodTarget(genNum) { return this.FOOD[this.current(genNum)]; },
};