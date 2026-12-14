'use strict';

const assert = require('assert');
const DiagnosticQueue = require('./diagnosticQueue');

async function run() {
  const queue = new DiagnosticQueue(1);
  const events = [];

  const first = queue.run(async () => {
    events.push('start-1');
    await new Promise((resolve) => setTimeout(resolve, 20));
    events.push('end-1');
    return 1;
  });
  const second = queue.run(async () => {
    events.push('start-2');
    events.push('end-2');
    return 2;
  });

  assert.equal(queue.waiting, 1);
  assert.deepEqual(await Promise.all([first, second]), [1, 2]);
  assert.deepEqual(events, ['start-1', 'end-1', 'start-2', 'end-2']);
  assert.equal(queue.waiting, 0);

  console.log('diagnosticQueue.test.js ok');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
