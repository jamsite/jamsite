const os = require('os')
const path = require('path')
const EventEmitter = require('events')
const Handlebars = require('handlebars')
const Router = require('./router')
const Plugins = require('./plugins')
const assemblePageHeaders = require('./assemble-page-headers')
const DataContext = require('./data-context')
const I18n = require('./i18n')
const I18nDataContext = require('./i18n-data-context')
const MemoryCache = require('./memory-cache')
const Watcher = require('./watcher')
const conventions = require('./jamsite-conventions')
const buildSite = require('./build')
const getApiHandler = require('./handlers/handler-api')
const errorPage = require('./error-page')
const { isPromise } = require('./page-template/maybe-promise')

const EVENT_READY = 'ready'
const PAGE_CACHE_SIZE = 64 * 1024 * 1024

function parseWorkers (workers = 1) {
  if (workers === 'auto') return os.availableParallelism()

  if (!Number.isInteger(workers) || workers < 1) {
    throw new Error('Config "server.workers" must be a positive integer or "auto"')
  }
  return workers
}

class Jamsite extends EventEmitter {
  constructor (sitePath) {
    super()
    this.ready = false
    this.pageTemplatePromises = {}
    this.config = this.initConfig(sitePath)
    this.handlebars = Handlebars.create()
    this.i18n = this.config.i18n ? new I18n(this.config.i18n) : null
    this.dataContext = this.i18n ? new I18nDataContext(this.i18n) : new DataContext()
    this.pageCache = new MemoryCache(PAGE_CACHE_SIZE)
    this.router = this.initRouter()
    this.plugins = this.initPlugins()
    this.watcher = null
  }

  initRouter () {
    return new Router({
      basePath: this.config.basePath,
      cleanUrls: this.config.static.cleanUrls
    })
  }

  initConfig (sitePath) {
    let siteConfig = {}
    try {
      siteConfig = require(path.join(sitePath, conventions.names.CONFIG_MODULE))
    } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') {
        throw e
      }
    }

    const src = path.join(sitePath, conventions.names.DIR_SRC)
    const paths = {
      src,
      root: sitePath,
      var: path.join(sitePath, conventions.names.DIR_VAR),
      dest: path.join(sitePath, conventions.names.DIR_DEST),
      api: path.join(src, conventions.names.DIR_API),
      public: path.join(src, conventions.names.DIR_PUBLIC),
      modules: path.join(sitePath, 'node_modules')
    }

    const server = siteConfig.server || {}
    const host = server.host || '0.0.0.0'
    const port = server.port ?? 3000
    const workers = parseWorkers(server.workers)

    return {
      ...siteConfig,

      // NB! dynamically loaded site config cannot override
      // system configuation options defined below
      paths,
      url: siteConfig.url || `http://${host}:${port}`,
      basePath: siteConfig.basePath || '/',
      plugins: siteConfig.plugins || [],
      scripts: siteConfig.scripts || {},
      static: {
        cleanUrls: false,
        symlinks: false,
        etag: true,
        ...siteConfig.static,
        public: paths.public,
        directoryListing: siteConfig.directoryListing || false
      },
      watcher: {
        persistent: false,
        followSymlinks: false
      },
      server: {
        // https://nodejs.org/api/net.html#net_server_listen_options_callback
        port,
        host
      },
      workers
    }
  }

  async start () {
    this.watcher = new Watcher({
      ...this.config.watcher,
      cwd: this.config.paths.src
    })

    await this.loadResources()

    if (!this.config.watcher.persistent) {
      this.watcher.close()
    }

    await this.updateRoutes(false)
    this.ready = true
    this.emit(EVENT_READY)

    return this
  }

  triggerUpdate () {
    // noop
  }

  async build (options) {
    return buildSite(this, options)
  }

  getApiHandler () {
    return getApiHandler(this)
  }

  // used when the site has no own 404 page
  notFoundPage (url) {
    return errorPage('The requested path could not be found.', 404)
  }

  getMiddleware () {
    const middleware = this.plugins.getMiddleware()

    return function (handler) {
      if (!middleware.length) {
        return handler
      }

      let thisHandler = handler
      middleware.forEach((middleware) => {
        thisHandler = middleware(thisHandler)
      })

      return thisHandler
    }
  }

  initPlugins () {
    return new Plugins(this)
  }

  async updateRoutes (onlyIfReady = true) {
    if (onlyIfReady && !this.ready) return

    // wait until all page templates are loaded
    const pageTemplates = await Promise.all(
      Object.entries(this.pageTemplatePromises)
        .map(async ([name, pageTemplate]) => [name, await pageTemplate])
    )

    // a multilingual site has a page per language
    const pages = this.i18n
      ? this.i18n.resolvePages(pageTemplates)
      : pageTemplates.map(([name, pageTemplate]) => ({ name, pageTemplate }))

    // assemble routes for all pages
    this.router.setPages(await Promise.all(pages.map(async (page) => {
      const { locale, pageTemplate } = page
      const systemData = this.i18n ? { $: { locale } } : {}
      return {
        ...page,
        prefix: this.i18n ? this.i18n.prefix(locale) : undefined,
        route: await pageTemplate.resolveRoute(this.dataContext.data(systemData, locale))
      }
    })))

    this.pageCache.clear()
    await this.plugins.callOnAfterUpdateRoutes()
  }

  addPageTemplate (name, pageTemplate) {
    this.pageTemplatePromises[name] = pageTemplate instanceof Promise
      ? pageTemplate
      : Promise.resolve(pageTemplate)
  }

  removePageTemplate (name) {
    delete this.pageTemplatePromises[name]
  }

  async loadFsResources () {
    this.watcher.watch('.')
    this.bindWatcher()
    return new Promise((resolve) => this.watcher.on('ready', resolve))
  }

  bindWatcher () {
    return this.watcher.on('add', (filePath) => this.plugins.callOnAddFile(filePath))
  }

  async loadResources () {
    await this.plugins.callOnBeforeLoadRes()
    await this.loadFsResources()
    await this.plugins.callOnAfterLoadRes()
  }

  // home page of a language
  localePath (locale) {
    return (this.config.basePath + this.i18n.prefix(locale)).replace(/\/\/+/g, '/')
  }

  // what templates of a multilingual site know about the language of a page
  i18nData ({ locale = this.i18n.defaultLocale, alternates = [] }) {
    const siteUrl = this.config.url.replace(/\/+$/, '')
    return {
      locale,
      localePath: this.localePath(locale),
      alternates: alternates.map((page) => ({
        ...page,
        url: siteUrl + page.path,
        current: page.locale === locale
      }))
    }
  }

  // the same page in the language of the requested url
  localizeUrl (pageUrl, requestUrl) {
    if (!this.i18n) return pageUrl

    const locale = this.i18n.localeByUrl(requestUrl, this.config.basePath)
    const { alternates = [] } = this.router.matchUrl(pageUrl) || {}
    const page = alternates.find((page) => page.locale === locale)
    return page ? page.path : pageUrl
  }

  assemblePageData (url, { requestParams: params, ...match }, frontmatter) {
    const systemData = {
      $: {
        ...(this.i18n && this.i18nData(match)),
        request: {
          url,
          params
        },
        config: {
          url: this.config.url,
          basePath: this.config.basePath
        }
      }
    }

    return this.dataContext.data(
      frontmatter && typeof frontmatter.data === 'object'
        ? Object.assign({}, frontmatter.data, systemData)
        : Object.assign({}, systemData),
      match.locale
    )
  }

  async pageByUrl (url) {
    // wait unit jamsite is ready
    if (!this.ready) {
      await (new Promise((resolve) => this.on(EVENT_READY, resolve)))
    }

    const match = this.router.matchUrl(url)
    if (match === null) return null

    // development mode keeps watching files and must always render the latest ones
    const { cache } = match.pageTemplate
    if (!cache || this.config.watcher.persistent) {
      return this.renderPage(url, match)
    }

    // templates can use the query string, so the whole url is the key
    let page = this.pageCache.get(url)
    if (!page) {
      page = await this.renderPage(url, match)
      // a character takes up to 2 bytes
      this.pageCache.set(url, page, page.content.length * 2, cache * 1000)
    }
    return page
  }

  async renderPage (url, match) {
    const { pageTemplate, thisContext } = match

    let frontmatter = pageTemplate.resolveFrontmatter(
      this.assemblePageData(url, match),
      thisContext
    )
    if (isPromise(frontmatter)) {
      frontmatter = await frontmatter
    }

    const headers = assemblePageHeaders(pageTemplate.pageName, frontmatter.response)
    const content = pageTemplate.noTemplate
      ? pageTemplate.template
      : pageTemplate.renderTemplate(
        this.handlebars,
        this.assemblePageData(url, match, frontmatter)
      )

    return {
      content,
      setHeaders (response) {
        if (frontmatter.response && frontmatter.response['status-code']) {
          response.statusCode = frontmatter.response['status-code']
        }
        for (const name in headers) {
          response.setHeader(name, headers[name])
        }
      }
    }
  }
}

Jamsite.EVENT_READY = EVENT_READY

module.exports = Jamsite
