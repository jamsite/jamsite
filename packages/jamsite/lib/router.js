const path = require('path')
const { match: pathMatch } = require('path-to-regexp')

const INDEX_FILE = 'index.html'

function createMatch ({ pageTemplate, route, locale, alternates }, requestParams = {}) {
  return {
    pageTemplate,
    thisContext: route.$thisContext ?? null,
    requestParams,
    locale,
    alternates
  }
}

// Links pages which are translations of each other. Pages of a collection
// are translations when their paths differ only in the language prefix.
function linkAlternates (alternates, { name, locale, route, isCollection }, path) {
  if (locale === undefined) return undefined

  const key = JSON.stringify(isCollection ? [name, route.path] : [name])
  if (!alternates.has(key)) alternates.set(key, [])
  const pages = alternates.get(key)
  pages.push({ locale, path })
  return pages
}

function normalizePath (pageName, pagePath, basePath = '/') {
  let normalized = pagePath

  if (normalized.endsWith('/')) {
    normalized += INDEX_FILE
  }

  if (!normalized.startsWith('/')) {
    if (pageName === pagePath) {
      normalized = '/' + normalized
    } else {
      normalized = path.posix.join('/', path.dirname(pageName), normalized)
    }
  }

  normalized = basePath + normalized
  normalized = normalized.replace(/(\\+)|(\/\/+)/g, '/')
  return normalized
}

class Router {
  // staticRoutes = {}
  // dynamicRoutes = []

  constructor (options) {
    this.basePath = options.basePath
    this.cleanUrls = options.cleanUrls === true
  }

  // pages: [{ pageTemplate, route }], multilingual sites also set
  // `name`, `locale` and `prefix`
  setPages (pages) {
    this.staticRoutes = {}
    this.dynamicRoutes = []
    const alternates = new Map()

    for (const { pageTemplate, route: pageRoute, name, locale, prefix } of pages) {
      const isCollection = Array.isArray(pageRoute)

      for (const route of isCollection ? pageRoute : [pageRoute]) {
        const target = this.addRoute(route, pageTemplate, { locale, prefix })
        target.alternates = linkAlternates(
          alternates,
          { name, locale, route, isCollection },
          this.cleanPath(target.path)
        )
      }
    }

    // A catch-all of the default language, which has no prefix, also matches
    // urls of other languages, so theirs go first. Sorting keeps the order
    // within a language.
    this.dynamicRoutes.sort((a, b) => b.target.prefixed - a.target.prefixed)
  }

  // url of a page the way it should be linked to
  cleanPath (pagePath) {
    if (pagePath.endsWith('/' + INDEX_FILE)) {
      return pagePath.slice(0, -INDEX_FILE.length)
    }
    return this.cleanUrls ? pagePath.replace(/\.html$/, '') : pagePath
  }

  addRoute (route, pageTemplate, { locale, prefix = '/' } = {}) {
    const { pageName } = pageTemplate
    const { rewrite, path: pagePath } = route

    const basePath = this.basePath + prefix

    // route target object
    const target = {
      pageTemplate,
      route,
      locale,
      prefixed: prefix !== '/',
      path: normalizePath(pageName, pagePath, basePath)
    }

    this.addStaticRoute(target.path, target)

    if (rewrite) {
      for (const pattern of Array.isArray(rewrite) ? rewrite : [rewrite]) {
        this.addDynamicRoute(normalizePath(pageName, pattern, basePath), target)
      }
    }

    return target
  }

  addStaticRoute (normalizedPath, target) {
    this.staticRoutes[normalizedPath] = target
  }

  addDynamicRoute (normalizedPath, target) {
    const match = pathMatch(normalizedPath, { strict: true, decode: decodeURIComponent })
    this.dynamicRoutes.push({ match, target, path: normalizedPath })
  }

  getStaticUrls () {
    return Object.keys(this.staticRoutes)
  }

  // `path` is the url to link to, `alternates` are set on multilingual sites
  getPages () {
    return Object.values(this.staticRoutes).map(({ path, alternates }) => ({
      path: this.cleanPath(path),
      alternates
    }))
  }

  getDynamicPaths () {
    return this.dynamicRoutes.map(({ path }) => path)
  }

  matchStatic (url) {
    const pagePath = url.endsWith('/') ? url + INDEX_FILE : url
    if (pagePath in this.staticRoutes) {
      return createMatch(this.staticRoutes[pagePath])
    }

    const htmlPath = pagePath + '.html'
    return this.cleanUrls && htmlPath in this.staticRoutes
      ? createMatch(this.staticRoutes[htmlPath])
      : null
  }

  matchDynamic (url) {
    for (const { match, target } of this.dynamicRoutes) {
      const result = match(url)
      if (result) {
        return createMatch(target, result.params)
      }
    }

    return null
  }

  matchUrl (url) {
    const requestPath = url.split('?', 1)[0]
    return this.matchStatic(requestPath) || this.matchDynamic(requestPath)
  }
}

module.exports = Router
