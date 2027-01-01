#!/usr/bin/env node

// read .env from cwd, this should be changed when jamsite
// will allow specifying custom site path
require('dotenv').config({ quiet: true })

function commandFromArgs (args) {
  if (!args.length) return false
  const command = args[0]

  if (command.startsWith('-')) {
    return ['--help', '-h'].includes(command)
      ? 'help'
      : false
  }

  return command
}

function moduleByCommand (command) {
  // command names map to files in lib/commands
  if (!/^[a-z][a-z-]*$/.test(command)) {
    return null
  }

  try {
    return require(`../lib/commands/${command}`)
  } catch (e) {
    if (e.code === 'MODULE_NOT_FOUND') {
      return null
    }

    throw e
  }
}

async function runCommand (command, exitCode = null, commandArgs = []) {
  // "build:webpack" runs command "build" with subcommand "webpack"
  const [name, ...rest] = command.split(':')
  const subcommand = rest.length ? rest.join(':') : null
  const commandModule = moduleByCommand(name)
  const accepted = commandModule && (subcommand === null || commandModule.acceptsSubcommand)

  if (accepted) {
    await commandModule(commandArgs, subcommand)
    if (exitCode !== null) {
      process.exit(exitCode)
    }
  } else {
    console.error(`Error: Unknown command "${command}"`)
    await runCommand('help', 1)
  }
}

const args = process.argv.splice(2)
const command = commandFromArgs(args)

command
  ? runCommand(command, null, args.slice(1))
  : runCommand('help', 1)
