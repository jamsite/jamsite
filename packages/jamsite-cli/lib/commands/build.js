const path = require('path')
const requireRel = require('../require-rel')
const {
  execCommands,
  commandsFromScripts
} = require('../exec')

module.exports = async function commandBuild () {
  const cwd = process.cwd()
  const { Jamsite } = requireRel(cwd, 'node_modules', '@jamsite', 'jamsite')
  const jamsite = new Jamsite(cwd)

  // execute user defined commands
  const commands = commandsFromScripts(jamsite.config.scripts.build || {})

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

  if (result.errors.length) {
    console.error(`\n${result.errors.length} pages failed:`)
    for (const { url, error } of result.errors) {
      console.error(`\n${url}\n${error.stack || error}`)
    }
    process.exitCode = 1
  }
}
