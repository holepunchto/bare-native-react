const { test } = require('bare-tap')
const ListMetrics = require('../lib/list-metrics')

test('a list estimates the unmeasured tail without storing every offset', (t) => {
  const list = new ListMetrics()

  list.resize(10000)
  list.measure(0, 10)
  list.measure(2, 30)

  t.strictEqual(list.offset(1), 10)
  t.strictEqual(list.offset(2), 30)
  t.strictEqual(list.offset(3), 60)
  t.strictEqual(list.total, 200000)
  t.strictEqual(list.find(199979), 9998)
  t.strictEqual(list.find(199980), 9999)

  list.measure(0, 20)

  t.strictEqual(list.offset(2), 45)
  t.strictEqual(list.offset(9999), 249975)

  list.resize(2)
  list.resize(10000)

  t.strictEqual(list.measured, 1)
  t.strictEqual(list.offset(3), 60)
  t.strictEqual(list.total, 200000)
})

test('a list finds the last item at a shared offset', (t) => {
  const list = new ListMetrics()

  list.resize(5)

  t.strictEqual(list.total, 0)
  t.strictEqual(list.find(-1), 0)
  t.strictEqual(list.find(0), 4)

  list.measure(0, 1)
  list.measure(1, 0)
  list.measure(2, 0)

  t.strictEqual(list.find(1), 3)
  t.strictEqual(list.find(list.offset(4) - 0.001), 3)
  t.strictEqual(list.find(list.offset(4)), 4)
  t.strictEqual(list.offset(5), list.total)

  list.measure(1, 2)
  list.measure(3, 1)

  t.strictEqual(list.offset(3), 3)
  t.strictEqual(list.find(3), 3)
  t.strictEqual(list.total, 5)

  list.resize(0)

  t.strictEqual(list.total, 0)
  t.strictEqual(list.find(0), 0)
})

test('jumping to distant rows only stores offsets for measured items', (t) => {
  const list = new ListMetrics()

  list.resize(1000000)
  list.measure(0, 10)
  list.measure(999999, 30)

  t.strictEqual(list.total, 20000000)
  t.strictEqual(list.offset(999999), 19999970)
  t.strictEqual(list.find(19999969), 999998)
  t.strictEqual(list.find(19999970), 999999)

  list.measure(500000, 20)
  list.measure(999999, 0)

  t.strictEqual(list.total, 10000000)
  t.strictEqual(list.offset(500000), 5000000)
  t.strictEqual(list.offset(500001), 5000020)
  t.strictEqual(list.find(5000019), 500000)
  t.strictEqual(list.find(list.total), 999999)

  list.resize(500001)
  list.resize(1000000)

  t.strictEqual(list.measured, 2)
  t.strictEqual(list.offset(500000), 7499995)
  t.strictEqual(list.total, 15000000)
})

test('filling a gap keeps zero-height rows and fractional boundaries searchable', (t) => {
  const list = new ListMetrics()

  list.resize(100)
  list.measure(0, 1)
  list.measure(80, 0)
  list.measure(2, 0)

  t.strictEqual(list.find(list.offset(79)), 79)
  t.strictEqual(list.find(list.offset(80)), 81)
  t.strictEqual(list.find(list.offset(81) - 0.001), 79)

  list.measure(1, 2)
  list.resize(3)
  list.resize(10)
  list.measure(3, 5)

  t.strictEqual(list.find(3), 3)
  t.strictEqual(list.offset(4), 8)
  t.strictEqual(list.total, 20)
})

test('rounding never puts the average of empty rows below zero', (t) => {
  const list = new ListMetrics()

  list.resize(100)
  list.measure(0, 0)

  for (const [i, size] of [19.9, 48.1, 3.7, 49.7].entries()) list.measure(50 + i, size)

  // Taking the sizes off again leaves slightly less than nothing.
  list.resize(20)

  t.strictEqual(list.total, 0)
  t.strictEqual(list.find(5), 19)
})

test('an empty list finds its first item after a late measurement', (t) => {
  const list = new ListMetrics()

  list.resize(5)
  list.measure(0, 10)
  list.resize(0)

  // A row can report its size after the list was emptied.
  list.measure(2, 30)

  t.strictEqual(list.total, 0)
  t.strictEqual(list.find(-1), 0)
  t.strictEqual(list.find(0), 0)
  t.strictEqual(list.find(100), 0)
})
