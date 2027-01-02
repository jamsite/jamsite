const http = require('http')
const path = require('path')
const { once } = require('events')
const test = require('ava').default
const { Jamsite, getRequestHandler } = require('@jamsite/jamsite')
const plugin = require('..')

const FIXTURE = path.join(__dirname, 'fixtures', 'site')

async function request (t, handler) {
  const server = http.createServer(handler).listen(0, '127.0.0.1')
  t.teardown(() => server.close())
  await once(server, 'listening')
  return fetch(`http://127.0.0.1:${server.address().port}/`)
}

test.serial('adds security headers to pages', async (t) => {
  const jamsite = new Jamsite(FIXTURE)
  await jamsite.start()
  const res = await request(t, getRequestHandler(jamsite))

  t.is(res.status, 200)
  t.is(await res.text(), 'Hello World!\n')
  t.is(res.headers.get('x-content-type-options'), 'nosniff')
  t.is(res.headers.get('x-frame-options'), 'SAMEORIGIN')
  t.true(res.headers.has('strict-transport-security'))
  t.false(res.headers.has('content-security-policy'))
  t.false(res.headers.has('cross-origin-opener-policy'))
  t.false(res.headers.has('cross-origin-resource-policy'))
})

test.serial('passes options to helmet', async (t) => {
  t.teardown(() => plugin.setOptions({}))
  plugin.setOptions({ contentSecurityPolicy: true, xFrameOptions: false })
  const handler = plugin.loadMiddleware()((req, res) => res.end('ok'))
  const res = await request(t, handler)

  t.is(await res.text(), 'ok')
  t.true(res.headers.has('content-security-policy'))
  t.false(res.headers.has('x-frame-options'))
  t.is(res.headers.get('x-content-type-options'), 'nosniff')
})
