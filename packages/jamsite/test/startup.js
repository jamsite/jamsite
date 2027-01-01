const http = require('http')
const path = require('path')
const { spawn } = require('child_process')
const test = require('ava').default

const START_SCRIPT = path.join(__dirname, 'fixtures', 'start-site.js')

let server
let url

// start the server in its own process, the way it runs in production
test.before((t) => {
  t.timeout(30000)
  server = spawn(process.execPath, [START_SCRIPT])

  return new Promise((resolve, reject) => {
    let output = ''
    const onData = (chunk) => {
      output += chunk
      const match = output.match(/Accepting connections on (http:\S+)\n/)
      if (match) {
        url = match[1]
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

function get (pathname) {
  return new Promise((resolve, reject) => {
    const req = http.get(url + pathname, { agent: false, timeout: 5000 }, (res) => {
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

test('serves a page with markdown data', async (t) => {
  const { status, body } = await get('/about.html')
  t.is(status, 200)
  t.regex(body, /<h1.*>About<\/h1>/)
})

test('serves a static file', async (t) => {
  t.deepEqual(await get('/static.txt'), { status: 200, body: 'static file' })
})

test('serves an api endpoint', async (t) => {
  t.deepEqual(await get('/ping'), { status: 200, body: '{"pong":true}' })
})

test('responds with an error when an api endpoint throws a non-Error value', async (t) => {
  const { status } = await get('/throw-string')
  t.is(status, 500)
})

test('responds with 404 to an unknown path', async (t) => {
  const { status } = await get('/unknown')
  t.is(status, 404)
})
