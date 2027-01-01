const cluster = require('cluster')
const path = require('path')

const RESTART_DELAY = 1000

// Runs the site in several processes which share one port
module.exports = function startWorkers (jamsite) {
  const { workers: count, server, paths } = jamsite.config
  let listening = 0
  let ready = false
  let stopping = false

  // Windows leaves it to the OS by default, which keeps picking the same process
  cluster.schedulingPolicy = cluster.SCHED_RR
  cluster.setupPrimary({
    exec: path.join(__dirname, 'worker.js'),
    args: [JSON.stringify({ sitePath: paths.root, server })]
  })

  function startWorker () {
    // a message to a process which has just died fails, and without a listener
    // this would stop the main process as well. The exit event handles the rest
    cluster.fork().on('error', () => {})
  }

  function stop () {
    if (stopping) return
    stopping = true
    console.log('jamsite: Gracefully shutting down.')
    Object.values(cluster.workers).forEach((worker) => worker.process.kill('SIGTERM'))
  }

  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)

  return new Promise((resolve, reject) => {
    cluster.on('listening', (worker, { address, port }) => {
      listening++
      if (ready || listening < count) return

      ready = true
      console.log(`jamsite: Accepting connections on http://${address}:${port} (${count} processes)`)
      resolve()
    })

    cluster.on('exit', (worker, code, signal) => {
      if (stopping) return

      if (!ready) {
        // the site itself is broken, restarting would not help
        stopping = true
        Object.values(cluster.workers).forEach((worker) => worker.process.kill('SIGTERM'))
        reject(new Error(`Server process failed to start (${signal || code})`))
        return
      }

      console.error(`jamsite: Server process exited (${signal || code}), starting a new one`)
      setTimeout(() => { if (!stopping) startWorker() }, RESTART_DELAY)
    })

    for (let i = 0; i < count; i++) startWorker()
  })
}
