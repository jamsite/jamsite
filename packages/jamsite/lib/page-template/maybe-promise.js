function isPromise (value) {
  return value !== null && typeof value === 'object' && typeof value.then === 'function'
}

// Calls all given functions and returns an array of their results, or a promise
// of it when any of them is async. Waiting only when there is something to wait
// for keeps the common case of plain data fast.
function resolveAll (fns) {
  let isAsync = false

  const values = fns.map((fn) => {
    try {
      const value = fn()
      if (isPromise(value)) isAsync = true
      return value
    } catch (err) {
      // reject instead of throwing, so Promise.all below also handles
      // rejections of the promises which are already started
      isAsync = true
      return Promise.reject(err)
    }
  })

  return isAsync ? Promise.all(values) : values
}

module.exports = { isPromise, resolveAll }
