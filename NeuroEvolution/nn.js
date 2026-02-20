/** Recurrent Neural Network — 3-layer with hidden state memory */
class NeuralNetwork {
    constructor(input_nodes, hidden_nodes, output_nodes) {
        this.input_nodes = input_nodes;
        this.hidden_nodes = hidden_nodes;
        this.output_nodes = output_nodes;

        this.input_weights = tf.randomNormal([input_nodes, hidden_nodes]);
        this.recurrent_weights = tf.randomNormal([hidden_nodes, hidden_nodes]).mul(0.05);
        this.output_weights = tf.randomNormal([hidden_nodes, output_nodes]);
        this.bias_h = tf.zeros([1, hidden_nodes]);
        this.bias_o = tf.zeros([1, output_nodes]);

        // CPU-side hidden state — avoids persistent tensor leaks
        this.h_state = new Float32Array(hidden_nodes);
    }

    predict(user_input) {
        let output;
        tf.tidy(() => {
            const x = tf.tensor(user_input, [1, this.input_nodes]);
            const h_prev = tf.tensor(Array.from(this.h_state), [1, this.hidden_nodes]);
            const hidden = x.matMul(this.input_weights)
                .add(h_prev.matMul(this.recurrent_weights))
                .add(this.bias_h).sigmoid();
            // copy hidden state to CPU before tidy disposes it
            this.h_state = hidden.dataSync().slice();
            output = hidden.matMul(this.output_weights).add(this.bias_o).sigmoid().dataSync();
        });
        return output;
    }

    resetState() { this.h_state = new Float32Array(this.hidden_nodes); }

    clone() {
        const c = new NeuralNetwork(this.input_nodes, this.hidden_nodes, this.output_nodes);
        c.dispose();
        c.input_weights = tf.clone(this.input_weights);
        c.recurrent_weights = tf.clone(this.recurrent_weights);
        c.output_weights = tf.clone(this.output_weights);
        c.bias_h = tf.clone(this.bias_h);
        c.bias_o = tf.clone(this.bias_o);
        return c;
    }

    serialize() {
        return {
            input_nodes: this.input_nodes, hidden_nodes: this.hidden_nodes, output_nodes: this.output_nodes,
            IW: Array.from(this.input_weights.dataSync()), IW_s: this.input_weights.shape,
            RW: Array.from(this.recurrent_weights.dataSync()), RW_s: this.recurrent_weights.shape,
            OW: Array.from(this.output_weights.dataSync()), OW_s: this.output_weights.shape,
            bh: Array.from(this.bias_h.dataSync()), bh_s: this.bias_h.shape,
            bo: Array.from(this.bias_o.dataSync()), bo_s: this.bias_o.shape,
        };
    }

    load(d) {
        this.dispose();
        this.input_nodes = d.input_nodes; this.hidden_nodes = d.hidden_nodes; this.output_nodes = d.output_nodes;
        this.input_weights = tf.tensor(d.IW, d.IW_s);
        this.recurrent_weights = tf.tensor(d.RW, d.RW_s);
        this.output_weights = tf.tensor(d.OW, d.OW_s);
        this.bias_h = tf.tensor(d.bh, d.bh_s);
        this.bias_o = tf.tensor(d.bo, d.bo_s);
        this.h_state = new Float32Array(this.hidden_nodes);
    }

    dispose() {
        [this.input_weights, this.recurrent_weights, this.output_weights, this.bias_h, this.bias_o]
            .forEach(t => t && t.dispose());
    }
}