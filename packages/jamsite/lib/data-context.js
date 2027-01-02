function isObject (value) {
  return value !== null && typeof value === 'object'
}

class DataContext {
  // static
  // dynamic

  constructor () {
    this.static = {}
    this.dynamic = Object.create(this.static)
  }

  data (contextData = {}) {
    const data = Object.create(this.dynamic)
    Object.assign(data, contextData)
    return data
  }

  // this.dynamic inherits from this.static, only look at its own keys
  ownDynamic (name) {
    return Object.prototype.hasOwnProperty.call(this.dynamic, name)
      ? this.dynamic[name]
      : undefined
  }

  // static data object with the same name becomes dynamic data object
  // prototype, so dynamic data can extend it and use `super`. Files are
  // loaded in any order, so link whenever either side is added.
  link (name) {
    const dynamic = this.ownDynamic(name)
    const staticData = this.static[name]

    if (isObject(dynamic) && isObject(staticData)) {
      Object.setPrototypeOf(dynamic, staticData)
    }
  }

  addStatic (name, data) {
    this.unlink(name)
    this.static[name] = data
    this.link(name)
  }

  addDynamic (name, data) {
    this.dynamic[name] = data
    this.link(name)
  }

  unlink (name) {
    const dynamic = this.ownDynamic(name)
    if (isObject(dynamic) && Object.getPrototypeOf(dynamic) === this.static[name]) {
      Object.setPrototypeOf(dynamic, Object.prototype)
    }
  }

  loadDynamic (name, load) {
    this.addDynamic(name, load())
  }

  removeStatic (name) {
    this.unlink(name)
    delete this.static[name]
  }

  removeDynamic (name) {
    delete this.dynamic[name]
  }
}

module.exports = DataContext
