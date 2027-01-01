const test = require('ava').default
const compileFrontmatter = require('../../lib/page-template/compile-frontmatter')

test('resolves plain data without a promise', (t) => {
  const resolve = compileFrontmatter({
    title: 'Hello {{user.name}}!',
    id: '{{this.id}}',
    list: ['{{getName}}', 1, null],
    nested: { user: '{{user}}' }
  })
  const user = { name: 'Ann' }

  t.deepEqual(resolve({ user, getName: () => 'Bob' }, { id: 7 }), {
    title: 'Hello Ann!',
    id: 7,
    list: ['Bob', 1, null],
    nested: { user }
  })
})

test('waits for async data', async (t) => {
  const resolve = compileFrontmatter({
    title: 'Hello {{getName}}!',
    nested: { name: '{{getName}}' },
    plain: 'plain'
  })

  t.deepEqual(await resolve({ getName: async () => 'Ann' }), {
    title: 'Hello Ann!',
    nested: { name: 'Ann' },
    plain: 'plain'
  })
})

test('rejects when data throws next to a rejected promise', async (t) => {
  const resolve = compileFrontmatter({ a: '{{reject}}', b: '{{fail}}' })

  await t.throwsAsync(async () => resolve({
    reject: async () => { throw new Error('rejected') },
    fail: () => { throw new Error('thrown') }
  }), { message: /rejected|thrown/ })
})
