const http = require('http')
const path = require('path')
const { spawn } = require('child_process')
const { once } = require('events')
const test = require('ava').default
const { Jamsite } = require('../lib')

const START_SCRIPT = path.join(__dirname, 'fixtures', 'start-site-workers.js')

function spawnSite (t, site = 'site') {
  const child = spawn(process.execPath, [START_SCRIPT, site])
  let output = ''
  const onData = (chunk) => { output += chunk }
  child.stdout.on('data', onData)
  child.stderr.on('data', onData)
  const exited = once(child, 'exit')
  t.teardown(() => child.kill('SIGKILL'))

  return { child, exited, output: () => output }
}

async function waitFor (fn) {
  for (let i = 0; i < 400; i++) {
    const value = await fn()
    if (value) return value
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error('Timed out')
}

async function getPid (url) {
  const req = http.get(`${url}/pid`, { agent: false, timeout: 1000 })
  req.on('timeout', () => req.destroy(new Error('No response')))
  const [res] = await once(req, 'response')
  let body = ''
  res.on('data', (chunk) => { body += chunk })
  await once(res, 'end')
  return JSON.parse(body).pid
}

test('serves from several processes, replaces a dead one and stops', async (t) => {
  t.timeout(40000)
  const { child, exited, output } = spawnSite(t)
  const [, url] = await waitFor(() => output().match(/on (http:\S+) \(2 processes\)/))

  const pids = new Set()
  await waitFor(async () => pids.add(await getPid(url)).size === 2)
  t.false(pids.has(child.pid))

  process.kill([...pids][0], 'SIGKILL')
  await waitFor(async () => {
    try {
      return pids.add(await getPid(url)).size === 3
    } catch (err) {
      return false // the connection went to the killed process
    }
  })

  child.kill('SIGTERM')
  const [code] = await exited
  if (process.platform !== 'win32') t.is(code, 0)
})

test('exits when the site fails to start', async (t) => {
  t.timeout(40000)
  const { exited, output } = spawnSite(t, 'broken-site')
  const [code] = await exited
  t.is(code, 1)
  t.regex(output(), /Server process failed to start/)
})

test('runs in one process by default', (t) => {
  t.is(new Jamsite(path.join(__dirname, 'fixtures', 'site')).config.workers, 1)
})
