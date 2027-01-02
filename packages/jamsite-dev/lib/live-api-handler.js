const fs = require('fs')
const path = require('path')

// Finds the files of the site that require the given file, directly or not
function findDependents (root, filePath) {
  const nodeModules = path.join(root, 'node_modules') + path.sep
  const siteModules = Object.entries(require.cache).filter(([filename]) =>
    filename.startsWith(root + path.sep) && !filename.startsWith(nodeModules)
  )

  const found = new Set([filePath])
  // this also visits the files which are added on the way
  for (const dependency of found) {
    for (const [filename, { children }] of siteModules) {
      if (children.some((child) => child.filename === dependency)) {
        found.add(filename)
      }
    }
  }
  return [...found]
}

// Api handler that picks up changes in api files, and in the files they
// require, without a restart. Other loaded files and middleware keep their state.
module.exports = function liveApiHandler ({ root: sitePath, src, api }, createHandler) {
  // loaded files are known by their real path
  const root = fs.realpathSync(sitePath)
  const toRealPath = (filePath) => path.join(root, path.relative(sitePath, filePath))
  const apiPath = toRealPath(api) + path.sep

  let handler
  let error

  function load () {
    error = null
    try {
      handler = createHandler()
    } catch (err) {
      // show what is wrong in the browser until it is fixed
      error = err
    }
  }

  async function liveHandler (req, res) {
    if (error) throw error
    // there is no handler for a site without the api folder
    if (handler) await handler(req, res)
  }

  // returns whether the changed file, relative to src, affects the api
  liveHandler.reload = function reload (filePath) {
    const files = findDependents(root, path.join(toRealPath(src), filePath))
    // files that failed to load are not cached, so any change can be the fix
    if (!error && !files.some((file) => file.startsWith(apiPath))) return false

    files.forEach((file) => delete require.cache[file])
    load()
    return true
  }

  load()
  return liveHandler
}
