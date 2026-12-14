'use strict';

class DiagnosticQueue {
  constructor(concurrency = 2) {
    this.concurrency = Math.max(1, Number(concurrency) || 1);
    this.active = 0;
    this.pending = [];
  }

  run(task) {
    return new Promise((resolve, reject) => {
      this.pending.push({ task, resolve, reject });
      this.drain();
    });
  }

  drain() {
    while (this.active < this.concurrency && this.pending.length) {
      const entry = this.pending.shift();
      this.active += 1;
      Promise.resolve()
        .then(entry.task)
        .then(entry.resolve, entry.reject)
        .finally(() => {
          this.active -= 1;
          this.drain();
        });
    }
  }

  get waiting() {
    return this.pending.length;
  }
}

module.exports = DiagnosticQueue;
