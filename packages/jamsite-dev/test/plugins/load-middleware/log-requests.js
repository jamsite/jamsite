const http = require('http')
const { once } = require('events')
const { stripVTControlCharacters } = require('util')
const test = require('ava').default
const { micro } = require('@jamsite/jamsite')
const logRequests = require('../../../lib/plugins/load-middleware/log-requests')

async function logOf (t, handler, options) {
  const lines = []
  const { log, dir } = console
  console.log = (line) => lines.push(stripVTControlCharacters(line).split('\t')[0])
  console.dir = (value) => lines.push(value)
  t.teardown(() => Object.assign(console, { log, dir }))

  const server = http.createServer(micro.serve(logRequests(handler))).listen(0, '127.0.0.1')
  t.teardown(() => server.close())
  await once(server, 'listening')
  const res = await fetch(`http://127.0.0.1:${server.address().port}/path`, options)
  await res.text()
  return lines.map((line) => typeof line === 'string'
    ? line.replace(/#\d+/, '#N').replace(/\d+ms/, 'Nms')
    : line)
}

test.serial('logs request and response', async (t) => {
  const lines = await logOf(t, (req, res) => micro.send(res, 404, 'not found'))
  t.deepEqual(lines, ['> #N GET /path', '< #N 404 [+Nms]'])
})

test.serial('logs json body', async (t) => {
  const handler = async (req, res) => micro.send(res, 200, await micro.json(req))
  const lines = await logOf(t, handler, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"a":{"b":1}}'
  })
  t.true(lines.includes('> #N POST /path'))
  t.true(lines.includes('< #N 200 [+Nms]'))
  t.deepEqual(lines.find((line) => typeof line === 'object'), { a: { b: 1 } })
})

test.serial('logs when json body is broken', async (t) => {
  const handler = async (req, res) => {
    await micro.text(req)
    micro.send(res, 200, 'ok')
  }
  const lines = await logOf(t, handler, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{'
  })
  t.true(lines.includes('JSON body could not be parsed: Invalid JSON'))
})
