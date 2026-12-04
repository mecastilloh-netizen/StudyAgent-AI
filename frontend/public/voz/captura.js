// Collect mono samples off the UI thread; the output stays silent.
class DictationCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(2048);
    this.used = 0;
    this.finished = false;
    this.port.onmessage = () => {
      this.finished = true;
      if (this.used) this.port.postMessage(this.samples.slice(0, this.used));
      this.port.postMessage(null);
    };
  }

  process(inputs) {
    if (this.finished) return false;
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let offset = 0; offset < channel.length;) {
      const count = Math.min(channel.length - offset, this.samples.length - this.used);
      this.samples.set(channel.subarray(offset, offset + count), this.used);
      offset += count;
      this.used += count;
      if (this.used === this.samples.length) {
        this.port.postMessage(this.samples, [this.samples.buffer]);
        this.samples = new Float32Array(2048);
        this.used = 0;
      }
    }
    return true;
  }
}

registerProcessor('studyagent-dictation', DictationCapture);
