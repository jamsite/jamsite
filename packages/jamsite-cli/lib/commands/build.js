const path = require('path')
const requireRel = require('../require-rel')
const {
  execCommands,
  commandsFromScripts
} = require('../exec')

// jamsite build:<name> runs only scripts.build[name] from jamsite-config.js
async function buildScript (scripts, name) {
  if (!Object.prototype.hasOwnProperty.call(scripts, name)) {
    const available = Object.keys(scripts)
    console.error(`Error: Unknown build command "${name}"`)
    console.error(available.length
      ? `Available in jamsite-config.js scripts.build: ${available.join(', ')}`
      : 'No build commands defined in jamsite-config.js scripts.build')
    process.exitCode = 1
    return
  }

  const commands = commandsFromScripts({ [name]: scripts[name] })
  console.log(`Executing "build:${name}" commands...`)
  console.log(commands.map((command) => `- ${command}`).join('\n'))

  try {
    await execCommands(commands)
  } catch (e) {
    console.error(`Error: ${e.message}`)
    process.exitCode = 1
  }
}

module.exports = async function commandBuild (args = [], subcommand = null) {
  const cwd = process.cwd()
  const { Jamsite } = requireRel(cwd, 'node_modules', '@jamsite', 'jamsite')
  const jamsite = new Jamsite(cwd)
  const scripts = jamsite.config.scripts.build || {}

  if (subcommand !== null) {
    return buildScript(scripts, subcommand)
  }

  // execute user defined commands
  const commands = commandsFromScripts(scripts)

  if (commands.length) {
    console.log('Executing user defined "build" commands...')
    console.log(commands.map((command) => `- ${command}`).join('\n'))
    await execCommands(commands)
  }

  // build static files
  console.log('\nBuild static files...')
  const result = await jamsite.build({ log: console.log })

  // older @jamsite/jamsite versions have no static export
  if (!result) {
    console.error('Error: installed @jamsite/jamsite does not support static export, please update it.')
    process.exitCode = 1
    return
  }

  for (const { url, reason } of result.skipped) {
    console.log(`  skipped ${url}: ${reason}`)
  }

  console.log(
    `\n${result.pages.length} pages and ${result.publicFiles} public files written to ${path.relative(cwd, result.dest) || '.'}`
  )

  const { missingTranslations = [] } = result
  if (missingTranslations.length) {
    console.error(`\nMissing translations (${missingTranslations.length}):`)
    for (const { locale, key } of missingTranslations) {
      console.error(`  ${locale}: ${key}`)
    }
    process.exitCode = 1
  }

  if (result.errors.length) {
    console.error(`\n${result.errors.length} pages failed:`)
    for (const { url, error } of result.errors) {
      console.error(`\n${url}\n${error.stack || error}`)
    }
    process.exitCode = 1
  }
}

module.exports.acceptsSubcommand = true
