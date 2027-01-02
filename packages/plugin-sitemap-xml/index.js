const fs = require('fs')
const path = require('path')
const { PageTemplate } = require('@jamsite/jamsite')

const SITEMAP_XML = 'sitemap.xml'

// these files are not pages
const EXCLUDED_FILES = ['robots.txt', SITEMAP_XML]

const template = fs.readFileSync(
  path.join(__dirname, 'sitemap.xml.hbs'),
  { encoding: 'utf8' }
)

module.exports = {
  options: {
    // todo: true
  },

  setOptions (options) {
    this.options = Object.assign({}, this.options, options)
  },

  async onAfterUpdateRoutes (jamsite) {
    return addSitemapXmlPage(jamsite, this.options)
  }
}

async function addSitemapXmlPage (jamsite, options) {
  const siteUrl = jamsite.config.url.replace(/\/+$/, '')
  const homePath = `${jamsite.config.basePath}/`.replace(/\/\/+/g, '/')
  const excludedPaths = EXCLUDED_FILES.map((file) => homePath + file)
  const homePaths = jamsite.i18n
    ? jamsite.i18n.locales.map((locale) => jamsite.localePath(locale))
    : [homePath]

  const pages = jamsite.router.getPages()
    .filter(({ path }) => !excludedPaths.includes(path))

  // the site root is always listed, also when it is not a page
  if (!pages.some(({ path }) => path === homePath)) {
    pages.push({ path: homePath })
  }

  const isHome = ({ path }) => homePaths.includes(path)
  const urls = pages
    .sort((a, b) => isHome(b) - isHome(a))
    .map((page) => ({
      loc: siteUrl + page.path,
      priority: isHome(page) ? '1.0' : '0.9',
      alternates: toAlternates(page, siteUrl)
    }))

  const data = Object.assign({}, options, { urls, multilingual: !!jamsite.i18n })

  // fixme: regular jamsite.addPageTemplate does not work here try to use it again
  jamsite.router.addRoute(
    { path: SITEMAP_XML },
    new PageTemplate(SITEMAP_XML, template, false, data)
  )
}

// every language version lists all of them, including itself
function toAlternates ({ alternates = [] }, siteUrl) {
  return alternates.length > 1
    ? alternates.map(({ locale, path }) => ({ locale, href: siteUrl + path }))
    : []
}
