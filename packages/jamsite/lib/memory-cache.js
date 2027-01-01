// approximate memory taken by an entry on top of its content
const ENTRY_OVERHEAD = 1024

// Key-value cache limited by the total size of its entries
module.exports = class MemoryCache {
  constructor (maxSize) {
    this.maxSize = maxSize
    this.size = 0
    this.entries = new Map()
  }

  get (key) {
    const entry = this.entries.get(key)
    if (!entry) return undefined

    if (entry.expires <= Date.now()) {
      this.delete(key)
      return undefined
    }

    return entry.value
  }

  // size is in bytes, maxAge is in milliseconds
  set (key, value, size, maxAge) {
    this.delete(key)

    const totalSize = size + key.length + ENTRY_OVERHEAD
    if (totalSize > this.maxSize) return

    this.entries.set(key, { value, size: totalSize, expires: Date.now() + maxAge })
    this.size += totalSize

    // entries are kept in insertion order, so the oldest ones go first
    for (const oldKey of this.entries.keys()) {
      if (this.size <= this.maxSize) break
      this.delete(oldKey)
    }
  }

  delete (key) {
    const entry = this.entries.get(key)
    if (entry) {
      this.size -= entry.size
      this.entries.delete(key)
    }
  }

  clear () {
    this.entries.clear()
    this.size = 0
  }
}
