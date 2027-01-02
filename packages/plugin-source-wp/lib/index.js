const path = require('path')
const fs = require('fs')
const sourceWp = require('./source-wp')

module.exports = {
  options: {},

  async onAfterLoadRes (jamsite) {
    return loadWpData(jamsite, this.options)
  },

  setOptions (options) {
    this.options = options
  }
}

async function loadWpData (jamsite, options) {
  const {
    refreshCache = false,
    useCache = true,
    endpoint,
    exclude = []
  } = options

  // read data from stale cache unless configured otherwise
  const cacheDir = path.join(jamsite.config.paths.var, 'plugin-source-wp')
  const cachedData = (useCache && !refreshCache)
    ? readFromCache(cacheDir, exclude)
    : false

  // use cachedData or fetch data from wp endpoint
  const data = cachedData || await sourceWp({ endpoint, exclude })

  // import data into jamsite
  importData(jamsite, data)

  // save data to stale cache unless configured otherwise
  if (data && useCache && (refreshCache || !cachedData)) {
    saveToCache(data, cacheDir)
  }

  return data
}

function importData (jamsite, data) {
  for (const name in data) {
    jamsite.dataContext.addStatic(name, data[name])
  }
}

function readFromCache (cacheDir, exclude) {
  if (!fs.existsSync(cacheDir)) return false

  const files = fs.readdirSync(cacheDir)
    .filter((fileName) => fileName.endsWith('.json'))
    .map((fileName) => path.join(cacheDir, fileName))
  if (!files.length) return false

  const res = {}
  try {
    files.forEach((filePath) => {
      const { name } = path.parse(filePath)
      if (exclude.includes(name)) return
      res[name] = JSON.parse(
        fs.readFileSync(filePath, { encoding: 'utf8' })
      )
    })
  } catch (e) {
    // another server process is replacing the cache right now
    if (e.code === 'ENOENT') return false
    throw e
  }
  return res
}

// Replaces the whole cache, so that content types which are gone don't come back.
// It is written aside first: a cache that exists is always complete.
function saveToCache (data, cacheDir) {
  const newDir = `${cacheDir}-${process.pid}`
  try {
    fs.rmSync(newDir, { recursive: true, force: true })
    fs.mkdirSync(newDir, { recursive: true })
    for (const name in data) {
      const fsPath = path.join(newDir, `${name}.json`)
      fs.writeFileSync(fsPath, JSON.stringify(data[name], null, 2))
    }

    fs.rmSync(cacheDir, { recursive: true, force: true })
    fs.renameSync(newDir, cacheDir)
  } catch (e) {
    // another server process has just saved the same data
    if (!['ENOTEMPTY', 'EEXIST'].includes(e.code)) throw e
  } finally {
    fs.rmSync(newDir, { recursive: true, force: true })
  }
}
