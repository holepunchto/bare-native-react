const { test } = require('bare-tap')
const { createElement: h, createRef } = require('react')
const { SectionList, Text, View } = require('..')
const { afterAnimationFrame, mount, update } = require('./helpers')

test('a section only reads a distant item when it enters the window', async (t) => {
  const ref = createRef()
  const data = Array.from({ length: 1000 }, (_, i) => i)
  let reads = 0

  Object.defineProperty(data, 999, {
    get() {
      reads++
      return 999
    }
  })

  const seen = new Set()

  await mount(
    t,
    h(SectionList, {
      ref,
      sections: [{ data }],
      style: { height: 200 },
      renderItem({ item }) {
        seen.add(item)
        return h(View, { style: { height: 50 } })
      }
    })
  )

  t.ok(seen.has(0))
  t.strictEqual(reads, 0)

  ref.current.scrollToEnd()

  for (let i = 0; i < 10 && !seen.has(999); i++) await afterAnimationFrame()

  t.ok(seen.has(999))
  t.ok(reads > 0)
})

test('section headers, items and footers share the window across empty sections', async (t) => {
  const rows = new Map()
  const sections = [
    { key: 'a', data: ['x', 'y'] },
    { key: 'b' },
    { key: 'c', data: ['z'], renderItem: ({ item }) => row(item) }
  ]

  function row(key) {
    return h(View, {
      ref: (node) => rows.set(key, node),
      style: { height: 10 }
    })
  }

  await mount(
    t,
    h(SectionList, {
      sections,
      renderSectionHeader: ({ section }) => row(section.key),
      renderItem: ({ item, index, section }) => row(section.key + item + index),
      renderSectionFooter: ({ section }) => row(section.key + ' end'),
      ItemSeparatorComponent: () => h(View, { style: { height: 4 } }),
      SectionSeparatorComponent: () => h(View, { style: { height: 6 } })
    })
  )

  const order = ['a', 'ax0', 'ay1', 'a end', 'b', 'b end', 'c', 'z', 'c end']

  t.deepStrictEqual(
    order.map((key) => rows.get(key).parent.measure().y),
    [0, 10, 24, 34, 50, 60, 76, 86, 96]
  )
})

test('getItemLayout is given the flat array of section entries', async (t) => {
  const section = { key: 'a', data: ['x'] }
  let entries

  function row() {
    return h(View, { style: { height: 10 } })
  }

  await mount(
    t,
    h(SectionList, {
      sections: [section],
      style: { height: 100 },
      renderItem: row,
      renderSectionHeader: row,
      renderSectionFooter: row,
      getItemLayout(data) {
        entries = data
        return { length: 10 }
      }
    })
  )

  t.deepStrictEqual(entries, [
    { kind: 'header', key: 'a:header', section },
    { kind: 'item', key: 'a', section, item: 'x', index: 0, last: true },
    { kind: 'footer', key: 'a:footer', section, last: true }
  ])
})

test('an empty header does not put a long section at its end', async (t) => {
  const reached = []
  const ref = createRef()
  const data = Array.from({ length: 100 }, (_, i) => i)

  await mount(
    t,
    h(SectionList, {
      ref,
      sections: [{ data }],
      style: { height: 200 },
      renderItem: () => h(View, { style: { height: 50 } }),
      onEndReached: (info) => reached.push(info)
    })
  )

  t.strictEqual(reached.length, 0)

  ref.current.scrollToEnd()

  for (let i = 0; i < 10 && reached.length === 0; i++) await afterAnimationFrame()

  t.strictEqual(reached.length, 1)
})

test('a same-size update only reads visible items with a custom layout', async (t) => {
  const first = createRef()
  let reads = 0
  const data = Array.from({ length: 100 }, (_, i) => i)
  const next = data.slice()

  next[0] = 123

  Object.defineProperty(next, 99, {
    get() {
      reads++
      return 99
    }
  })

  function list(items) {
    return h(SectionList, {
      sections: [{ data: items }],
      style: { height: 200 },
      getItemLayout: (entries, index) => ({ length: entries[index].kind === 'item' ? 50 : 0 }),
      renderItem: ({ item, index }) =>
        h(Text, { ref: index === 0 ? first : null, style: { height: 50 } }, String(item))
    })
  }

  await mount(t, list(data))

  const node = first.current

  t.strictEqual(node.text, '0')

  await update(list(next))

  t.strictEqual(first.current, node)
  t.strictEqual(node.text, '123')
  t.strictEqual(reads, 0)
})
