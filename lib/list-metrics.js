// An unmeasured item is assumed to be the average size of the measured ones.
module.exports = class ListMetrics {
  constructor() {
    this._sizes = []
    this._offsets = [0]
    this._indices = null
    this._sum = 0
    this._count = 0
  }

  get measured() {
    return this._sizes.length
  }

  get total() {
    return this.offset(this._count)
  }

  get _average() {
    // Sizes taken off the sum can leave slightly less than nothing.
    return this.measured === 0 ? 0 : Math.max(this._sum / this.measured, 0)
  }

  resize(count) {
    if (count === this._count) return false

    if (count < this._count) {
      const end = this._locate(count)

      for (let i = end; i < this.measured; i++) this._sum -= this._sizes[i]

      this._sizes.length = end
      this._offsets.length = 1
      if (this._indices !== null) this._indices.length = end + 1
    }

    this._count = count

    return true
  }

  measure(index, size) {
    // Store row boundaries only after the first gap.
    if (this._indices === null && index > this.measured) {
      this._indices = []
      for (let i = 0; i <= this.measured; i++) this._indices.push(i)
    }

    const at = this._locate(index)

    if (this._indices !== null && this._indices[at + 1] !== index + 1) {
      this._indices.splice(at + 1, 0, index + 1)
      this._sizes.splice(at, 0, size)
    } else {
      const previous = this._sizes[at]

      if (previous === size) return false
      if (previous !== undefined) this._sum -= previous

      this._sizes[at] = size
    }

    this._sum += size

    // A new average shifts every gap.
    if (this._indices !== null) this._offsets.length = 1
    else if (at + 1 < this._offsets.length) this._offsets.length = at + 1

    return true
  }

  offset(index) {
    this._resolve()

    index = Math.min(Math.max(index, 0), this._count)

    const at = this._locate(index)
    const start = this._indices === null ? at : this._indices[at]

    return this._offsets[at] + (index - start) * this._average
  }

  // The last item starting at or before `offset`.
  find(offset) {
    this._resolve()

    if (this.measured === this._count) return search(this._offsets, offset, this._count)
    if (offset < 0) return 0

    const at = search(this._offsets, offset)

    if (this._indices === null && at < this.measured) return at

    const start = this._indices === null ? at : this._indices[at]
    const end = at === this.measured ? this._count - 1 : this._indices[at + 1] - 1
    const average = this._average

    // An empty list has no last item to end on.
    if (start >= end || average === 0) return Math.max(end, 0)

    // Check the nearest boundary for fractional sizes.
    const base = this._offsets[at]
    const distance = Math.min(Math.round((offset - base) / average), end - start)

    return base + distance * average > offset ? start + distance - 1 : start + distance
  }

  _locate(index) {
    return this._indices === null ? Math.min(index, this.measured) : search(this._indices, index)
  }

  _resolve() {
    const measured = this.measured

    if (this._offsets.length === measured + 1) return
    if (this._indices !== null && this._indices[measured] === measured) this._indices = null

    const average = this._average

    for (let i = this._offsets.length - 1; i < measured; i++) {
      const gap = this._indices === null ? 0 : this._indices[i + 1] - this._indices[i] - 1
      this._offsets[i + 1] = this._offsets[i] + gap * average + this._sizes[i]
    }
  }
}

// Find the last boundary at or below the target.
function search(values, target, length = values.length) {
  let low = 0

  while (length > 1) {
    const half = length >>> 1

    if (values[low + half] <= target) low += half
    length -= half
  }

  return low
}
