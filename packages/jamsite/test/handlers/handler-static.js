const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')
const { once } = require('events')
const test = require('ava').default

// serve-handler keeps its own reference to fs.createReadStream, so start
// recording opened files before it is loaded
const opened = []
const { createReadStream } = fs
fs.createReadStream = (...args) => {
  const stream = createReadStream(...args)
  opened.push(stream)
  return stream
}

const getStaticHandler = require('../../lib/handlers/handler-static')

let dir
let server
let url

test.before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-static-'))
  fs.writeFileSync(path.join(dir, 'small.txt'), 'small')
  fs.writeFileSync(path.join(dir, 'large.bin'), Buffer.alloc(32 * 1024 * 1024))

  const handler = getStaticHandler({ config: { static: { public: dir, etag: true } } })
  server = http.createServer(handler).listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = `http://127.0.0.1:${server.address().port}`
})

test.after.always(() => {
  fs.createReadStream = createReadStream
  if (server) server.close()
  fs.rmSync(dir, { recursive: true, force: true })
})

async function request (pathname, headers) {
  const req = http.get(url + pathname, { agent: false, headers })
  const [res] = await once(req, 'response')
  return res
}

async function allClosed () {
  for (let i = 0; i < 100; i++) {
    if (opened.every((stream) => stream.closed)) return true
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  return false
}

test.serial('closes the file after a 304 response', async (t) => {
  const first = await request('/small.txt')
  first.resume()
  await once(first, 'end')

  const second = await request('/small.txt', { 'if-none-match': first.headers.etag })
  second.resume()
  t.is(second.statusCode, 304)
  t.true(opened.length >= 2)
  t.true(await allClosed())
})

test.serial('closes the file when the client disconnects early', async (t) => {
  opened.length = 0
  const res = await request('/large.bin')
  t.is(res.statusCode, 200)
  res.destroy()
  t.true(opened.length >= 1)
  t.true(await allClosed())
})
