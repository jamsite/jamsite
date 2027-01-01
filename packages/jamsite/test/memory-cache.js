const test = require('ava').default
const MemoryCache = require('../lib/memory-cache')

test('drops the oldest entries when it is full', (t) => {
  const cache = new MemoryCache(10000)
  cache.set('a', 1, 3000, 60000)
  cache.set('b', 2, 3000, 60000)
  cache.set('c', 3, 3000, 60000)
  t.is(cache.get('a'), undefined)
  t.is(cache.get('b'), 2)
  t.is(cache.get('c'), 3)
  t.true(cache.size <= 10000)
})

test('does not keep an entry larger than the cache', (t) => {
  const cache = new MemoryCache(10000)
  cache.set('a', 1, 3000, 60000)
  cache.set('b', 2, 20000, 60000)
  t.is(cache.get('a'), 1)
  t.is(cache.get('b'), undefined)
})

test('drops expired entries', (t) => {
  const cache = new MemoryCache(10000)
  cache.set('a', 1, 10, 0)
  t.is(cache.get('a'), undefined)
  t.is(cache.size, 0)
})
