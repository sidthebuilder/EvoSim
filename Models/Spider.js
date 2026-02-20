/**
 * Spider — 4-legged creature morphology.
 * Uses a central body with 4 legs (each with upper + lower segment).
 * Neural network: 10 inputs (body-state + 3 food), 64 hidden, 4 outputs (one per leg).
 */
class Spider {
    constructor(params) {
        this.id = params.id;
        this.body_w = params.body_w || 36;
        this.body_h = params.body_h || 12;
        this.upper_length = params.upper_length || 28;
        this.leg_width = params.leg_width || 6;
        this.lower_length = params.lower_length || 26;
        this.score = 0;
        this.food_score = 0;
        this.ticks_alive = 0;
        this.fitness = 0;
        this.parents = [];
        this.params = params;
        this.energy = 110;
        this.alive = true;
        this.type = 'spider';
        // RNN: 10 inputs, 64 hidden, 4 outputs
        this.brain = new NeuralNetwork(10, 64, 4);
        this._buildBodies();
        this.init();
    }

    _buildBodies() {
        const { x, y, body_w, body_h, upper_length, leg_width, lower_length } = this;
        const hl = this.upper_length; // half leg
        const cat = { category: 0x0010, mask: 0x0001 };
        const phys = { friction: 0.85, restitution: 0.05, density: 0.04, collisionFilter: cat };

        // Central body
        this.body = Matter.Bodies.rectangle(x, y, this.body_w, this.body_h, phys);

        // 4 upper legs (FL, FR, BL, BR) — offset from body corners
        const offX = this.body_w / 2 - 2;
        const offY = this.body_h / 2;
        this.leg_fl_upper = Matter.Bodies.rectangle(x - offX, y + offY + hl / 2, this.leg_width, this.upper_length, phys);
        this.leg_fr_upper = Matter.Bodies.rectangle(x + offX, y + offY + hl / 2, this.leg_width, this.upper_length, phys);
        this.leg_bl_upper = Matter.Bodies.rectangle(x - offX - 18, y + offY + hl / 2, this.leg_width, this.upper_length, phys);
        this.leg_br_upper = Matter.Bodies.rectangle(x + offX + 18, y + offY + hl / 2, this.leg_width, this.upper_length, phys);

        // 4 lower legs
        const ly = y + offY + hl + this.lower_length / 2;
        this.leg_fl_lower = Matter.Bodies.rectangle(x - offX, ly, this.leg_width, this.lower_length, phys);
        this.leg_fr_lower = Matter.Bodies.rectangle(x + offX, ly, this.leg_width, this.lower_length, phys);
        this.leg_bl_lower = Matter.Bodies.rectangle(x - offX - 18, ly, this.leg_width, this.lower_length, phys);
        this.leg_br_lower = Matter.Bodies.rectangle(x + offX + 18, ly, this.leg_width, this.lower_length, phys);
    }

    get x() { return this.params.x; }
    get y() { return this.params.y; }

    init() {
        const mkC = (bA, bB, ptA, ptB, len = 0) =>
            Matter.Constraint.create({ bodyA: bA, bodyB: bB, pointA: ptA, pointB: ptB, length: len, stiffness: 1 });
        const mkM = (bA, bB, len) => Matter.Constraint.create({ bodyA: bA, bodyB: bB, length: len, stiffness: 1 });
        const hl = this.upper_length / 2;
        const attach = (upper, lower) => ({
            joint: mkC(upper, lower, { x: 0, y: hl }, { x: 0, y: -hl }),
            muscle: mkM(upper, lower, (this.upper_length + this.lower_length) / 3)
        });
        const afl = attach(this.leg_fl_upper, this.leg_fl_lower);
        const afr = attach(this.leg_fr_upper, this.leg_fr_lower);
        const abl = attach(this.leg_bl_upper, this.leg_bl_lower);
        const abr = attach(this.leg_br_upper, this.leg_br_lower);
        this.joints = [afl.joint, afr.joint, abl.joint, abr.joint];
        this.muscles = [afl.muscle, afr.muscle, abl.muscle, abr.muscle];

        // Body-to-leg joints
        const offX = this.body_w / 2 - 2;
        const bj = (leg, pt) => mkC(this.body, leg, pt, { x: 0, y: -hl });
        this.body_joints = [
            bj(this.leg_fl_upper, { x: -offX, y: this.body_h / 2 }),
            bj(this.leg_fr_upper, { x: offX, y: this.body_h / 2 }),
            bj(this.leg_bl_upper, { x: -offX - 18, y: this.body_h / 2 }),
            bj(this.leg_br_upper, { x: offX + 18, y: this.body_h / 2 }),
        ];
    }

    add_to_world(world) {
        Matter.World.add(world, [this.body,
        this.leg_fl_upper, this.leg_fr_upper, this.leg_bl_upper, this.leg_br_upper,
        this.leg_fl_lower, this.leg_fr_lower, this.leg_bl_lower, this.leg_br_lower,
        ...this.joints, ...this.muscles, ...this.body_joints]);
    }

    show() {
        const col = color(180, 100, 220); // purple spiders
        const legs = [this.leg_fl_upper, this.leg_fr_upper, this.leg_bl_upper, this.leg_br_upper,
        this.leg_fl_lower, this.leg_fr_lower, this.leg_bl_lower, this.leg_br_lower];
        legs.forEach(b => {
            fill(col); noStroke();
            beginShape(); for (const v of b.vertices) vertex(v.x, v.y); endShape(CLOSE);
        });
        // body
        fill(200, 120, 240); noStroke();
        beginShape(); for (const v of this.body.vertices) vertex(v.x, v.y); endShape(CLOSE);
    }

    adjust_score() {
        const dist_score = Math.max(this.body.position.x, 0);
        this.score = dist_score + this.food_score + this.ticks_alive * 0.02;
    }

    think(boundary) {
        const ctr = this.getCenter();
        const ground_dist = (boundary.ground.position.y - ctr.y) / height;
        const vx = this.body.velocity.x / 4;
        const vy = this.body.velocity.y / 4;
        const torque = this.body.angularVelocity / 4;

        const foods = this._findKNearest(boundary.food, 3);
        const foodInputs = [];
        for (let i = 0; i < 3; i++) {
            if (foods[i]) {
                foodInputs.push(dist(ctr.x, ctr.y, foods[i].x, foods[i].y) / width);
                foodInputs.push(Math.atan2(foods[i].y - ctr.y, foods[i].x - ctr.x) / Math.PI);
            } else { foodInputs.push(1, 0); }
        }

        this.ticks_alive++;
        this.energy -= 0.25;
        if (this.energy <= 0) this.alive = false;

        const result = this.brain.predict([ground_dist, vx, vy, torque, ...foodInputs]);
        // Control each leg muscle independently
        this.muscles[0].length = muscleMapper(result[0]) * (this.upper_length + this.lower_length) / 3;
        this.muscles[1].length = muscleMapper(result[1]) * (this.upper_length + this.lower_length) / 3;
        this.muscles[2].length = muscleMapper(result[2]) * (this.upper_length + this.lower_length) / 3;
        this.muscles[3].length = muscleMapper(result[3]) * (this.upper_length + this.lower_length) / 3;
    }

    eat() { this.energy = Math.min(this.energy + 20, 160); this.food_score += 200; }

    clone() {
        const c = new Spider(Object.assign({}, this.params));
        c.brain.dispose(); c.brain = this.brain.clone(); return c;
    }

    kill(world) {
        Matter.World.remove(world, [this.body,
        this.leg_fl_upper, this.leg_fr_upper, this.leg_bl_upper, this.leg_br_upper,
        this.leg_fl_lower, this.leg_fr_lower, this.leg_bl_lower, this.leg_br_lower,
        ...this.joints, ...this.muscles, ...this.body_joints]);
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
        this.params.upper_length = bm(this.params.upper_length, 15, 50);
        this.params.lower_length = bm(this.params.lower_length, 15, 50);
        this.params.body_w = bm(this.params.body_w, 24, 50);
        this.upper_length = this.params.upper_length;
        this.lower_length = this.params.lower_length;
        this.body_w = this.params.body_w;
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
        ['upper_length', 'lower_length', 'body_w'].forEach(k => {
            child.params[k] = random(1) < 0.5 ? this.params[k] : partner.params[k];
            child[k] = child.params[k];
        });
        return child;
    }

    _findKNearest(list, k) {
        const ctr = this.getCenter();
        return list.filter(f => !f.eaten)
            .map(f => ({ f, d: dist(ctr.x, ctr.y, f.x, f.y) }))
            .sort((a, b) => a.d - b.d).slice(0, k).map(e => e.f);
    }

    getCenter() {
        return { x: this.body.position.x, y: this.body.position.y };
    }
}
