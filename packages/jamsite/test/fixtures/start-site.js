const path = require('path')
const { Jamsite, start } = require('../..')

const jamsite = new Jamsite(path.join(__dirname, 'site'))

// let the OS pick a free port, the test reads it from the startup message
jamsite.config.server = { host: '127.0.0.1', port: 0 }

start(jamsite)
