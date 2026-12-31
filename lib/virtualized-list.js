const {
  createElement,
  isValidElement,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} = require('react')

const ListMetrics = require('./list-metrics')

module.exports = exports = function VirtualizedList(props) {
  const {
    data,
    getItem,
    getItemCount,
    getItemLayout = null,
    renderItem,
    keyExtractor,
    horizontal = false,
    inverted = false,
    initialNumToRender = 10,
    windowSize = 3,
    onEndReached = null,
    onEndReachedThreshold = 0.5,
    ListHeaderComponent = null,
    ListFooterComponent = null,
    ListEmptyComponent = null,
    ItemSeparatorComponent = null,
    style = null,
    contentStyle = null,
    onScroll = null,
    onLayout = null,
    ref = null
  } = props

  const count = getItemCount(data)

  const view = useRef(null)
  const metrics = useRef(null)
  const position = useRef(0)
  const viewport = useRef(0)
  const placed = useRef(null)
  const length = useRef(0)
  const reached = useRef(false)
  const pending = useRef(false)
  const updated = useRef(null)

  if (metrics.current === null) metrics.current = new ListMetrics()

  const list = metrics.current
  const [range, setRange] = useState({ first: 0, last: Math.min(initialNumToRender, count) })

  if (list.resize(count) && getItemLayout !== null) {
    for (let i = 0; i < count; i++) list.measure(i, getItemLayout(data, i).length)
  }

  // Returning the previous range skips the render while scrolling within it.
  function update(changed = false) {
    const next = visible()

    setRange((prev) =>
      changed === false && prev.first === next.first && prev.last === next.last ? prev : next
    )

    if (onEndReached !== null) end()
  }

  function visible() {
    if (list.measured === 0) return { first: 0, last: Math.min(initialNumToRender, count) }

    const overscan = ((Math.max(windowSize, 1) - 1) / 2) * viewport.current
    const start = position.current - origin()

    return {
      first: list.find(start - overscan),
      last: Math.min(list.find(start + viewport.current + overscan) + 1, count)
    }
  }

  function end() {
    if (viewport.current === 0 || (count > 0 && list.measured === 0)) return

    const distanceFromEnd = list.total - (position.current - origin()) - viewport.current

    if (distanceFromEnd > onEndReachedThreshold * viewport.current) {
      reached.current = false
      return
    }

    if (reached.current) return

    reached.current = true

    onEndReached({ distanceFromEnd })
  }

  // Where the items start in the content, measured from the end when inverted, as
  // the scroll view then measures its offset from there.
  function origin() {
    const frame = placed.current

    if (frame === null) return 0

    const start = horizontal ? frame.x : frame.y

    if (inverted === false) return start

    return length.current - start - (horizontal ? frame.width : frame.height)
  }

  function measure(index, frame) {
    if (!list.measure(index, horizontal ? frame.width : frame.height)) return
    if (pending.current) return

    // Wait for the other cells before testing whether we reached the end.
    pending.current = true

    queueMicrotask(() => {
      pending.current = false
      if (view.current !== null) updated.current(true)
    })
  }

  // Appending moves the end without causing a scroll or layout event.
  useEffect(() => {
    update(true)
  }, [count])

  updated.current = update

  // Measured from the end, the items also move as the content around them
  // grows, such as the header.
  useLayoutEffect(() => {
    if (inverted === false) return

    const content = view.current.content

    function onlayout(frame) {
      length.current = horizontal ? frame.width : frame.height

      updated.current()
    }

    content.on('layout', onlayout)

    return () => content.off('layout', onlayout)
  }, [inverted, horizontal])

  useImperativeHandle(ref, () => {
    function scrollToOffset(offset) {
      view.current.contentOffset = horizontal ? { x: offset } : { y: offset }
    }

    return {
      scrollToOffset,

      scrollToIndex(index) {
        scrollToOffset(origin() + list.offset(index))
      },

      scrollToEnd() {
        scrollToOffset(origin() + Math.max(list.total - viewport.current, 0))
      },

      get view() {
        return view.current
      }
    }
  }, [horizontal, inverted])

  // Inverted, the items are laid out from the end, with a separator on the far
  // side of its item.
  const direction = inverted ? (horizontal ? 'row-reverse' : 'column-reverse') : null

  const first = Math.min(range.first, count)
  const last = Math.min(range.last, count)

  const items = useMemo(() => {
    const cells = []

    for (let i = first; i < last; i++) {
      const item = getItem(data, i)
      const cell = { key: keyExtractor(item, i) }

      if (direction !== null) cell.style = { flexDirection: direction }
      if (getItemLayout === null) cell.onLayout = (frame) => measure(i, frame)

      const content = renderItem({ item, index: i })
      const separator =
        ItemSeparatorComponent !== null && i < count - 1
          ? createElement(ItemSeparatorComponent, {
              leadingItem: item,
              trailingItem: getItem(data, i + 1)
            })
          : null

      cells.push(createElement('view', cell, content, separator))
    }

    return cells
  }, [props, first, last, count])

  const axis = horizontal ? 'width' : 'height'

  // A box of their own keeps the measured offsets independent of the header
  // and of the caller's content style.
  const region = createElement(
    'view',
    {
      style: { flexDirection: direction || (horizontal ? 'row' : 'column') },
      onLayout(frame) {
        placed.current = frame

        update()
      }
    },
    count === 0
      ? element(ListEmptyComponent)
      : [
          createElement('view', { key: 'leading', style: { [axis]: list.offset(first) } }),
          ...items,
          createElement('view', {
            key: 'trailing',
            style: { [axis]: Math.max(list.total - list.offset(last), 0) }
          })
        ]
  )

  const header = element(ListHeaderComponent)
  const footer = element(ListFooterComponent)

  return createElement(
    'scroll-view',
    {
      ref: view,
      style,
      contentStyle,
      horizontal,
      scrollOrigin: inverted ? 'end' : 'start',

      onLayout(frame) {
        viewport.current = horizontal ? frame.width : frame.height

        update()

        if (onLayout !== null) onLayout(frame)
      },

      onScroll(point) {
        position.current = horizontal ? point.x : point.y

        update()

        if (onScroll !== null) onScroll(point)
      }
    },
    inverted ? footer : header,
    region,
    inverted ? header : footer
  )
}

function element(Component) {
  if (Component === null || Component === undefined) return null

  return isValidElement(Component) ? Component : createElement(Component)
}
