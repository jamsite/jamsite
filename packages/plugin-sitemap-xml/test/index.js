const path = require('path')
const test = require('ava').default
const { Jamsite, PageTemplate } = require('@jamsite/jamsite')

const FIXTURE = path.join(__dirname, 'fixtures', 'site')

async function sitemapUrls (jamsite, url = '/sitemap.xml') {
  const { content } = await jamsite.pageByUrl(url)
  return [...content.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url).sort()
}

test('lists static urls of the site', async (t) => {
  const expected = [
    'https://example.com/',
    'https://example.com/about.html'
  ]
  const jamsite = new Jamsite(FIXTURE)
  await jamsite.start()
  t.deepEqual(await sitemapUrls(jamsite), expected)

  await jamsite.updateRoutes()
  t.deepEqual(await sitemapUrls(jamsite), expected)
})

test('does not list robots.txt', async (t) => {
  const jamsite = new Jamsite(FIXTURE)
  jamsite.addPageTemplate('robots.txt', new PageTemplate('robots.txt', 'User-agent: *', false))
  await jamsite.start()

  t.truthy(await jamsite.pageByUrl('/robots.txt'))
  t.deepEqual(await sitemapUrls(jamsite), [
    'https://example.com/',
    'https://example.com/about.html'
  ])
})

test('lists only pages under the base path', async (t) => {
  const jamsite = new Jamsite(FIXTURE)
  jamsite.config.basePath = '/docs/'
  jamsite.router.basePath = '/docs/'
  jamsite.addPageTemplate('robots.txt', new PageTemplate('robots.txt', 'User-agent: *', false))
  await jamsite.start()

  t.deepEqual(await sitemapUrls(jamsite, '/docs/sitemap.xml'), [
    'https://example.com/docs/',
    'https://example.com/docs/about.html'
  ])
})

test('uses clean urls', async (t) => {
  const jamsite = new Jamsite(FIXTURE)
  jamsite.router.cleanUrls = true
  jamsite.addPageTemplate('blog/index.html', new PageTemplate('blog/index.html', 'Blog', false))
  await jamsite.start()

  t.deepEqual(await sitemapUrls(jamsite), [
    'https://example.com/',
    'https://example.com/about',
    'https://example.com/blog/'
  ])
})

test('lists language versions of every page', async (t) => {
  class Multilingual extends Jamsite {
    initConfig (sitePath) {
      return { ...super.initConfig(sitePath), i18n: { locales: ['en', 'et'] } }
    }
  }
  const jamsite = new Multilingual(FIXTURE)
  jamsite.addPageTemplate('only.et.html', new PageTemplate('only.html', 'Ainult', false))
  await jamsite.start()

  t.deepEqual(await sitemapUrls(jamsite), [
    'https://example.com/',
    'https://example.com/about.html',
    'https://example.com/et/',
    'https://example.com/et/about.html',
    'https://example.com/et/only.html'
  ])

  const { content } = await jamsite.pageByUrl('/sitemap.xml')
  t.true(content.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'))
  const entry = (url) => content.split('<url>').find((part) => part.includes(`<loc>${url}</loc>`))
  const links = (url) => [...entry(url).matchAll(/hreflang="(.*?)" href="(.*?)"/g)].map(([, ...link]) => link)
  const about = [
    ['en', 'https://example.com/about.html'],
    ['et', 'https://example.com/et/about.html']
  ]
  t.deepEqual(links('https://example.com/about.html'), about)
  t.deepEqual(links('https://example.com/et/about.html'), about)
  t.deepEqual(links('https://example.com/et/only.html'), [])
  t.true(entry('https://example.com/et/').includes('<priority>1.0</priority>'))
})
