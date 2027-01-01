const http = require('http')
const { serve } = require('micro')

function registerShutdown (fn) {
  let run = false

  const wrapper = () => {
    if (!run) {
      run = true
      fn()
    }
  }

  process.on('SIGINT', wrapper)
  process.on('SIGTERM', wrapper)
  process.on('exit', wrapper)
}

// micro 10 leaves the request hanging when a handler throws a non-Error value,
// so wrap such values to always get an error response
function withErrors (handler) {
  return async (req, res) => {
    try {
      return await handler(req, res)
    } catch (err) {
      if (err instanceof Error) throw err
      const { statusCode, message = String(err) } = err || {}
      throw Object.assign(new Error(message), { statusCode })
    }
  }
}

function createServer (handler) {
  return http.createServer(serve(withErrors(handler)))
}

module.exports = function jamsiteServer (handler, listenOptions) {
  registerShutdown(() => console.log('jamsite: Gracefully shutting down.'))
  const server = createServer(handler)

  server.listen(listenOptions, () => {
    const details = server.address()
    registerShutdown(() => server.close())

    if (typeof details === 'string') {
      console.log(`jamsite: Accepting connections on ${details}`)
    } else if (typeof details === 'object' && details.port) {
      console.log(`jamsite: Accepting connections on http://${details.address}:${details.port}`)
    } else {
      console.log('jamsite: Accepting connections')
    }
  })

  return server
}

module.exports.createServer = createServer
