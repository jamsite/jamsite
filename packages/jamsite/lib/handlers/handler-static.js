const fs = require('fs')
const serve = require('serve-handler')

// serve-handler leaves the file open when it answers 304 or when the client
// disconnects early, so close it together with the response
function createReadStream (res, filePath, options) {
  const stream = fs.createReadStream(filePath, options)
  if (res.closed) {
    stream.destroy()
  } else {
    res.once('close', () => stream.destroy())
  }
  return stream
}

module.exports = function getStaticHandler (jamsite) {
  const { static: serveConfig } = jamsite.config
  return (req, res) => serve(req, res, serveConfig, {
    createReadStream: (filePath, options) => createReadStream(res, filePath, options),
    sendError () {
      // no-op
      // todo: actually it is required to diable 404 errors only
    }
  })
}
