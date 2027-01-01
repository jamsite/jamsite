const MemoryCache = require('./memory-cache')

const MAX_AGE = 1000
const MAX_FILE_SIZE = 1024 * 1024
const MAX_TOTAL_SIZE = 64 * 1024 * 1024

// Keeps small static files in memory. Every entry is used for a second and then
// read from disk again, so file changes show up without a restart.
module.exports = function staticCache (handler) {
  const cache = new MemoryCache(MAX_TOTAL_SIZE)

  // save the response while it is being sent
  function record (key, res) {
    const { writeHead, write } = res
    let headers = null
    let chunks = []
    let size = 0

    res.writeHead = function (statusCode, fileHeaders) {
      if (statusCode === 200 && fileHeaders && fileHeaders['Content-Length'] <= MAX_FILE_SIZE) {
        headers = { ...fileHeaders }
      }
      return writeHead.apply(this, arguments)
    }

    res.write = function (chunk) {
      if (headers) {
        chunks.push(chunk)
        size += chunk.length

        // the client has the whole file after this write
        if (size === headers['Content-Length']) {
          cache.set(key, { headers, body: Buffer.concat(chunks) }, size, MAX_AGE)
          headers = null
          chunks = []
        }
      }
      return write.apply(this, arguments)
    }
  }

  return async function cachedStaticHandler (req, res) {
    // middleware may have set another status code, leave it to the handler
    if (req.method !== 'GET' || req.headers.range || res.statusCode !== 200) {
      return handler(req, res)
    }

    const key = req.url.split('?', 1)[0]
    const file = cache.get(key)

    if (!file) {
      record(key, res)
      return handler(req, res)
    }

    const { headers, body } = file
    if (headers.ETag && headers.ETag === req.headers['if-none-match']) {
      res.statusCode = 304
      res.end()
      return
    }

    res.writeHead(200, headers)
    res.end(body)
  }
}
