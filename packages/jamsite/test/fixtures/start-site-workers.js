const path = require('path')
const { Jamsite, start } = require('../..')

const jamsite = new Jamsite(path.join(__dirname, process.argv[2] || 'site'))
jamsite.config.server = { host: '127.0.0.1', port: 0 }
jamsite.config.workers = 2

start(jamsite).catch((err) => {
  console.error(err.message)
  process.exit(1)
})
