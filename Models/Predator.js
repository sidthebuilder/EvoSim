/**
 * Predator — Co-evolves alongside prey.
 * Inputs: body state (4) + 2 nearest prey (dist+angle = 4) = 8 inputs
 * Outputs: 3 muscle controls
 * Scores by catching (touching) prey creatures.
 */
class Predator {
    constructor(params) {
        this.id = params.id;
        this.upper_length = params.upper_length;
        this.upper_width = params.upper_width;
        this.lower_length = params.lower_length;
        this.lower_width = params.lower_width;
        this.score = 0;
        this.catch_score = 0;
        this.ticks_alive = 0;
        this.fitness = 0;
        this.parents = [];
        this.params = params;
        this.energy = 120;
        this.alive = true;
        this.type = 'predator';
        // RNN: 8 inputs (body + 2 prey), 48 hidden, 3 outputs
        this.brain = new NeuralNetwork(8, 48, 3);
        this._buildBodies();
        this.init();
    }

    _buildBodies() {
        const p = this.params;
        const mk = (x, y, w, h, cat) => Matter.Bodies.rectangle(x, y, w, h, {
            friction: 0.7, restitution: 0.1, density: 0.06,
            collisionFilter: { category: cat, mask: 0x0001 }
        });
        this.upper_left_leg = mk(p.x, p.y, p.upper_width, p.upper_length, 0x0008);
        this.lower_left_leg = mk(p.x, p.y + p.upper_length, p.lower_width, p.lower_length, 0x0008);
        this.upper_right_leg = mk(p.x - 1, p.y, p.upper_width, p.upper_length, 0x0008);
        this.lower_right_leg = mk(p.x, p.y + p.upper_length, p.lower_width, p.lower_length, 0x0008);
    }

    init() {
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
        // Predators render fiery red-orange
        const bodies = [this.upper_left_leg, this.upper_right_leg, this.lower_left_leg, this.lower_right_leg];
        const cols = [color(220, 50, 30), color(240, 100, 20), color(200, 40, 20), color(230, 80, 20)];
        bodies.forEach((b, i) => {
            fill(cols[i]); noStroke();
            beginShape(); for (const v of b.vertices) vertex(v.x, v.y); endShape(CLOSE);
        });
        // Catchzone indicator
        const ctr = this.getCenter();
        noFill(); stroke(255, 60, 40, 80); strokeWeight(1);
        ellipse(ctr.x, ctr.y, PREDATOR_CATCH_RADIUS * 2);
        noStroke();
    }

    move_m1(v) { this.main_muscle.length = muscleMapper(v) * this.upper_length; }
    move_m2(v) { this.left_muscle.length = muscleMapper(v) * ((this.upper_length + this.lower_length) / 2); }
    move_m3(v) { this.right_muscle.length = muscleMapper(v) * ((this.upper_length + this.lower_length) / 2); }

    adjust_score() { this.score = this.catch_score + this.ticks_alive * 0.01; }

    think(boundary, preyList) {
        const ctr = this.getCenter();
        const ground_dist = (boundary.ground.position.y - ctr.y) / height;
        const vx = (this.upper_left_leg.velocity.x + this.upper_right_leg.velocity.x) / 4;
        const vy = (this.upper_left_leg.velocity.y + this.upper_right_leg.velocity.y) / 4;
        const torque = (this.upper_left_leg.angularVelocity + this.upper_right_leg.angularVelocity) / 4;

        // Find 2 nearest alive prey
        const nearest = preyList.filter(p => p.alive)
            .map(p => { const pc = p.getCenter(); return { p: pc, d: dist(ctr.x, ctr.y, pc.x, pc.y) }; })
            .sort((a, b) => a.d - b.d).slice(0, 2);

        const preyInputs = [];
        for (let i = 0; i < 2; i++) {
            if (nearest[i]) {
                preyInputs.push(nearest[i].d / width);
                preyInputs.push(Math.atan2(nearest[i].p.y - ctr.y, nearest[i].p.x - ctr.x) / Math.PI);
            } else { preyInputs.push(1, 0); }
        }

        this.ticks_alive++;
        this.energy -= 0.15;
        if (this.energy <= 0) this.alive = false;

        const result = this.brain.predict([ground_dist, vx, vy, torque, ...preyInputs]);
        this.move_m1(result[0]); this.move_m2(result[1]); this.move_m3(result[2]);
    }

    catchPrey() { this.catch_score += 500; this.energy = Math.min(this.energy + 30, 180); }

    clone() {
        const c = new Predator(Object.assign({}, this.params));
        c.brain.dispose(); c.brain = this.brain.clone(); return c;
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
    }

    crossover(partner) {
        const cross = (a, b) => { const m = Math.floor(Math.random() * a.length); return [...a.slice(0, m), ...b.slice(m)]; };
        const child = this.clone(); child.brain.dispose();
        ['input_weights', 'recurrent_weights', 'output_weights', 'bias_h', 'bias_o'].forEach(k => {
            child.brain[k] = tf.tensor(
                cross(Array.from(this.brain[k].dataSync()), Array.from(partner.brain[k].dataSync())),
                this.brain[k].shape
            );
        });
        return child;
    }

    getCenter() {
        return {
            x: (this.upper_left_leg.position.x + this.upper_right_leg.position.x +
                this.lower_left_leg.position.x + this.lower_right_leg.position.x) / 4,
            y: (this.upper_left_leg.position.y + this.upper_right_leg.position.y +
                this.lower_left_leg.position.y + this.lower_right_leg.position.y) / 4
        };
    }
}

const PREDATOR_CATCH_RADIUS = 35;
