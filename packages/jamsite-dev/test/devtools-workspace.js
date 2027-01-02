const fs = require('fs')
const os = require('os')
const path = require('path')
const test = require('ava').default
const devtoolsWorkspace = require('../lib/devtools-workspace')

const URL_PATH = '/.well-known/appspecific/com.chrome.devtools.json'
const SITE = path.join(__dirname, 'fixtures', 'site')

// returns the response body, or null when the request is passed on
function request (root, { url = URL_PATH, host = 'localhost:3000', remoteAddress = '127.0.0.1' } = {}) {
  let result
  const req = { url, headers: { host }, socket: { remoteAddress } }
  const res = { setHeader () {}, end: (body) => { result = JSON.parse(body) } }
  devtoolsWorkspace({ root, public: path.join(root, 'src', 'public') })(req, res, () => { result = null })
  return result
}

test('responds with the site folder and a stable v4 UUID', (t) => {
  const { workspace } = request(SITE)
  t.is(workspace.root, SITE)
  t.regex(workspace.uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  t.deepEqual(request(SITE), { workspace })
  t.not(request(__dirname).workspace.uuid, workspace.uuid)
})

test('passes other urls on', (t) => {
  t.is(request(SITE, { url: '/' }), null)
})

test('only answers to this computer', (t) => {
  t.truthy(request(SITE, { remoteAddress: '::1' }))
  t.truthy(request(SITE, { remoteAddress: '::ffff:127.0.0.1' }))
  t.is(request(SITE, { remoteAddress: '192.168.1.5' }), null)
  t.is(request(SITE, { host: '192.168.1.239:3000' }), null)
  t.is(request(SITE, { host: undefined, remoteAddress: '192.168.1.5' }), null)
})

test('prefers a file of the site', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-'))
  t.teardown(() => fs.rmSync(root, { recursive: true }))
  const file = path.join(root, 'src', 'public', URL_PATH)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, '{}')
  t.is(request(root), null)
})
