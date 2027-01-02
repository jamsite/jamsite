const path = require('path')
const { setTimeout: sleep } = require('timers/promises')
const test = require('ava').default
const Jamsite = require('../lib/jamsite')

const FIXTURE = path.join(__dirname, 'fixtures', 'site')

function createJamsite (...plugins) {
  const jamsite = new Jamsite(FIXTURE)
  jamsite.plugins.plugins.push(...plugins)
  return jamsite
}

for (const hook of ['onBeforeLoadRes', 'onAfterLoadRes', 'onAfterUpdateRoutes']) {
  test(`start waits for async ${hook} and keeps plugins order`, async (t) => {
    const calls = []
    const jamsite = createJamsite({
      async [hook] () {
        await sleep(20)
        calls.push('first')
      }
    }, {
      async [hook] () {
        calls.push('second')
      }
    })

    await jamsite.start()
    t.deepEqual(calls, ['first', 'second'])
  })

  test(`start fails when ${hook} fails`, async (t) => {
    const jamsite = createJamsite({
      async [hook] () {
        throw new Error('plugin failed')
      }
    })

    await t.throwsAsync(jamsite.start(), { message: 'plugin failed' })
  })
}
