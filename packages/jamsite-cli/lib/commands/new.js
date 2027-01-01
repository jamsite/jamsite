/* global fetch */
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const { Readable } = require('stream')

const DEFAULT_TEMPLATE = 'hello-world'
const STARTERS = [
  'hello-world',
  'empty',
  'webpack',
  'rollup',
  'glitch-com-hello-world'
]

function usage () {
  return `Usage: jamsite new <directory> [template]

Templates:
${STARTERS.map((name) => `  ${name}${name === DEFAULT_TEMPLATE ? ' (default)' : ''}`).join('\n')}
  <owner>/<repo>            any GitHub repository, e.g. jamsite/site-playground
`
}

// "hello-world" -> "jamsite/site-starter-hello-world", "owner/repo" stays as is
function resolveRepo (template) {
  if (/^[\w.-]+\/[\w.-]+$/.test(template)) {
    return template
  }

  if (/^[\w.-]+$/.test(template)) {
    return `jamsite/site-starter-${template}`
  }

  return null
}

function isEmptyDir (dir) {
  return !fs.existsSync(dir) || fs.readdirSync(dir).length === 0
}

async function download (repo, dest) {
  const url = `https://codeload.github.com/${repo}/tar.gz/HEAD`
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed downloading template "${repo}" (HTTP ${response.status})`)
  }

  fs.mkdirSync(dest, { recursive: true })

  // GitHub tarballs have a single top level folder, strip it
  await new Promise((resolve, reject) => {
    const tar = spawn('tar', ['-xzf', '-', '--strip-components=1', '-C', dest], {
      stdio: ['pipe', 'inherit', 'inherit']
    })
    tar.on('error', reject)
    tar.on('close', (code) => code === 0
      ? resolve()
      : reject(new Error(`tar exited with code ${code}`)))
    Readable.fromWeb(response.body).pipe(tar.stdin)
  })
}

function renamePackage (dest) {
  const pkgPath = path.join(dest, 'package.json')
  if (!fs.existsSync(pkgPath)) return

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  pkg.name = path.basename(dest).toLowerCase().replace(/[^a-z0-9._-]+/g, '-')
  pkg.version = '0.0.0'
  pkg.private = true
  delete pkg.repository
  delete pkg.bugs
  delete pkg.homepage
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
}

module.exports = async function commandNew (args = []) {
  const [dir, template = DEFAULT_TEMPLATE] = args

  if (!dir || dir.startsWith('-')) {
    console.log(usage())
    process.exitCode = dir ? 0 : 1
    return
  }

  const repo = resolveRepo(template)
  if (repo === null) {
    console.error(`Error: Invalid template "${template}"\n`)
    console.log(usage())
    process.exitCode = 1
    return
  }

  const dest = path.resolve(dir)
  if (!isEmptyDir(dest)) {
    console.error(`Error: Directory "${dir}" is not empty`)
    process.exitCode = 1
    return
  }

  const existed = fs.existsSync(dest)
  console.log(`Creating new jamsite in ${dest} from ${repo}...`)

  try {
    await download(repo, dest)
  } catch (e) {
    if (existed) {
      fs.readdirSync(dest).forEach((entry) => fs.rmSync(path.join(dest, entry), { recursive: true, force: true }))
    } else {
      fs.rmSync(dest, { recursive: true, force: true })
    }
    console.error(`Error: ${e.message}`)
    process.exitCode = 1
    return
  }

  renamePackage(dest)

  console.log(`
Done! Next steps:

  cd ${dir}
  npm install
  npx jamsite start-dev
`)
}

module.exports.resolveRepo = resolveRepo
