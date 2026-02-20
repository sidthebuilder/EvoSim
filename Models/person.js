class Person {
	constructor(params) {
		this.id = params.id;
		this.upper_length = params.upper_length;
		this.upper_width = params.upper_width;
		this.lower_length = params.lower_length;
		this.lower_width = params.lower_width;
		this.score = 0;
		this.food_score = 0;
		this.ticks_alive = 0;
		this.fitness = 0;
		this.parents = [];
		this.colors = [];
		this.params = params;
		this.energy = 100;
		this.alive = true;
		this.type = 'prey';
		// RNN: 10 inputs, 64 hidden, 3 outputs
		this.brain = new NeuralNetwork(10, 64, 3);
		this._buildBodies();
		this.init();
	}

	_buildBodies() {
		const p = this.params;
		const mk = (x, y, w, h, cat) => Matter.Bodies.rectangle(x, y, w, h, {
			friction: 0.8, restitution: 0.1, density: 0.05,
			collisionFilter: { category: cat, mask: 0x0001 }
		});
		this.upper_left_leg = mk(p.x, p.y, p.upper_width, p.upper_length, 0x0002);
		this.lower_left_leg = mk(p.x, p.y + p.upper_length, p.lower_width, p.lower_length, 0x0002);
		this.upper_right_leg = mk(p.x - 1, p.y, p.upper_width, p.upper_length, 0x0004);
		this.lower_right_leg = mk(p.x, p.y + p.upper_length, p.lower_width, p.lower_length, 0x0004);
	}

	init() {
		const c = color(random(100, 255), random(100, 200), random(200, 255));
		this.colors = [c, c];

		const mkC = (bA, bB, ptA, ptB) => Matter.Constraint.create({ bodyA: bA, bodyB: bB, pointA: ptA, pointB: ptB, length: 0, stiffness: 1 });
		const mkM = (bA, bB, len) => Matter.Constraint.create({ bodyA: bA, bodyB: bB, length: len, stiffness: 1 });

		this.left_joint = mkC(this.upper_left_leg, this.lower_left_leg, { x: 0, y: this.upper_length / 2 }, { x: 0, y: -this.upper_length / 2 });
		this.right_joint = mkC(this.upper_right_leg, this.lower_right_leg, { x: 0, y: this.upper_length / 2 }, { x: 0, y: -this.upper_length / 2 });
		this.main_joint = mkC(this.upper_left_leg, this.upper_right_leg, { x: 0, y: -this.upper_length / 2 }, { x: 0, y: -this.upper_length / 2 });

		this.main_muscle = mkM(this.upper_left_leg, this.upper_right_leg, this.upper_length / 2);
		this.left_muscle = mkM(this.upper_left_leg, this.lower_left_leg, (this.upper_length + this.lower_length) / 3);
		this.right_muscle = mkM(this.upper_right_leg, this.lower_right_leg, (this.upper_length + this.lower_length) / 3);
	}

	add_to_world(world) {
		Matter.World.add(world, [this.upper_right_leg, this.upper_left_leg, this.lower_left_leg, this.lower_right_leg,
		this.left_joint, this.right_joint, this.main_joint,
		this.main_muscle, this.left_muscle, this.right_muscle]);
	}

	show() {
		const bodies = [this.upper_left_leg, this.upper_right_leg, this.lower_left_leg, this.lower_right_leg];
		const cols = [this.colors[0], this.colors[1], this.colors[0], this.colors[1]];
		bodies.forEach((b, i) => {
			fill(cols[i]); noStroke();
			beginShape();
			for (const v of b.vertices) vertex(v.x, v.y);
			endShape(CLOSE);
		});
		// Energy bar
		const ctr = this.getCenter();
		const ew = map(this.energy, 0, 150, 0, 30);
		noStroke();
		fill(50, 50, 50); rect(ctr.x, ctr.y - 28, 30, 4);                    // bg
		fill(40, 200, 80); rect(ctr.x - 15 + ew / 2, ctr.y - 28, ew, 4);     // fill

	}

	move_m1(v) { this.main_muscle.length = muscleMapper(v) * this.upper_length; }
	move_m2(v) { this.left_muscle.length = muscleMapper(v) * ((this.upper_length + this.lower_length) / 2); }
	move_m3(v) { this.right_muscle.length = muscleMapper(v) * ((this.upper_length + this.lower_length) / 2); }

	adjust_score() {
		const dist_score = Math.max(this.upper_left_leg.position.x, 0);
		const longevity = this.ticks_alive * 0.03;
		this.score = dist_score + this.food_score + longevity;
	}

	think(boundary) {
		const ctr = this.getCenter();
		const ground_dist = (boundary.ground.position.y - ctr.y) / height;
		const vx = (this.upper_left_leg.velocity.x + this.upper_right_leg.velocity.x) / 4;
		const vy = (this.upper_left_leg.velocity.y + this.upper_right_leg.velocity.y) / 4;
		const torque = (this.upper_left_leg.angularVelocity + this.upper_right_leg.angularVelocity) / 4;

		const foods = this.findKNearest(boundary.food, 3);
		const foodInputs = [];
		for (let i = 0; i < 3; i++) {
			if (foods[i]) {
				foodInputs.push(dist(ctr.x, ctr.y, foods[i].x, foods[i].y) / width);
				foodInputs.push(Math.atan2(foods[i].y - ctr.y, foods[i].x - ctr.x) / Math.PI);
			} else { foodInputs.push(1, 0); }
		}

		this.decreaseEnergy();
		const result = this.brain.predict([ground_dist, vx, vy, torque, ...foodInputs]);
		this.move_m1(result[0]); this.move_m2(result[1]); this.move_m3(result[2]);
	}

	clone() {
		const p = Object.assign({}, this.params);
		const c = new Person(p);
		c.brain.dispose(); c.brain = this.brain.clone();
		return c;
	}

	kill(world) {
		Matter.World.remove(world, [this.upper_right_leg, this.upper_left_leg, this.lower_left_leg,
		this.lower_right_leg, this.left_joint, this.right_joint, this.main_joint,
		this.main_muscle, this.left_muscle, this.right_muscle]);
		this.brain.dispose();
	}

	mutate(rate = 0.05) {
		const fn = x => random(1) < rate ? x + randomGaussian() * 0.5 : x;
		['input_weights', 'recurrent_weights', 'output_weights', 'bias_h', 'bias_o'].forEach(k => {
			const d = this.brain[k].dataSync().map(fn);
			const s = this.brain[k].shape;
			this.brain[k].dispose(); this.brain[k] = tf.tensor(d, s);
		});
		const bm = (v, lo, hi) => random(1) < 0.1 ? constrain(v + randomGaussian() * 3, lo, hi) : v;
		this.params.upper_length = bm(this.params.upper_length, 15, 55);
		this.params.upper_width = bm(this.params.upper_width, 4, 16);
		this.params.lower_length = bm(this.params.lower_length, 15, 55);
		this.params.lower_width = bm(this.params.lower_width, 4, 14);
		Object.assign(this, {
			upper_length: this.params.upper_length, upper_width: this.params.upper_width,
			lower_length: this.params.lower_length, lower_width: this.params.lower_width
		});
	}

	crossover(partner) {
		const cross = (a, b) => {
			const m = Math.floor(Math.random() * a.length);
			return [...a.slice(0, m), ...b.slice(m)];
		};
		const child = this.clone();
		child.brain.dispose();
		['input_weights', 'recurrent_weights', 'output_weights', 'bias_h', 'bias_o'].forEach(k => {
			child.brain[k] = tf.tensor(
				cross(Array.from(this.brain[k].dataSync()), Array.from(partner.brain[k].dataSync())),
				this.brain[k].shape
			);
		});
		['upper_length', 'upper_width', 'lower_length', 'lower_width'].forEach(k => {
			child.params[k] = random(1) < 0.5 ? this.params[k] : partner.params[k];
			child[k] = child.params[k];
		});
		return child;
	}

	findKNearest(list, k) {
		const ctr = this.getCenter();
		return list.filter(f => !f.eaten)
			.map(f => ({ f, d: dist(ctr.x, ctr.y, f.x, f.y) }))
			.sort((a, b) => a.d - b.d).slice(0, k).map(e => e.f);
	}

	decreaseEnergy() {
		this.ticks_alive++;
		this.energy -= 0.2;
		if (this.energy <= 0) this.alive = false;
	}

	eat() { this.energy = Math.min(this.energy + 20, 150); this.food_score += 200; }

	getCenter() {
		return {
			x: (this.upper_left_leg.position.x + this.upper_right_leg.position.x +
				this.lower_left_leg.position.x + this.lower_right_leg.position.x) / 4,
			y: (this.upper_left_leg.position.y + this.upper_right_leg.position.y +
				this.lower_left_leg.position.y + this.lower_right_leg.position.y) / 4
		};
	}
}

function muscleMapper(v) {
	if (v < 0.25) return 0.25; if (v < 0.5) return 0.5;
	if (v < 0.75) return 0.75; return 1.0;
}