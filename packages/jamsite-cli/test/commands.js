/* global fetch */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const test = require('ava').default

const BIN = path.join(__dirname, '..', 'bin', 'jamsite.js')

let site

// a site with the jamsite package from this repository installed, commands
// load it from node_modules of the directory they run in
test.before(() => {
  site = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-cli-'))
  fs.cpSync(path.join(__dirname, 'fixtures', 'site'), site, { recursive: true })

  const scope = path.join(site, 'node_modules', '@jamsite')
  fs.mkdirSync(scope, { recursive: true })
  fs.symlinkSync(
    path.dirname(require.resolve('@jamsite/jamsite/package.json')),
    path.join(scope, 'jamsite'),
    'junction'
  )
})

test.after.always(() => site && fs.rmSync(site, { recursive: true, force: true, maxRetries: 5 }))

function jamsite (...args) {
  return jamsiteIn(site, ...args)
}

function jamsiteIn (cwd, ...args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, ...args], { cwd })
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk })
    child.stderr.on('data', (chunk) => { output += chunk })
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, output }))
  })
}

test('build writes static files', async (t) => {
  const { code, output } = await jamsite('build')
  t.is(code, 0, output)
  t.is(
    fs.readFileSync(path.join(site, 'dest', 'index.html'), 'utf8').trim(),
    '<h1>Hello Jamsite</h1>'
  )
})

test('build:<name> runs one build script', async (t) => {
  const { code, output } = await jamsite('build:assets')
  t.is(code, 0, output)
  t.regex(output, /assets built/)
})

test('data prints a value', async (t) => {
  t.deepEqual(await jamsite('data', 'site.name'), { code: 0, output: 'Jamsite\n' })
})

test('start serves the site', async (t) => {
  const server = spawn(process.execPath, [BIN, 'start'], { cwd: site })
  // Windows can't remove the site folder while the server still runs in it
  const exited = new Promise((resolve) => server.on('exit', resolve))
  t.teardown(() => {
    server.kill()
    return exited
  })

  const url = await new Promise((resolve, reject) => {
    let output = ''
    const onData = (chunk) => {
      output += chunk
      const match = output.match(/Accepting connections on (http:\S+)\n/)
      if (match) resolve(match[1])
    }
    server.stdout.on('data', onData)
    server.stderr.on('data', onData)
    server.on('exit', (code) => reject(new Error(`Exited with code ${code}:\n${output}`)))
  })

  // the site asks for port 0, so the OS picks a free one
  t.not(new URL(url).port, '3000')

  const response = await fetch(url)
  t.is((await response.text()).trim(), '<h1>Hello Jamsite</h1>')
})

test('an unknown command fails', async (t) => {
  const { code, output } = await jamsite('nope')
  t.is(code, 1)
  t.regex(output, /Unknown command "nope"/)
})

test('build fails when translations are missing', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jamsite-cli-i18n-'))
  t.teardown(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))
  fs.cpSync(site, dir, { recursive: true, filter: (file) => path.basename(file) !== 'dest' })
  fs.writeFileSync(path.join(dir, 'jamsite-config.js'), "module.exports = { i18n: { locales: ['en', 'et'] } }\n")
  fs.writeFileSync(path.join(dir, 'src', 'data-static', 'home.en.json'), '{"title": "Hello"}')

  const { code, output } = await jamsiteIn(dir, 'build')
  t.is(code, 1)
  t.regex(output, /Missing translations \(1\):\n {2}et: home\n/)
  t.true(fs.existsSync(path.join(dir, 'dest', 'et', 'index.html')))
})
