const fs = require('fs')
const path = require('path')
const { createHash } = require('crypto')

const URL_PATH = '/.well-known/appspecific/com.chrome.devtools.json'

// DevTools remembers a workspace by its id, so derive it from the path to keep
// it the same between restarts. DevTools expects a valid v4 UUID.
function workspaceUuid (root) {
  const bytes = createHash('sha256').update(root).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  return bytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}

// The response has a full local path, and the dev server is open to the local
// network, so only answer to this computer
function isLocal (req) {
  return /^(127\.|::1$|::ffff:127\.)/.test(req.socket.remoteAddress) &&
    /^localhost(:\d+)?$/i.test(req.headers.host)
}

// Lets Chrome DevTools save edits to the files of the site:
// https://developer.chrome.com/docs/devtools/automatic-workspaces
module.exports = function devtoolsWorkspace ({ root: sitePath, public: publicPath }) {
  const root = path.resolve(sitePath)
  const body = JSON.stringify({ workspace: { root, uuid: workspaceUuid(root) } })

  return (req, res, next) => {
    if (
      req.url.split('?', 1)[0] !== URL_PATH ||
      !isLocal(req) ||
      // a site can have its own file, e.g. when it runs in a container
      fs.existsSync(path.join(publicPath, URL_PATH))
    ) {
      return next()
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(body)
  }
}
