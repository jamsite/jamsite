const path = require('path')
const test = require('ava').default
const { Jamsite } = require('@jamsite/jamsite')
const plugin = require('..')

const FIXTURE = path.join(__dirname, 'fixtures', 'site')

async function robotsTxt (options = {}) {
  const jamsite = new Jamsite(FIXTURE)
  plugin.setOptions(options)
  await jamsite.start()
  return (await jamsite.pageByUrl('/robots.txt')).content
}

test.serial('disallows everything by default', async (t) => {
  t.is(await robotsTxt(), 'User-agent: *\nDisallow: /\n')
})

test.serial('follows options', async (t) => {
  t.is(
    await robotsTxt({ disallow: false, sitemap: true }),
    'User-agent: *\nSitemap: /sitemap.xml\n'
  )
})

test.serial('refuses to replace an existing page', async (t) => {
  await t.throwsAsync(
    plugin.onAfterLoadRes({ pageTemplatePromises: { 'robots.txt': {} } }),
    { message: /already registered/ }
  )
})
