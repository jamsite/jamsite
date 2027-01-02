// All packages share the version of the root package.json. `npm version` bumps
// the root and runs this script to copy its version into every package.
//
//   node scripts/sync-versions.js                  write versions
//   node scripts/sync-versions.js --check v1.2.3   fail if any version differs
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const { version, workspaces } = require('../package.json')
const files = workspaces.map((dir) => path.join(root, dir, 'package.json'))
const packages = files.map((file) => JSON.parse(fs.readFileSync(file, 'utf8')))
const names = packages.map(({ name }) => name)

// Packages that depend on each other are released together. Plugins have the
// core in devDependencies, which has to match or npm installs it from the
// registry and tests run against the published version.
function internalDeps (pkg) {
  return [pkg.dependencies, pkg.devDependencies].filter(Boolean).flatMap((deps) =>
    Object.keys(deps).filter((name) => names.includes(name)).map((name) => ({ deps, name }))
  )
}

function check (tag) {
  const problems = []
  if (tag !== `v${version}`) {
    problems.push(`tag ${tag} does not match version ${version}`)
  }

  for (const pkg of packages) {
    if (pkg.version !== version) {
      problems.push(`${pkg.name} has version ${pkg.version}, expected ${version}`)
    }
    for (const { deps, name } of internalDeps(pkg)) {
      if (deps[name] !== `^${version}`) {
        problems.push(`${pkg.name} depends on ${name} ${deps[name]}, expected ^${version}`)
      }
    }
  }

  if (problems.length) {
    console.error(problems.join('\n'))
    process.exitCode = 1
  }
}

function sync () {
  packages.forEach((pkg, i) => {
    pkg.version = version
    for (const { deps, name } of internalDeps(pkg)) {
      deps[name] = `^${version}`
    }
    fs.writeFileSync(files[i], JSON.stringify(pkg, null, 2) + '\n')
  })
}

const [flag, tag] = process.argv.slice(2)
flag === '--check' ? check(tag) : sync()
