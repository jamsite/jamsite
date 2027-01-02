const test = require('ava').default
const plugin = require('..')

function wpEntity (data) {
  return {
    date: '2020-01-15T10:00:00',
    date_gmt: '2020-01-15T10:00:00',
    guid: {},
    modified: '2020-01-15T10:00:00',
    modified_gmt: '2020-01-15T10:00:00',
    status: 'publish',
    link: 'https://example.com',
    template: '',
    _links: {},
    ...data
  }
}

test('normalizes entities and resolves references', async (t) => {
  const settings = { name: 'not from wordpress' }
  const actor = wpEntity({ id: 1, type: 'actor', title: { rendered: 'Actor' } })
  const movie = wpEntity({
    id: 2,
    type: 'movie',
    title: { rendered: 'Movie' },
    acf: {
      year: 1999,
      actors: [
        { ID: 1, post_type: 'actor', post_status: 'publish' },
        { ID: 3, post_type: 'actor', post_status: 'draft' }
      ]
    }
  })

  await plugin.onAfterLoadRes({
    dataContext: { static: { settings, actor: [actor], movie: [movie] } }
  })

  t.deepEqual(settings, { name: 'not from wordpress' })
  t.deepEqual(movie, {
    id: 2,
    type: 'movie',
    title: 'Movie',
    date: new Date('2020-01-15T10:00:00'),
    modified: '2020-01-15T10:00:00',
    status: 'publish',
    template: '',
    year: 1999,
    actors: [actor]
  })
  t.is(movie.actors[0], actor)
  t.is(actor.title, 'Actor')
})

for (const [name, value] of Object.entries({
  strings: ['a', 'b'],
  numbers: [1, 2],
  nulls: [null, null],
  'nested lists': [['a'], ['b']],
  objects: [{ id: 1 }, null],
  'empty list': [],
  null: null,
  string: 'text',
  'lists in acf': { acf: { list: [null, 1], empty: null } }
})) {
  test(`leaves other static data alone: ${name}`, async (t) => {
    const other = structuredClone(value)
    const post = wpEntity({ id: 1, type: 'post', title: { rendered: 'Post' } })
    await plugin.onAfterLoadRes({ dataContext: { static: { other, post: [post] } } })
    t.deepEqual(other, value)
    t.is(post.title, 'Post')
  })
}

test('accepts entities without title and acf values', async (t) => {
  const post = wpEntity({ id: 1, type: 'post', title: null, acf: null })
  await plugin.onAfterLoadRes({ dataContext: { static: { post: [post] } } })
  t.is(post.title, null)
  t.false('acf' in post)
})

test('keeps a reference when data with the name of its type is not a list', async (t) => {
  const ref = { ID: 7, post_type: 'page', post_status: 'publish' }
  const post = wpEntity({ id: 1, type: 'post', acf: { related: [ref] } })
  await plugin.onAfterLoadRes({
    dataContext: { static: { page: { title: 'Not from wordpress' }, post: [post] } }
  })
  t.deepEqual(post.related, [ref])
})
