const fs = require('fs')
const path = require('path')
const { parse: parsePath } = require('path-to-regexp')

const HEADERS_FILE = '_headers.json'
const INDEX_FILE = 'index.html'

// a rewrite pattern without parameters or wildcards points to exactly one url
// and can be pre-rendered just like a regular page path
function isLiteralPath (pattern) {
  try {
    return parsePath(pattern).every((token) => typeof token === 'string')
  } catch (e) {
    return false
  }
}

function stripBasePath (url, basePath) {
  const base = basePath.endsWith('/') ? basePath : basePath + '/'
  return url.startsWith(base)
    ? url.substring(base.length)
    : url.replace(/^\/+/, '')
}

function urlToFilePath (url, basePath, destPath) {
  let relPath = decodeURIComponent(stripBasePath(url, basePath))
  if (relPath === '' || relPath.endsWith('/')) {
    relPath += INDEX_FILE
  }

  const filePath = path.resolve(destPath, ...relPath.split('/'))
  const root = path.resolve(destPath)
  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    throw new Error(`Refusing to write "${url}" outside of destination folder`)
  }

  return filePath
}

function writeFile (filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content)
}

// collect response status and headers set by page frontmatter
function captureResponse (page) {
  const response = {
    statusCode: 200,
    headers: {},
    setHeader (name, value) {
      this.headers[name] = value
    }
  }
  page.setHeaders(response)
  return { statusCode: response.statusCode, headers: response.headers }
}

module.exports = async function build (jamsite, { log = () => {} } = {}) {
  const { paths, basePath, errors = {} } = jamsite.config
  const destPath = paths.dest

  if (!jamsite.ready) {
    await jamsite.start()
  }

  const result = {
    dest: destPath,
    pages: [],
    publicFiles: 0,
    skipped: [],
    errors: [],
    missingTranslations: jamsite.i18n ? jamsite.dataContext.missingTranslations() : []
  }

  fs.rmSync(destPath, { recursive: true, force: true })
  fs.mkdirSync(destPath, { recursive: true })

  // public files go first so that pages win on conflicts
  // the same way the pages handler goes before the static handler
  if (fs.existsSync(paths.public)) {
    fs.cpSync(paths.public, destPath, {
      recursive: true,
      dereference: !!jamsite.config.static.symlinks
    })
    result.publicFiles = countFiles(paths.public)
  }

  const urls = new Set(jamsite.router.getStaticUrls())
  for (const pattern of jamsite.router.getDynamicPaths()) {
    if (isLiteralPath(pattern)) {
      urls.add(pattern)
    } else {
      result.skipped.push({ url: pattern, reason: 'dynamic route with parameters' })
    }
  }

  const headersMeta = {}
  const page404 = errors['404']

  for (const url of [...urls].sort()) {
    let page
    try {
      page = await jamsite.pageByUrl(url)
    } catch (error) {
      // keep going so that all broken pages are reported at once
      result.errors.push({ url, error })
      log(`  ${url} FAILED: ${error.message}`)
      continue
    }

    if (page === null) {
      result.skipped.push({ url, reason: 'no page matched' })
      continue
    }

    const filePath = urlToFilePath(url, basePath, destPath)
    const response = captureResponse(page)
    writeFile(filePath, page.content)

    const relUrl = '/' + path.relative(destPath, filePath).split(path.sep).join('/')
    headersMeta[relUrl] = response
    result.pages.push(relUrl)
    log(`  ${relUrl}`)
  }

  if (page404) {
    // hosts pick the closest 404.html, so every language gets its own
    const files = jamsite.i18n
      ? jamsite.i18n.locales.map((locale) => ({
        relUrl: `${jamsite.i18n.prefix(locale)}404.html`,
        url: jamsite.localizeUrl(page404, jamsite.localePath(locale))
      }))
      : [{ relUrl: '/404.html', url: page404 }]

    for (const { relUrl, url } of files) {
      const page = await jamsite.pageByUrl(url)
      if (page === null) {
        throw new Error('Failed loading 404 error page!')
      }
      writeFile(path.join(destPath, relUrl), page.content)
      headersMeta[relUrl] = { ...captureResponse(page), statusCode: 404 }
      if (!result.pages.includes(relUrl)) {
        result.pages.push(relUrl)
        log(`  ${relUrl}`)
      }
    }
  }

  if (fs.existsSync(paths.api)) {
    result.skipped.push({ url: '/api', reason: 'api routes need the jamsite server' })
  }

  writeFile(
    path.join(destPath, HEADERS_FILE),
    JSON.stringify(headersMeta, null, 2) + '\n'
  )

  return result
}

function countFiles (dir) {
  let count = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    count += entry.isDirectory()
      ? countFiles(path.join(dir, entry.name))
      : 1
  }
  return count
}

module.exports.isLiteralPath = isLiteralPath
module.exports.urlToFilePath = urlToFilePath
