const test = require('ava').default
const DataContext = require('../lib/data-context')

function settingsDynamic () {
  return {
    get name () {
      return `"${super.name}"`
    }
  }
}

test('dynamic data extends static data added before it', (t) => {
  const context = new DataContext()
  context.addStatic('settings', { name: 'Jamsite', other: 1 })
  context.addDynamic('settings', settingsDynamic())

  const data = context.data()
  t.is(data.settings.name, '"Jamsite"')
  t.is(data.settings.other, 1)
})

test('dynamic data extends static data added after it', (t) => {
  const context = new DataContext()
  context.addDynamic('settings', settingsDynamic())
  context.addStatic('settings', { name: 'Jamsite', other: 1 })

  const data = context.data()
  t.is(data.settings.name, '"Jamsite"')
  t.is(data.settings.other, 1)
})

test('dynamic data follows updated static data', (t) => {
  const context = new DataContext()
  context.addDynamic('settings', settingsDynamic())
  context.addStatic('settings', { name: 'Old' })
  context.addStatic('settings', { name: 'New' })

  t.is(context.data().settings.name, '"New"')
})

test('removing static data unlinks dynamic data', (t) => {
  const context = new DataContext()
  context.addDynamic('settings', settingsDynamic())
  context.addStatic('settings', { name: 'Jamsite' })
  context.removeStatic('settings')

  const data = context.data()
  t.is(data.settings.name, '"undefined"')
  t.false('settings' in context.static)
})

test('static only and dynamic only data', (t) => {
  const context = new DataContext()
  context.addStatic('users', [1, 2])
  context.addDynamic('fn', () => 'value')
  context.addStatic('fn', { ignored: true })
  context.addDynamic('text', 'plain')
  context.addStatic('text', 'static text')

  const data = context.data({ extra: true })
  t.deepEqual(data.users, [1, 2])
  t.is(data.fn(), 'value')
  t.is(data.text, 'plain')
  t.true(data.extra)

  context.removeDynamic('text')
  t.is(context.data().text, 'static text')
})

test('static data does not link to itself when there is no dynamic data', (t) => {
  const context = new DataContext()
  const settings = { name: 'Jamsite' }
  context.addStatic('settings', settings)
  context.addStatic('settings', { name: 'Other' })

  t.is(Object.getPrototypeOf(settings), Object.prototype)
  t.is(context.data().settings.name, 'Other')
})
