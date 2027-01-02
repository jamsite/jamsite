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
