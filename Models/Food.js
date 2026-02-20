class Food {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = 10;
        this.eaten = false;
        // Slow random drift velocity
        this.vx = (Math.random() - 0.5) * 0.4;
        this.vy = (Math.random() - 0.5) * 0.4;
        this.body = Matter.Bodies.circle(x, y, this.size / 2, {
            isStatic: true, isSensor: true, label: 'food'
        });
    }

    /** Drift position each tick, bounce off canvas edges */
    update() {
        if (this.eaten) return;
        this.x += this.vx;
        this.y += this.vy;
        if (this.x < 25 || this.x > width - 25) this.vx *= -1;
        if (this.y < 25 || this.y > height - 55) this.vy *= -1;
        Matter.Body.setPosition(this.body, { x: this.x, y: this.y });
    }

    add_to_world(world) { Matter.World.add(world, this.body); }
    remove_from_world(world) { Matter.World.remove(world, this.body); }

    show() {
        if (this.eaten) return;
        const pulse = sin(frameCount * 0.12) * 1.5;
        noStroke();
        // glow halo
        fill(50, 220, 80, 55);
        ellipse(this.x, this.y, (this.size + pulse) * 2.2);
        // core
        fill(60, 235, 90);
        ellipse(this.x, this.y, this.size + pulse);
    }
}
