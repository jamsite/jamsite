const extractFrontmatter = require('./extract-frontmatter')
const compileFrontmatter = require('./compile-frontmatter')

const ROUTE_REPEAT_KEY = 'collection'

function parseCache (pageName, cache = 0) {
  if (typeof cache !== 'number' || !(cache >= 0)) {
    throw new Error(`Page "${pageName}": "cache" must be a number of seconds`)
  }
  return cache
}

function parseTemplateData (pageName, templateData) {
  const { frontmatter, template } = extractFrontmatter(templateData)
  const route = frontmatter.route || {}
  if (!('path' in route)) {
    route.path = pageName
  }

  delete frontmatter.route

  const cache = parseCache(pageName, frontmatter.cache)
  delete frontmatter.cache

  return {
    route,
    cache,
    frontmatter,
    template
  }
}

module.exports = class PageTemplate {
  // pageName
  // parsedRoute
  // parsedFrontmatter
  // template
  // compiledFrontmatterFn
  // compiledTemplateFn
  // embeddedData

  constructor (pageName, templateData, noTemplate = false, data = null) {
    this.pageName = pageName
    this.embeddedData = data

    const {
      route,
      cache,
      frontmatter,
      template
    } = parseTemplateData(pageName, templateData)

    this.parsedRoute = route
    this.cache = cache
    this.parsedFrontmatter = frontmatter
    this.template = template
    this.noTemplate = noTemplate
  }

  // an array of routes for a collection page
  async resolveRoute (data) {
    return compileFrontmatter(this.parsedRoute, ROUTE_REPEAT_KEY)(data)
  }

  async assembleFrontmatter (data, thisContext) {
    return this.resolveFrontmatter(data, thisContext)
  }

  // returns a promise only when frontmatter uses async data
  resolveFrontmatter (data, thisContext) {
    if (!this.compiledFrontmatterFn) {
      this.compiledFrontmatterFn = compileFrontmatter(this.parsedFrontmatter)
    }
    return this.compiledFrontmatterFn(data, thisContext)
  }

  renderTemplate (handlebars, data) {
    if (this.noTemplate) {
      return this.template
    }

    if (!this.compiledTemplateFn) {
      this.compiledTemplateFn = handlebars.compile(this.template, {
        preventIndent: true
      })
    }

    const mergedData = this.embeddedData
      ? Object.assign({}, this.embeddedData, data)
      : data

    return this.compiledTemplateFn(mergedData, {
      allowProtoPropertiesByDefault: true
    })
  }
}
