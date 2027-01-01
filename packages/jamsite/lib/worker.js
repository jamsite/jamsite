// Entry point of a server process started by workers.js
const cluster = require('cluster')
const Jamsite = require('./jamsite')
const getRequestHandler = require('./request-handler')
const { createServer } = require('./jamsite-server')

const { sitePath, server: listenOptions } = JSON.parse(process.argv[2])

async function main () {
  const jamsite = new Jamsite(sitePath)
  await jamsite.start()
  // files which failed to load stop the process only after this turn of the event
  // loop, let it happen before the main process counts this one as started
  await new Promise((resolve) => setImmediate(resolve))
  createServer(getRequestHandler(jamsite)).listen(listenOptions)
}

// the main process decides when to stop, Ctrl+C reaches all processes at once
process.on('SIGINT', () => {})
// stop accepting connections, finish the open requests and exit
process.on('SIGTERM', () => cluster.worker.disconnect())

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
