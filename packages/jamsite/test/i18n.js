const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')
const test = require('ava').default
const { Jamsite, getRequestHandler, micro } = require('../lib')
const I18n = require('../lib/i18n')

const CONFIG = {
  url: 'https://example.com',
  i18n: { locales: ['en', 'et'] }
}

function createSite (t, files, config = CONFIG) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-i18n-'))
  t.teardown(() => fs.rmSync(dir, { recursive: true, force: true }))

  fs.writeFileSync(path.join(dir, 'jamsite-config.js'), `module.exports = ${JSON.stringify(config)}`)
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(dir, 'src', name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, content)
  }
  return new Jamsite(dir)
}

async function start (t, files, config) {
  const jamsite = createSite(t, files, config)
  await jamsite.start()
  const get = async (url) => {
    const page = await jamsite.pageByUrl(url)
    return page && page.content
  }
  return { jamsite, get }
}

test('renders a page in every language with its own data', async (t) => {
  const { jamsite, get } = await start(t, {
    'pages/index.html.hbs': '{{$.locale}} {{$.localePath}} {{home.title}} {{company.name}}',
    'data-static/home.en.toml': 'title = "Hello"',
    'data-static/home.et.toml': 'title = "Tere"',
    'data-static/company.toml': 'name = "Pala"'
  })
  t.is(await get('/'), 'en / Hello Pala')
  t.is(await get('/et/'), 'et /et/ Tere Pala')
  t.is(jamsite.dataContext.data().home.title, 'Hello')
  t.is(jamsite.dataContext.static.home.title, 'Hello')
})

test('a page file of a language replaces the shared one and can have its own path', async (t) => {
  const { jamsite, get } = await start(t, {
    'pages/privacy.html.hbs': 'Privacy {{#each $.alternates}}{{locale}}={{url}}{{#if current}}*{{/if}} {{/each}}',
    'pages/privacy.et.html.hbs': '---\n[route]\npath = "privaatsus.html"\n---\nPrivaatsus {{#each $.alternates}}{{path}}{{#if current}}*{{/if}} {{/each}}',
    'pages/only.et.html': 'ainult'
  })
  t.is(await get('/privacy.html'), 'Privacy en=https://example.com/privacy.html* et=https://example.com/et/privaatsus.html ')
  t.is(await get('/et/privaatsus.html'), 'Privaatsus /privacy.html /et/privaatsus.html* ')
  t.is(await get('/et/only.html'), 'ainult')
  t.deepEqual(jamsite.router.getStaticUrls().sort(), [
    '/et/only.html', '/et/privaatsus.html', '/privacy.html'
  ])
})

test('path can come from data of the language', async (t) => {
  const { get } = await start(t, {
    'pages/about.html.hbs': '---\n[route]\npath = "{{about.path}}"\n---\n{{about.title}}',
    'data-static/about.en.json': '{"path": "about.html", "title": "About"}',
    'data-static/about.et.json': '{"path": "meist.html", "title": "Meist"}'
  })
  t.is(await get('/about.html'), 'About')
  t.is(await get('/et/meist.html'), 'Meist')
  t.is(await get('/et/about.html'), null)
})

test('pages other than html are rendered once unless translated', async (t) => {
  const { jamsite } = await start(t, {
    'pages/robots.txt': 'User-agent: *',
    'pages/feed.xml.hbs': '<feed/>',
    'pages/feed.et.xml.hbs': '<feed/>'
  })
  t.deepEqual(jamsite.router.getStaticUrls().sort(), ['/et/feed.xml', '/feed.xml', '/robots.txt'])
})

test('links collection pages with the same path, and keeps rewrites in their language', async (t) => {
  const { get } = await start(t, {
    'pages/user.html.hbs': '---\n[route]\ncollection = "{{users}}"\npath = "{{this.id}}.html"\nrewrite = "{{this.id}}/:tab"\n[data]\nname = "{{this.name}}"\n---\n{{name}} {{$.request.params.tab}}{{#each $.alternates}} {{path}}{{/each}}',
    'data-static/users.en.json': '[{"id": "ann", "name": "Ann"}, {"id": "bob", "name": "Bob"}]',
    'data-static/users.et.json': '[{"id": "ann", "name": "Anu"}, {"id": "mari", "name": "Mari"}]'
  })
  t.is(await get('/et/ann.html'), 'Anu  /ann.html /et/ann.html')
  t.is(await get('/et/ann/posts'), 'Anu posts /ann.html /et/ann.html')
  t.is(await get('/et/mari.html'), 'Mari  /et/mari.html')
  t.is(await get('/bob.html'), 'Bob  /bob.html')
})

test('a catch-all rewrite serves every language its own page', async (t) => {
  const files = {
    'pages/a.html.hbs': '---\n[route]\nrewrite = "/:slug+"\n---\n{{$.locale}} {{$.request.params.slug}}',
    'pages/b.html.hbs': '---\n[route]\nrewrite = "/blog/:id"\n---\nblog {{$.locale}} {{$.request.params.id}}',
    'pages/c.en.html.hbs': '---\n[route]\nrewrite = "/:lang/old/:id/:rest"\n---\nold {{$.locale}}'
  }
  for (const [config, base] of [[CONFIG, ''], [{ ...CONFIG, basePath: '/docs' }, '/docs']]) {
    const { get } = await start(t, files, config)
    t.is(await get(base + '/hello'), 'en hello')
    t.is(await get(base + '/et/hello'), 'et hello')
    t.is(await get(base + '/etc/hello'), 'en etc,hello')
    // the first declared page still wins within a language
    t.is(await get(base + '/blog/1'), 'en blog,1')
    t.is(await get(base + '/et/blog/1'), 'et blog,1')
  }
  // urls no page of the language matches are still open to the default one
  const { get } = await start(t, { 'pages/c.en.html.hbs': files['pages/c.en.html.hbs'] })
  t.is(await get('/et/old/1/2'), 'old en')
})

test('falls back to the default language and reports missing texts', async (t) => {
  const { jamsite, get } = await start(t, {
    'pages/index.html.hbs': '{{home.title}}|{{home.nav.a}}|{{home.nav.b}}|{{#each home.list}}{{this}},{{/each}}|{{extra.x}}|{{site.y}}',
    'data-static/home.en.json': '{"title": "Hello", "nav": {"a": "A", "b": "B"}, "list": ["1", "2"]}',
    'data-static/home.et.json': '{"title": "", "nav": {"a": "Ä"}, "list": ["üks"]}',
    'data-static/extra.en.json': '{"x": "X"}',
    'data-static/site.json': '{"y": "Y", "z": "Z"}',
    'data-static/site.et.json': '{"y": "Ü"}'
  })
  t.is(await get('/et/'), '|Ä|B|üks,2,|X|Ü')
  const byKey = (a, b) => a.key < b.key ? -1 : 1
  t.deepEqual(jamsite.dataContext.missingTranslations().sort(byKey), [
    { locale: 'et', key: 'extra' },
    { locale: 'et', key: 'home.list.1' },
    { locale: 'et', key: 'home.nav.b' },
    { locale: 'et', key: 'site.z' }
  ])
})

test('a shared file next to all languages needs no translation', async (t) => {
  const { jamsite, get } = await start(t, {
    'pages/index.html.hbs': '{{home.title}} {{home.phone}}',
    'data-static/home.json': '{"phone": "123"}',
    'data-static/home.en.json': '{"title": "Hello"}',
    'data-static/home.et.json': '{"title": "Tere"}'
  })
  t.is(await get('/et/'), 'Tere 123')
  t.deepEqual(jamsite.dataContext.missingTranslations(), [])
})

test('reports texts taken from the default language even if a shared file has them', async (t) => {
  const { jamsite, get } = await start(t, {
    'pages/index.html.hbs': '{{home.title}}|{{home.phone}}|{{home.other}}|{{about.title}}',
    'data-static/home.json': '{"title": "Shared", "phone": "123"}',
    'data-static/home.en.json': '{"title": "English override"}',
    'data-static/home.et.json': '{"other": "Tere"}',
    'data-static/about.json': '{"title": "Shared"}',
    'data-static/about.en.json': '{"title": "About"}'
  })
  t.is(await get('/et/'), 'English override|123|Tere|About')
  const keys = jamsite.dataContext.missingTranslations().map(({ locale, key }) => `${locale} ${key}`)
  t.deepEqual(keys.sort(), ['et about', 'et home.title'])
})

test('shared dynamic data extends static data of each language', async (t) => {
  const { jamsite, get } = await start(t, {
    'pages/index.html.hbs': '{{home.title}} {{note.text}}',
    'data-static/home.en.json': '{"title": "Hello"}',
    'data-static/home.et.json': '{"title": "Tere"}',
    'data-dynamic/home.js': 'module.exports = { get title () { return super.title + "!" } }',
    'data-dynamic/note.js': 'module.exports = { text: "note" }',
    'data-dynamic/note.et.js': 'module.exports = { text: "märkus" }'
  })
  t.is(await get('/'), 'Hello! note')
  t.is(await get('/et/'), 'Tere! märkus')

  jamsite.dataContext.removeDynamic('note.et')
  jamsite.dataContext.removeDynamic('home')
  jamsite.dataContext.removeStatic('home.et')
  t.is(await get('/et/'), 'Hello note')
})

test('cleanUrls opens pages without .html and links to them', async (t) => {
  const files = {
    'pages/index.html.hbs': '{{#each $.alternates}}{{path}} {{/each}}',
    'pages/about.html.hbs': '{{#each $.alternates}}{{path}} {{/each}}'
  }
  const clean = await start(t, files, { ...CONFIG, static: { cleanUrls: true } })
  t.is(await clean.get('/et/about?x=1'), '/about /et/about ')
  t.is(await clean.get('/et/about.html'), '/about /et/about ')
  t.is(await clean.get('/et/'), '/ /et/ ')
  t.is(await (await start(t, files)).get('/about'), null)
})

test('works under a base path', async (t) => {
  const { jamsite, get } = await start(t, {
    'pages/index.html.hbs': '{{$.localePath}}{{#each $.alternates}} {{url}}{{/each}}'
  }, { ...CONFIG, url: 'https://example.com/', basePath: '/docs' })
  t.is(await get('/docs/et/'), '/docs/et/ https://example.com/docs/ https://example.com/docs/et/')
  t.is(jamsite.i18n.localeByUrl('/docs/et/x', '/docs'), 'et')
  t.is(jamsite.i18n.localeByUrl('/et/x', '/docs'), 'en')
})

test('build writes every language, its 404 page and missing texts', async (t) => {
  const jamsite = createSite(t, {
    'pages/index.html.hbs': '{{home.title}}',
    'pages/404.html.hbs': 'Not found',
    'pages/404.et.html.hbs': '---\n[route]\npath = "errors/puudub.html"\n---\nEi leitud',
    'data-static/home.en.json': '{"title": "Hello", "text": "Text"}',
    'data-static/home.et.json': '{"title": "Tere"}'
  }, { ...CONFIG, basePath: '/docs', errors: { 404: '/docs/404.html' } })
  const { dest, pages, errors, missingTranslations } = await jamsite.build()
  const read = (...file) => fs.readFileSync(path.join(dest, ...file), 'utf8')

  t.deepEqual(errors, [])
  t.deepEqual(pages.sort(), [
    '/404.html', '/et/404.html', '/et/errors/puudub.html', '/et/index.html', '/index.html'
  ])
  t.is(read('et', 'index.html'), 'Tere')
  t.is(read('404.html'), 'Not found')
  t.is(read('et', '404.html'), 'Ei leitud')
  t.is(JSON.parse(read('_headers.json'))['/et/404.html'].statusCode, 404)
  t.deepEqual(missingTranslations, [{ locale: 'et', key: 'home.text' }])
})

test('serves the 404 page in the language of the url', async (t) => {
  const { jamsite } = await start(t, {
    'pages/404.html.hbs': 'Not found',
    'pages/404.et.html.hbs': 'Ei leitud'
  }, { ...CONFIG, errors: { 404: '/404.html' } })
  const server = http.createServer(micro.serve(getRequestHandler(jamsite)))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.teardown(() => server.close())

  const get = (url) => new Promise((resolve, reject) => {
    http.get({ port: server.address().port, host: '127.0.0.1', path: url, agent: false }, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => resolve([res.statusCode, body]))
    }).on('error', reject)
  })
  t.deepEqual(await get('/et/nope'), [404, 'Ei leitud'])
  t.deepEqual(await get('/nope'), [404, 'Not found'])
})

test('file names', (t) => {
  const i18n = new I18n({ locales: ['en', 'et', 'pt-BR'], defaultLocale: 'et' })
  t.deepEqual(i18n.parseName('blog/about.en.html'), { name: 'blog/about.html', locale: 'en' })
  t.deepEqual(i18n.parseName('home.pt-BR'), { name: 'home', locale: 'pt-BR' })
  for (const name of ['home', 'en', 'en.html', 'blog/en.html', 'home.de.html', 'jquery.min.js']) {
    t.deepEqual(i18n.parseName(name), { name, locale: I18n.SHARED })
  }
  t.is(i18n.prefix('et'), '/')
  t.is(i18n.prefix('en'), '/en/')
})

test('invalid config', (t) => {
  for (const locales of [undefined, [], 'en', ['e/n']]) {
    t.throws(() => new I18n({ locales }), { message: /must be a list of language codes/ })
  }
  t.throws(() => new I18n({ locales: ['en'], defaultLocale: 'et' }), { message: /must be one of: en/ })
})

test('forgets deleted files', async (t) => {
  const { jamsite, get } = await start(t, {
    'pages/index.html.hbs': '{{home.title}} {{note.text}}',
    'data-static/home.en.json': '{"title": "Hello"}',
    'data-static/home.et.json': '{"title": "Tere"}',
    'data-dynamic/note.js': 'module.exports = { text: "note" }',
    'helpers/shout.js': 'module.exports = (text) => text + "!"'
  })
  t.is(await get('/et/'), 'Tere note')

  for (const file of ['data-static/home.et.json', 'data-dynamic/note.js', 'helpers/shout.js']) {
    fs.rmSync(path.join(jamsite.config.paths.src, file))
    await Promise.all(jamsite.plugins.callOnRemoveFile(path.normalize(file)))
  }
  t.is(await get('/et/'), 'Hello ')
  t.false('shout' in jamsite.handlebars.helpers)
})
