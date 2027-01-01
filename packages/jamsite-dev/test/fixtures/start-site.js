const path = require('path')
const { JamsiteDev, start } = require('../..')

const jamsiteDev = new JamsiteDev(path.join(__dirname, 'site'))
jamsiteDev.config.server.host = '127.0.0.1'

start(jamsiteDev)
