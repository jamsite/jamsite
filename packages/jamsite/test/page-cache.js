const fs = require('fs')
const os = require('os')
const path = require('path')
const test = require('ava').default
const { Jamsite, PageTemplate } = require('../lib')

async function start (t, frontmatter, watch = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-page-cache-'))
  t.teardown(() => fs.rmSync(dir, { recursive: true, force: true }))

  const pages = path.join(dir, 'src', 'pages')
  fs.mkdirSync(pages, { recursive: true })
  fs.writeFileSync(
    path.join(pages, 'index.html.hbs'),
    `---\n${frontmatter}\n---\n{{counter}} {{$.request.url}}`
  )

  const jamsite = new Jamsite(dir)
  let counter = 0
  jamsite.handlebars.registerHelper('counter', () => ++counter)
  await jamsite.start()
  jamsite.config.watcher.persistent = watch
  return async (url) => (await jamsite.pageByUrl(url)).content
}

test('renders every time by default', async (t) => {
  const get = await start(t, '')
  t.is(await get('/'), '1 /')
  t.is(await get('/'), '2 /')
})

test('keeps a page for the given number of seconds', async (t) => {
  const get = await start(t, 'cache = 0.5')
  t.is(await get('/'), '1 /')
  t.is(await get('/'), '1 /')
  await new Promise((resolve) => setTimeout(resolve, 600))
  t.is(await get('/'), '2 /')
})

test('caches every url separately', async (t) => {
  const get = await start(t, 'cache = 60')
  t.is(await get('/?q=a'), '1 /?q&#x3D;a')
  t.is(await get('/?q=b'), '2 /?q&#x3D;b')
  t.is(await get('/?q=a'), '1 /?q&#x3D;a')
})

test('does not cache when files are watched', async (t) => {
  const get = await start(t, 'cache = 60', true)
  t.is(await get('/'), '1 /')
  t.is(await get('/'), '2 /')
})

test('fails on an invalid value', (t) => {
  t.throws(() => new PageTemplate('index.html', '---\ncache = "yes"\n---\n'), {
    message: 'Page "index.html": "cache" must be a number of seconds'
  })
})
