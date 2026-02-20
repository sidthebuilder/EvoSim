// ── Global state ──────────────────────────────────────────────
const engine = Matter.Engine.create();
const world = engine.world;
const GEN_PERIOD = 20; // seconds per generation

let boundary, speedSlider, recorder, evoDb;
let preyGen, predGen, spiderGen;
let showGraph = true;
let showSpiders = true;
let selectedCreature = null;
let tournamentMode = false;
let t1Brain = null, t2Brain = null;

// ── Setup ─────────────────────────────────────────────────────
function setup() {
	const canvas = createCanvas(windowWidth * 0.95, windowHeight * 0.95);
	frameRate(60); rectMode(CENTER); noStroke();

	// Populations
	preyGen = new Generation(18, 'prey');
	predGen = new Generation(4, 'predator');
	spiderGen = new Generation(8, 'spider');

	preyGen.initialize(Person);
	predGen.initialize(Predator);
	spiderGen.initialize(Spider);

	preyGen.species.forEach(c => c.add_to_world(world));
	predGen.species.forEach(c => c.add_to_world(world));
	spiderGen.species.forEach(c => c.add_to_world(world));

	// Initial food (seasonal)
	_replenishFood(Seasons.foodTarget(1));

	// Boundary + terrain
	boundary = new SimpleBoundary();
	boundary.add_to_world();

	// Mouse
	const m = Matter.MouseConstraint.create(engine, {
		mouse: Matter.Mouse.create(canvas.elt)
	});
	Matter.World.add(world, m);

	// Utilities
	evoDb = new EvoDatabase();
	recorder = new Recorder(canvas.elt);

	// UI bindings
	_bindUI(canvas);
	speedSlider = document.getElementById('speed-slider');
}

// ── Main Loop ─────────────────────────────────────────────────
let counter = 0, timeElapsed = 0;

function draw() {
	const cycles = parseInt(speedSlider.value);

	for (let n = 0; n < cycles; n++) {
		Matter.Engine.update(engine, 1000 / 60);

		// Update food drift
		preyGen.food.forEach(f => f.update());

		// Think + score
		preyGen.species.forEach(c => {
			if (!c.alive) return;
			c.adjust_score();
			if (counter % 4 === 0) c.think({ ground: boundary.ground, food: preyGen.food });
		});
		predGen.species.forEach(c => {
			if (!c.alive) return;
			c.adjust_score();
			if (counter % 4 === 0) c.think({ ground: boundary.ground }, preyGen.species);
		});
		if (showSpiders) spiderGen.species.forEach(c => {
			if (!c.alive) return;
			c.adjust_score();
			if (counter % 4 === 0) c.think({ ground: boundary.ground, food: preyGen.food });
		});

		// Prey eating food
		preyGen.species.forEach(c => {
			if (!c.alive) return;
			const ctr = c.getCenter();
			for (const f of preyGen.food) {
				if (f.eaten) continue;
				if (dist(ctr.x, ctr.y, f.x, f.y) < c.upper_length + f.size) {
					f.eaten = true; f.remove_from_world(world); c.eat();
					preyGen.addFood(new Food(random(width * 0.05, width * 0.95), random(height * 0.05, height * 0.85)));
				}
			}
		});

		// Spiders eating food
		if (showSpiders) spiderGen.species.forEach(c => {
			if (!c.alive) return;
			const ctr = c.getCenter();
			for (const f of preyGen.food) {
				if (f.eaten) continue;
				if (dist(ctr.x, ctr.y, f.x, f.y) < 40 + f.size) {
					f.eaten = true; f.remove_from_world(world); c.eat();
					preyGen.addFood(new Food(random(width * 0.05, width * 0.95), random(height * 0.05, height * 0.85)));
				}
			}
		});

		// Predators catching prey
		predGen.species.forEach(pred => {
			if (!pred.alive) return;
			const pc = pred.getCenter();
			preyGen.species.forEach(prey => {
				if (!prey.alive) return;
				const prc = prey.getCenter();
				if (dist(pc.x, pc.y, prc.x, prc.y) < PREDATOR_CATCH_RADIUS) {
					prey.alive = false;
					pred.catchPrey();
				}
			});
		});

		// Evolution tick
		timeElapsed += 1.0 / 60.0;
		if (timeElapsed >= GEN_PERIOD) {
			_evolveAll();
			timeElapsed = 0; counter = 0;
		}
		counter++;
	}

	// ── Render ───────────────────────────────────────────────
	background(15, 15, 19);
	boundary.display();
	preyGen.food.forEach(f => f.show());

	preyGen.species.forEach(c => { if (c.alive) c.show(); });
	predGen.species.forEach(c => { if (c.alive) c.show(); });
	if (showSpiders) spiderGen.species.forEach(c => { if (c.alive) c.show(); });

	// Selection ring
	if (selectedCreature && selectedCreature.alive) {
		const ctr = selectedCreature.getCenter();
		noFill(); stroke(255, 255, 0); strokeWeight(2);
		ellipse(ctr.x, ctr.y, 64, 64);
		noStroke();
	}

	if (showGraph) _drawGraph();
	_drawHUD();
	_drawNNHeatmap();
	_updateDashboard();
}

// ── Evolution orchestration ────────────────────────────────────
function _evolveAll() {
	preyGen.evolve();
	predGen.evolve();
	if (showSpiders) spiderGen.evolve();

	// Seasonal food replenishment
	const target = Seasons.foodTarget(preyGen.generation);
	_replenishFood(target);

	// Autosave best prey to IndexedDB every 10 generations
	if (preyGen.generation % 10 === 0) {
		const best = preyGen.species.slice().sort((a, b) => b.score - a.score)[0];
		evoDb.save(`Gen ${preyGen.generation}`, best.brain.serialize(), best.score);
	}
}

function _replenishFood(target) {
	// Remove excess
	while (preyGen.food.length > target) {
		const f = preyGen.food.pop();
		if (!f.eaten) f.remove_from_world(world);
	}
	// Add missing
	while (preyGen.food.filter(f => !f.eaten).length < target) {
		preyGen.addFood(new Food(
			random(width * 0.05, width * 0.95),
			random(height * 0.05, height * 0.85)
		));
	}
}

// ── Fitness Graph ──────────────────────────────────────────────
function _drawGraph() {
	const hist = preyGen.fitnessHistory;
	if (hist.length < 2) return;
	const [gx, gy, gw, gh] = [width - 230, height - 160, 210, 120];

	fill(0, 0, 0, 160); noStroke(); rect(gx + gw / 2, gy + gh / 2, gw + 16, gh + 36);

	fill(180); textSize(10); textAlign(LEFT);
	text(`Fitness History (last ${hist.length} gen)  Season: ${Seasons.name(preyGen.generation)}`, gx, gy - 8);

	const maxV = Math.max(...hist.map(h => h.high), 1);
	const drawLine = (col, getter) => {
		stroke(col); strokeWeight(1.5); noFill(); beginShape();
		hist.forEach((h, i) => vertex(gx + (i / (hist.length - 1)) * gw, gy + gh - (getter(h) / maxV) * gh));
		endShape();
	};
	drawLine(color(0, 200, 255), h => h.avg);
	drawLine(color(255, 220, 0), h => h.high);

	noStroke(); fill(0, 200, 255); rect(gx, gy + gh + 8, 10, 4);
	fill(180); textSize(10); text('Avg', gx + 14, gy + gh + 12);
	fill(255, 220, 0); rect(gx + 48, gy + gh + 8, 10, 4);
	fill(180); text('High', gx + 62, gy + gh + 12);

	noStroke(); textAlign(LEFT); textSize(14);
}

// ── HUD ────────────────────────────────────────────────────────
function _drawHUD() {
	const rate = preyGen.mutationRate;
	const col = rate > 0.12 ? color(255, 60, 60) : rate > 0.07 ? color(255, 180, 0) : color(60, 220, 60);
	noStroke(); fill(col); textSize(11); textAlign(RIGHT);
	text(`Mutation: ${(rate * 100).toFixed(1)}%  | ${Seasons.name(preyGen.generation)}`, width - 20, 22);
	textAlign(LEFT); textSize(14);
}

// ── NN Heatmap ─────────────────────────────────────────────────
function _drawNNHeatmap() {
	if (!selectedCreature || !selectedCreature.alive) return;
	const weights = selectedCreature.brain.input_weights.dataSync();
	const cols = 10, rows = Math.min(24, Math.floor(weights.length / cols));
	const cx = 280, cy = height - 200, cw = 12, ch = 8;
	fill(0, 0, 0, 160); noStroke();
	rect(cx + (cols * cw) / 2, cy + (rows * ch) / 2, cols * cw + 16, rows * ch + 24);
	fill(180); textSize(10); textAlign(LEFT);
	text('NN Input Weights', cx, cy - 6);
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const v = weights[r * cols + c];
			const t = constrain(map(v, -2, 2, 0, 1), 0, 1);
			fill(lerpColor(color(30, 100, 220), color(220, 50, 30), t));
			rect(cx + c * cw, cy + r * ch, cw - 1, ch - 1);
		}
	}
	noStroke(); textAlign(LEFT); textSize(14);
}

// ── Dashboard ──────────────────────────────────────────────────
function _updateDashboard() {
	const aliveP = preyGen.species.filter(c => c.alive).length;
	const alivePR = predGen.species.filter(c => c.alive).length;
	const aliveSP = showSpiders ? spiderGen.species.filter(c => c.alive).length : 0;

	document.getElementById('gen-count').innerText = preyGen.generation;
	document.getElementById('pop-count').innerText = `${aliveP}P / ${alivePR}🦅 / ${aliveSP}🕷`;
	document.getElementById('high-score').innerText = preyGen.high_score.toFixed(1);
	document.getElementById('avg-fitness').innerText = preyGen.avg_score.toFixed(1);
	document.getElementById('mutation-rate').innerText = (preyGen.mutationRate * 100).toFixed(1) + '%';
	document.getElementById('season-label').innerText = Seasons.name(preyGen.generation);

	if (selectedCreature && selectedCreature.alive) {
		document.getElementById('inspector').style.display = 'block';
		const c = selectedCreature;
		document.getElementById('insp-type').innerText = c.type;
		document.getElementById('insp-score').innerText = c.score.toFixed(1);
		document.getElementById('insp-energy').innerText = c.energy.toFixed(1);
		document.getElementById('insp-food').innerText = ((c.food_score || 0) / 200).toFixed(0);
		document.getElementById('insp-ul').innerText = (c.upper_length || c.body_w || '—').toFixed?.(1) ?? '—';
		document.getElementById('insp-ll').innerText = (c.lower_length || '—').toFixed?.(1) ?? '—';
	} else {
		document.getElementById('inspector').style.display = 'none';
		selectedCreature = null;
	}
}

// ── UI Bindings ────────────────────────────────────────────────
function _bindUI(canvas) {
	// Save best prey brain
	document.getElementById('save-btn').onclick = () => {
		const best = preyGen.species.slice().sort((a, b) => b.score - a.score)[0];
		saveJSON(best.brain.serialize(), `champion_gen${preyGen.generation}.json`);
	};

	// Load brain from file
	document.getElementById('load-btn').onclick = () => document.getElementById('load-input').click();
	document.getElementById('load-input').onchange = e => {
		const file = e.target.files[0]; if (!file) return;
		new Response(file).json().then(data => {
			const best = preyGen.species.slice().sort((a, b) => b.score - a.score)[0];
			best.brain.load(data); console.log('[Load] Brain applied to champion');
		}).catch(err => console.error('[Load] Failed:', err));
	};

	// Tournament mode: load 2 champions from saved DB
	document.getElementById('tournament-btn').onclick = () => {
		evoDb.getAll(champs => {
			if (champs.length < 2) { alert('Need at least 2 saved champions (auto-saves every 10 gen)'); return; }
			const [c1, c2] = champs.slice(-2);
			alert(`Tournament: "${c1.label}" (score ${c1.score?.toFixed(0)}) vs "${c2.label}" (score ${c2.score?.toFixed(0)})\nLoading brains into top 2 prey...`);
			const sorted = preyGen.species.slice().sort((a, b) => b.score - a.score);
			sorted[0].brain.load(c1.brainData);
			sorted[1].brain.load(c2.brainData);
		});
	};

	// Clear DB
	document.getElementById('clear-db-btn').onclick = () => {
		if (confirm('Delete all saved champions?')) { evoDb.deleteAll(); alert('Cleared!'); }
	};

	// Record toggle
	document.getElementById('record-btn').onclick = () => {
		const active = recorder.toggle(`evolution_gen${preyGen.generation}.webm`);
		document.getElementById('record-btn').textContent = active ? '⏹ Stop Recording' : '🎬 Record';
		document.getElementById('record-btn').style.background = active ? '#c0392b' : '';
	};

	// Graph toggle
	document.getElementById('graph-btn').onclick = () => {
		showGraph = !showGraph;
		document.getElementById('graph-btn').textContent = showGraph ? '📊 Hide Graph' : '📊 Show Graph';
	};

	// Spider toggle
	document.getElementById('spider-btn').onclick = () => {
		showSpiders = !showSpiders;
		document.getElementById('spider-btn').textContent = showSpiders ? '🕷 Hide Spiders' : '🕷 Show Spiders';
	};

	// Click → inspect creature
	canvas.mousePressed(() => {
		const allLiving = [
			...preyGen.species,
			...predGen.species,
			...(showSpiders ? spiderGen.species : [])
		].filter(c => c.alive);

		let closest = null, rec = 55;
		allLiving.forEach(c => {
			const ctr = c.getCenter();
			const d = dist(mouseX, mouseY, ctr.x, ctr.y);
			if (d < rec) { rec = d; closest = c; }
		});
		selectedCreature = closest === selectedCreature ? null : closest;
	});

	document.getElementById('speed-slider').oninput = function () {
		document.getElementById('speed-label').innerText = this.value + '×';
	};
}