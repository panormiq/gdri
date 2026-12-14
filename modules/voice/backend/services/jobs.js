/**
 * FICHIER : modules/voice/backend/services/jobs.js
 * RÔLE : Une transcription à la fois, pour ne pas charger deux modèles dans la VRAM.
 */

const active = new Set();
const queue = [];
let running = false;

function isActive(id) {
  return active.has(String(id));
}

function drain() {
  if (running || queue.length === 0) return;
  const job = queue.shift();
  running = true;
  active.add(job.id);
  Promise.resolve()
    .then(job.fn)
    .then(function (value) { job.resolve(value); }, function (error) { job.reject(error); })
    .finally(function () {
      active.delete(job.id);
      running = false;
      drain();
    });
}

function enqueue(id, fn) {
  return new Promise(function (resolve, reject) {
    queue.push({ id: String(id), fn, resolve, reject });
    drain();
  });
}

module.exports = { enqueue, isActive };
