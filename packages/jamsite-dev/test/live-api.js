const fs = require('fs')
const os = require('os')
const path = require('path')
const http = require('http')
const { once } = require('events')
const test = require('ava').default
const { micro, getRequestHandler } = require('@jamsite/jamsite')
const JamsiteDev = require('../lib/jamsite-dev')

const json = (value) => `module.exports = () => ({ value: ${value} })`

async function startSite (t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-dev-'))
  const write = (name, content) => {
    const file = path.join(root, 'src', name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, content)
  }
  for (const name in files) write(name, files[name])

  const jamsite = new JamsiteDev(root)
  const server = http.createServer(micro.serve(getRequestHandler(jamsite)))
  await jamsite.start()
  await once(server.listen(0, '127.0.0.1'), 'listening')

  t.teardown(async () => {
    server.close()
    await jamsite.watcher.close()
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 })
  })

  const get = (pathname) => new Promise((resolve, reject) => {
    const options = { host: '127.0.0.1', port: server.address().port, path: pathname, agent: false }
    http.get(options, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => resolve({ status: res.statusCode, body }))
    }).on('error', reject)
  })

  // waits until the site has picked the change up
  const change = async (fn) => {
    const updated = once(jamsite, JamsiteDev.EVENT_UPDATE, { signal: AbortSignal.timeout(10000) })
    fn()
    await updated
  }

  return { root, write, get, change }
}

test('picks up changed, added and removed api files', async (t) => {
  const { root, write, get, change } = await startSite(t, {
    'pages/index.html.hbs': '<h1>Home</h1>',
    'api/first.js': json(1)
  })
  t.is((await get('/first')).body, '{"value":1}')

  await change(() => write('api/first.js', json(2)))
  t.is((await get('/first')).body, '{"value":2}')

  await change(() => write('api/second.js', json(3)))
  t.is((await get('/second')).body, '{"value":3}')

  await change(() => fs.rmSync(path.join(root, 'src/api/first.js')))
  t.is((await get('/first')).status, 404)

  await change(() => write('pages/index.html.hbs', '<h1>New home</h1>'))
  t.is((await get('/')).body, '<h1>New home</h1>')
  t.is((await get('/second')).body, '{"value":3}')
})

test('picks up the first api file of a site', async (t) => {
  const { write, get, change } = await startSite(t, { 'pages/index.html.hbs': '<h1>Home</h1>' })
  t.true((await get('/first')).body.includes('src/api/first.js'))

  await change(() => write('api/first.js', json(1)))
  t.is((await get('/first')).body, '{"value":1}')
})

test('picks up files required by api files and keeps the state of others', async (t) => {
  const { write, get, change } = await startSite(t, {
    'lib/value.js': 'module.exports = 1',
    'lib/nested.js': "module.exports = require('./value')",
    'lib/state.js': 'module.exports = { count: 0 }',
    'api/value.js': "const value = require('../lib/nested')\nmodule.exports = () => ({ value })",
    'api/count.js': "const state = require('../lib/state')\nmodule.exports = () => ({ count: ++state.count })"
  })
  t.is((await get('/value')).body, '{"value":1}')
  t.is((await get('/count')).body, '{"count":1}')

  await change(() => write('lib/value.js', 'module.exports = 2'))
  t.is((await get('/value')).body, '{"value":2}')
  t.is((await get('/count')).body, '{"count":2}')
})

test('shows an error until the broken file is fixed', async (t) => {
  t.timeout(30000)
  const { write, get, change } = await startSite(t, {
    'lib/value.js': 'module.exports = 1',
    'api/value.js': "const value = require('../lib/value')\nmodule.exports = () => ({ value })"
  })

  await change(() => write('lib/value.js', 'module.exports = {'))
  const { status, body } = await get('/value')
  t.is(status, 500)
  t.regex(body, /value\.js:1[^]*SyntaxError/)

  await change(() => write('lib/value.js', 'module.exports = 2'))
  t.is((await get('/value')).body, '{"value":2}')
})
