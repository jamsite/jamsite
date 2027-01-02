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
