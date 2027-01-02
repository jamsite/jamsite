const http = require('http')
const path = require('path')
const { spawn } = require('child_process')
const test = require('ava').default

const START_SCRIPT = path.join(__dirname, 'fixtures', 'start-site.js')

let server
let port

// start the dev server in its own process, the way jamsite-cli runs it
test.before((t) => {
  t.timeout(30000)
  server = spawn(process.execPath, [START_SCRIPT])

  return new Promise((resolve, reject) => {
    let output = ''
    const onData = (chunk) => {
      output += chunk
      // Browsersync proxies to the dev server and picks a free port itself
      const match = output.match(/Local: http:\/\/localhost:(\d+)\s/)
      if (match) {
        port = match[1]
        resolve()
      }
    }

    server.stdout.on('data', onData)
    server.stderr.on('data', onData)
    server.on('error', reject)
    server.on('exit', (code) => {
      reject(new Error(`Server exited with code ${code} before it was ready:\n${output}`))
    })
  })
})

test.after.always(() => server && server.kill())

function get (pathname, headers) {
  return new Promise((resolve, reject) => {
    const options = { host: '127.0.0.1', port, path: pathname, headers, agent: false, timeout: 5000 }
    const req = http.get(options, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => resolve({ status: res.statusCode, body: body.trim() }))
    })
    req.on('timeout', () => req.destroy(new Error(`No response from ${pathname}`)))
    req.on('error', reject)
  })
}

test('serves a page', async (t) => {
  t.deepEqual(await get('/'), { status: 200, body: '<h1>Hello Jamsite</h1>' })
})

test('serves a static file', async (t) => {
  t.deepEqual(await get('/static.txt'), { status: 200, body: 'static file' })
})

test('serves an api endpoint', async (t) => {
  t.deepEqual(await get('/ping'), { status: 200, body: '{"pong":true}' })
})

test('serves the Chrome DevTools workspace', async (t) => {
  const { status, body } = await get(
    '/.well-known/appspecific/com.chrome.devtools.json',
    { host: `localhost:${port}` }
  )
  t.is(status, 200)
  t.is(JSON.parse(body).workspace.root, path.join(__dirname, 'fixtures', 'site'))
})

test('responds with the rendered error when an api endpoint throws', async (t) => {
  const { status, body } = await get('/throw-error')
  t.is(status, 500)
  t.regex(body, /^Error: api failure/)
})

test('responds with 404 to an unknown path', async (t) => {
  const { status } = await get('/unknown')
  t.is(status, 404)
})
