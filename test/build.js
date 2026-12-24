const fs = require('fs')
const os = require('os')
const path = require('path')
const test = require('ava').default
const Jamsite = require('../lib/jamsite')
const { isLiteralPath, urlToFilePath } = require('../lib/build')

const FIXTURE = path.join(__dirname, 'fixtures', 'build-site')

function copyFixture () {
  const sitePath = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-build-'))
  fs.cpSync(FIXTURE, sitePath, { recursive: true })
  return sitePath
}

function read (dest, ...file) {
  return fs.readFileSync(path.join(dest, ...file), 'utf8')
}

test.before(async (t) => {
  const sitePath = copyFixture()
  const jamsite = new Jamsite(sitePath)
  const logged = []
  t.context.sitePath = sitePath
  t.context.logged = logged
  t.context.result = await jamsite.build({ log: (line) => logged.push(line) })
  t.context.dest = t.context.result.dest
})

test.after.always((t) => {
  fs.rmSync(t.context.sitePath, { recursive: true, force: true })
})

test('writes pages into dest folder', (t) => {
  const { dest, result } = t.context
  t.is(dest, path.join(t.context.sitePath, 'dest'))
  t.deepEqual(result.pages.sort(), [
    '/404.html',
    '/errors/404.html',
    '/feed/index.html',
    '/index.html',
    '/raw.txt',
    '/search.html',
    '/users/ann.html',
    '/users/ann/profile',
    '/users/bob.html',
    '/users/bob/profile'
  ])
})

test('renders templates with data, partials and markdown', (t) => {
  const html = read(t.context.dest, 'index.html')
  t.true(html.includes('<h1>Fixture site</h1>'))
  t.true(html.includes('<em>markdown</em>'))
  t.true(html.startsWith('<html><body>'))
})

test('pages win over public files with the same name', (t) => {
  t.false(read(t.context.dest, 'index.html').includes('stale public copy'))
})

test('copies public files', (t) => {
  const { dest, result } = t.context
  // compare with the fixture itself, git may check it out with CRLF on windows
  t.is(read(dest, 'css', 'site.css'), read(FIXTURE, 'src', 'public', 'css', 'site.css'))
  t.is(result.publicFiles, 2)
})

test('keeps non-template pages as they are', (t) => {
  t.is(read(t.context.dest, 'raw.txt'), read(FIXTURE, 'src', 'pages', 'raw.txt'))
})

test('renders collection pages and literal rewrites', (t) => {
  const { dest } = t.context
  t.true(read(dest, 'users', 'ann.html').includes('<p>Ann</p>'))
  t.true(read(dest, 'users', 'bob', 'profile').includes('<p>Bob</p>'))
})

test('renders 404 page', (t) => {
  t.true(read(t.context.dest, '404.html').includes('Not found'))
})

test('writes response headers meta file', (t) => {
  const meta = JSON.parse(read(t.context.dest, '_headers.json'))
  t.deepEqual(meta['/feed/index.html'], {
    statusCode: 200,
    headers: { 'content-type': 'application/rss+xml' }
  })
  t.is(meta['/404.html'].statusCode, 404)
  t.is(meta['/index.html'].headers['content-type'], 'text/html; charset=utf-8')
})

test('reports skipped routes and failed pages', (t) => {
  const { result, logged } = t.context
  t.deepEqual(result.skipped, [
    { url: '/search/:query', reason: 'dynamic route with parameters' },
    { url: '/api', reason: 'api routes need the jamsite server' }
  ])
  t.is(result.errors.length, 1)
  t.is(result.errors[0].url, '/broken.html')
  t.true(logged.some((line) => line.includes('/broken.html FAILED')))
})

test('cleans dest folder before building', async (t) => {
  const sitePath = copyFixture()
  const stale = path.join(sitePath, 'dest', 'stale.html')
  fs.mkdirSync(path.dirname(stale), { recursive: true })
  fs.writeFileSync(stale, 'stale')

  const jamsite = new Jamsite(sitePath)
  await jamsite.start()
  await jamsite.build()
  t.false(fs.existsSync(stale))
  fs.rmSync(sitePath, { recursive: true, force: true })
})

test('fails when configured 404 page is missing', async (t) => {
  const sitePath = copyFixture()
  fs.writeFileSync(
    path.join(sitePath, 'jamsite-config.js'),
    "module.exports = { errors: { 404: '/missing.html' } }\n"
  )
  fs.rmSync(path.join(sitePath, 'src', 'public'), { recursive: true })
  fs.rmSync(path.join(sitePath, 'src', 'api'), { recursive: true })

  const jamsite = new Jamsite(sitePath)
  await t.throwsAsync(() => jamsite.build(), { message: 'Failed loading 404 error page!' })
  fs.rmSync(sitePath, { recursive: true, force: true })
})

test('isLiteralPath', (t) => {
  t.true(isLiteralPath('/users/ann/profile'))
  t.false(isLiteralPath('/search/:query'))
  t.false(isLiteralPath('/files/(.*)'))
  t.false(isLiteralPath('/broken/('))
})

test('urlToFilePath', (t) => {
  const dest = path.resolve('/site/dest')
  t.is(urlToFilePath('/', '/', dest), path.join(dest, 'index.html'))
  t.is(urlToFilePath('/a/', '/', dest), path.join(dest, 'a', 'index.html'))
  t.is(urlToFilePath('/prefix/a.html', '/prefix/', dest), path.join(dest, 'a.html'))
  t.is(urlToFilePath('/prefix/a.html', '/prefix', dest), path.join(dest, 'a.html'))
  t.is(urlToFilePath('/other/a%20b.html', '/prefix/', dest), path.join(dest, 'other', 'a b.html'))
  t.throws(() => urlToFilePath('/%2E%2E/x.html', '/', dest), { message: /outside of destination/ })
})
