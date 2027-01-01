'use strict'
const { parentPort, workerData } = require('node:worker_threads')
const { Analysis } = require('./research')
const { binary, meta, r, d, threads } = workerData
const job = new Analysis(
  { info: async () => meta, bin: () => binary, threads },
  (k, v) => parentPort.postMessage({ k, v }),
)
parentPort.on('message', (m) => (m.cancel ? job.cancel() : job.pause(m.pause)))
job
  .run(r, d)
  .then(
    (result) => parentPort.postMessage({ result }),
    (e) => parentPort.postMessage({ error: e.message }),
  )
  .finally(() => parentPort.close())
