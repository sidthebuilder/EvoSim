/**
 * WebM canvas recorder using MediaRecorder API.
 * Usage: const rec = new Recorder(canvas.elt); rec.start(); ... rec.stop();
 */
class Recorder {
    constructor(canvasEl) {
        this.canvasEl = canvasEl;
        this.chunks = [];
        this.media = null;
        this.recording = false;
    }

    start() {
        if (this.recording) return;
        this.chunks = [];
        const stream = this.canvasEl.captureStream(30);
        const opts = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
            ? { mimeType: 'video/webm;codecs=vp9' }
            : { mimeType: 'video/webm' };
        this.media = new MediaRecorder(stream, opts);
        this.media.ondataavailable = e => { if (e.data.size > 0) this.chunks.push(e.data); };
        this.media.start(100); // collect every 100ms
        this.recording = true;
        console.log('[Recorder] Started');
    }

    stop(filename = 'evolution.webm') {
        if (!this.recording || !this.media) return;
        this.media.onstop = () => {
            const blob = new Blob(this.chunks, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = filename; a.click();
            URL.revokeObjectURL(url);
            console.log('[Recorder] Saved', filename);
        };
        this.media.stop();
        this.recording = false;
    }

    toggle(filename) {
        this.recording ? this.stop(filename) : this.start();
        return this.recording;
    }
}
