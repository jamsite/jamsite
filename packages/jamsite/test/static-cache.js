const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')
const { once } = require('events')
const test = require('ava').default
const getStaticHandler = require('../lib/handlers/handler-static')

async function start (t, config = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-cache-'))
  const file = path.join(dir, 'file.txt')
  fs.writeFileSync(file, 'first')

  const handler = getStaticHandler({
    config: { ...config, static: { public: dir, etag: true, ...config.static } }
  })
  const server = http.createServer(handler).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.teardown(() => {
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  const url = `http://127.0.0.1:${server.address().port}`
  const get = async (pathname, headers, method = 'GET') => {
    const req = http.request(url + pathname, { agent: false, headers, method }).end()
    const [res] = await once(req, 'response')
    let body = ''
    res.on('data', (chunk) => { body += chunk })
    await once(res, 'end')
    return { status: res.statusCode, headers: res.headers, body }
  }
  return { file, get }
}

test('serves the same response from memory', async (t) => {
  const { file, get } = await start(t)
  const first = await get('/file.txt')
  fs.writeFileSync(file, 'second')
  const cached = await get('/file.txt?v=1')

  t.is(cached.body, 'first')
  t.is(cached.status, first.status)
  delete first.headers.date
  delete cached.headers.date
  t.deepEqual(cached.headers, first.headers)
})

test('shows a changed file after a second', async (t) => {
  const { file, get } = await start(t)
  await get('/file.txt')
  fs.writeFileSync(file, 'second')
  await new Promise((resolve) => setTimeout(resolve, 1100))
  t.is((await get('/file.txt')).body, 'second')
})

test('answers 304, range and HEAD requests for a cached file', async (t) => {
  const { get } = await start(t)
  const { headers } = await get('/file.txt')

  const notModified = await get('/file.txt', { 'if-none-match': headers.etag })
  t.is(notModified.status, 304)
  t.is(notModified.body, '')

  const range = await get('/file.txt', { range: 'bytes=1-2' })
  t.is(range.status, 206)
  t.is(range.body, 'ir')

  const head = await get('/file.txt', {}, 'HEAD')
  t.is(head.status, 200)
  t.is(head.body, '')
})

test('does not cache files larger than 1 MB', async (t) => {
  const { file, get } = await start(t)
  fs.writeFileSync(file, 'a'.repeat(1024 * 1024 + 1))
  await get('/file.txt')
  fs.writeFileSync(file, 'second')
  t.is((await get('/file.txt')).body, 'second')
})

for (const [title, config] of [
  ['static.cache is false', { static: { cache: false } }],
  ['files are watched', { watcher: { persistent: true } }]
]) {
  test(`does not cache when ${title}`, async (t) => {
    const { file, get } = await start(t, config)
    await get('/file.txt')
    fs.writeFileSync(file, 'second')
    t.is((await get('/file.txt')).body, 'second')
  })
}
