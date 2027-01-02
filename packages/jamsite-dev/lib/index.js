const http = require('http')
const { micro, getRequestHandler } = require('@jamsite/jamsite')
const bs = require('browser-sync').create()
const JamsiteDev = require('./jamsite-dev')
const devtoolsWorkspace = require('./devtools-workspace')

module.exports.JamsiteDev = JamsiteDev

module.exports.start = function start (jamsiteDev) {
  const jamsiteHandler = getRequestHandler(jamsiteDev)
  const config = getConfig(jamsiteDev.config)

  jamsiteDev.start()
  bs.init(config.bs)
  http.createServer(micro.serve(jamsiteHandler)).listen(config.server)
  jamsiteDev.on('update', () => bs.reload())
}

function getConfig (config) {
  const devPort = 3030
  config.bs = {
    proxy: `${config.server.host}:${devPort}`,
    // Browsersync can't use port 0, it picks a free port from 3000 up instead
    port: config.server.port || 3000,
    // The proxy hides who sent a request, so this can't be a Jamsite middleware
    middleware: [devtoolsWorkspace(config.paths)],
    open: false,
    notify: false
  }

  config.server.port = devPort
  return config
}
