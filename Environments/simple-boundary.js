class SimpleBoundary {

    /**
     * Creates a physics boundary with a flat floor, ceiling, walls,
     * and a set of terrain features (ramps + platform bumps).
     */
    constructor() {
        const cf = { category: 0x0001 };
        const phys = { isStatic: true, friction: 0.9, collisionFilter: cf };

        // Main floor
        this.ground = Matter.Bodies.rectangle(width / 2, height - 15, width, 30, phys);

        // Ceiling & walls
        this.roof = Matter.Bodies.rectangle(width / 2, 10, width, 20, phys);
        this.left_wall = Matter.Bodies.rectangle(10, height / 2, 20, height, phys);
        this.right_wall = Matter.Bodies.rectangle(width - 10, height / 2, 20, height, phys);

        // ── Terrain features ────────────────────────────────────
        // Ramp 1: gentle slope ~25% across the canvas
        this.ramp1 = Matter.Bodies.rectangle(width * 0.30, height - 60, width * 0.18, 20, {
            ...phys,
            angle: -0.18  // ~10° upward slope
        });

        // Bump 1: small raised platform ~50% across
        this.bump1 = Matter.Bodies.rectangle(width * 0.52, height - 50, width * 0.10, 20, phys);

        // Ramp 2: steeper down-slope ~68% across
        this.ramp2 = Matter.Bodies.rectangle(width * 0.68, height - 55, width * 0.16, 20, {
            ...phys,
            angle: 0.22   // ~12° downward slope
        });

        // Bump 2: second raised platform ~83% across
        this.bump2 = Matter.Bodies.rectangle(width * 0.83, height - 48, width * 0.09, 20, phys);

        this._terrain = [this.ramp1, this.bump1, this.ramp2, this.bump2];
    }

    /** Add all bodies to the physics world */
    add_to_world() {
        Matter.World.add(world, [
            this.ground, this.roof, this.left_wall, this.right_wall,
            ...this._terrain
        ]);
    }

    /** Draw all boundaries on the canvas */
    display() {
        noStroke();

        // Ground & walls
        fill(color(118, 240, 155));
        rect(this.ground.position.x, this.ground.position.y, width, 30);
        rect(this.left_wall.position.x, this.left_wall.position.y, 20, height);
        rect(this.right_wall.position.x, this.right_wall.position.y, 20, height);

        // Terrain (slightly different shade)
        fill(color(80, 200, 120));
        this._terrain.forEach(b => {
            push();
            translate(b.position.x, b.position.y);
            rotate(b.angle);
            rectMode(CENTER);
            rect(0, 0, b.bounds.max.x - b.bounds.min.x, 20);
            pop();
        });
    }
}