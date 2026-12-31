const { test } = require('bare-tap')
const { createElement: h, createRef } = require('react')
const render = require('..')
const { afterAnimationFrame, mount, near, update } = require('./helpers')

const { FlatList, View } = render

// Taller than the window on every platform.
const ROWS = 40
const ROW = 50

function rows(count, from = 0) {
  return Array.from({ length: count }, (_, i) => ({ id: String(from + i) }))
}

function list(data, props = {}) {
  const nodes = new Map()

  const element = h(
    View,
    { style: { flex: 1 } },
    h(FlatList, {
      data,
      inverted: true,
      style: { flex: 1 },
      renderItem: ({ item }) =>
        h(View, {
          ref: (node) => {
            if (node !== null) nodes.set(item.id, node)
          },
          style: { height: ROW }
        }),
      ...props
    })
  )

  return { element, nodes }
}

// Rendering what a scroll brings into view takes a commit and a layout pass.
async function settle(done) {
  for (let i = 0; i < 10 && !done(); i++) await afterAnimationFrame()
}

function bottom(node) {
  const { y, height } = node.measureInWindow()

  return { bottom: y + height }
}

test('an inverted list starts with its first item at the bottom', async (t) => {
  const { element, nodes } = list(rows(ROWS))

  const window = await mount(t, element)

  near(t, bottom(nodes.get('0')), { bottom: window.size.height }, 'the first item')
  near(t, bottom(nodes.get('1')), { bottom: window.size.height - ROW }, 'with the next above it')
})

test('an inverted list at its first item shows a new first item', async (t) => {
  const data = rows(ROWS)
  const ref = createRef()

  const window = await mount(t, list(data, { ref }).element)

  const next = list([{ id: 'new' }, ...data], { ref })

  await update(next.element)
  await settle(() => next.nodes.has('new'))
  await afterAnimationFrame()

  near(t, bottom(next.nodes.get('new')), { bottom: window.size.height })
  t.strictEqual(ref.current.view.contentOffset.y, 0, 'at an offset of zero')
})

test('an inverted list scrolled to its end shows its last item at the top and reaches the end', async (t) => {
  const ref = createRef()
  const reached = []

  const { element, nodes } = list(rows(ROWS), {
    ref,
    onEndReached: (info) => reached.push(info)
  })

  await mount(t, element)

  t.strictEqual(reached.length, 0, 'not at the start')

  ref.current.scrollToEnd()

  const last = String(ROWS - 1)

  await settle(() => nodes.has(last) && reached.length > 0)

  near(t, { y: nodes.get(last).measureInWindow().y }, { y: 0 }, 'the last item at the top')
  t.strictEqual(reached.length, 1, 'reaching the end once')
})

test('scrolling an inverted list to an item puts the item at the bottom', async (t) => {
  const ref = createRef()

  const { element, nodes } = list(rows(ROWS), { ref })

  const window = await mount(t, element)

  ref.current.scrollToIndex(20)

  await settle(() => nodes.has('20'))
  await afterAnimationFrame()

  near(t, bottom(nodes.get('20')), { bottom: window.size.height })
})

test('an inverted list scrolled away from its first item keeps what it shows as a new first item arrives', async (t) => {
  const data = rows(ROWS)
  const ref = createRef()

  const first = list(data, { ref })

  await mount(t, first.element)

  ref.current.scrollToOffset(100)

  await afterAnimationFrame()

  const before = bottom(first.nodes.get('5'))

  const next = list([{ id: 'new' }, ...data], { ref })

  await update(next.element)
  await settle(() => next.nodes.has('new'))
  await afterAnimationFrame()

  near(t, bottom(next.nodes.get('5')), before)
})

test('a custom layout follows changing row heights as the list shrinks and grows', async (t) => {
  const ref = createRef()

  function sized(count, height) {
    return h(FlatList, {
      ref,
      style: { height: 200 },
      data: Array.from({ length: count }, (_, i) => height + (i % 2) * 10),
      getItemLayout: (data, index) => ({ length: data[index] }),
      renderItem: ({ item }) => h(View, { style: { height: item } })
    })
  }

  await mount(t, sized(40, 50))

  const content = ref.current.view.content

  near(t, content.measure(), { height: 2200 })

  await update(sized(20, 40))
  await settle(() => content.measure().height === 900)

  near(t, content.measure(), { height: 900 })

  await update(sized(60, 30))
  await settle(() => content.measure().height === 2100)

  near(t, content.measure(), { height: 2100 })
})
