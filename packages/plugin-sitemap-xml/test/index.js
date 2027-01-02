const path = require('path')
const test = require('ava').default
const { Jamsite } = require('@jamsite/jamsite')

const FIXTURE = path.join(__dirname, 'fixtures', 'site')

async function sitemapUrls (jamsite) {
  const { content } = await jamsite.pageByUrl('/sitemap.xml')
  return [...content.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url).sort()
}

test('lists static urls of the site', async (t) => {
  const expected = [
    'https://example.com/',
    'https://example.com/about.html',
    'https://example.com/index.html'
  ]
  const jamsite = new Jamsite(FIXTURE)
  await jamsite.start()
  t.deepEqual(await sitemapUrls(jamsite), expected)

  await jamsite.updateRoutes()
  t.deepEqual(await sitemapUrls(jamsite), expected)
})
