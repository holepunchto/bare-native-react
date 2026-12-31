const { createElement, Fragment, useMemo } = require('react')

const identify = require('./list-key')
const VirtualizedList = require('./virtualized-list')

// Section headers, items and footers share a single window.
module.exports = exports = function SectionList(props) {
  const {
    sections = [],
    renderItem = null,
    getItemLayout = null,
    renderSectionHeader = null,
    renderSectionFooter = null,
    keyExtractor = identify,
    ItemSeparatorComponent = null,
    SectionSeparatorComponent = null,
    ...rest
  } = props

  const data = useMemo(() => indexSections(sections), [sections])

  return createElement(VirtualizedList, {
    ...rest,
    data,

    getItem,

    getItemCount: (data) => data.length,

    getItemLayout:
      getItemLayout === null ? null : (data, index) => getItemLayout(flatten(data), index),

    keyExtractor: (entry) =>
      entry.kind === 'item'
        ? `${entry.key}:${(entry.section.keyExtractor || keyExtractor)(entry.item, entry.index)}`
        : entry.key,

    renderItem({ item: entry }) {
      const { section } = entry

      switch (entry.kind) {
        case 'header':
          return renderSectionHeader === null ? null : renderSectionHeader({ section })

        case 'footer':
          return join(
            renderSectionFooter === null ? null : renderSectionFooter({ section }),
            entry.last ? null : separator(SectionSeparatorComponent)
          )

        default: {
          const draw = section.renderItem || renderItem

          return join(
            draw === null ? null : draw({ item: entry.item, index: entry.index, section }),
            entry.last ? null : separator(ItemSeparatorComponent)
          )
        }
      }
    }
  })
}

function indexSections(sections) {
  const groups = []
  let length = 0

  for (let i = 0; i < sections.length; i++) {
    const section = sections[i]
    const key = section.key === undefined ? String(i) : String(section.key)
    const items = section.data || []

    groups.push({ section, key, items, start: length, last: i === sections.length - 1 })
    length += items.length + 2
  }

  return { groups, length, entries: null }
}

function getItem({ groups, entries }, index) {
  if (entries !== null) return entries[index]

  let low = 0
  let high = groups.length - 1

  // Find the last section starting at or before this row.
  while (low < high) {
    const middle = (low + high + 1) >> 1

    if (groups[middle].start <= index) low = middle
    else high = middle - 1
  }

  const group = groups[low]

  return entry(group, index - group.start)
}

// Only getItemLayout needs the whole array. Walk the sections in order once.
function flatten(data) {
  if (data.entries !== null) return data.entries

  const entries = new Array(data.length)

  for (const group of data.groups) {
    for (let i = 0; i < group.items.length + 2; i++) entries[group.start + i] = entry(group, i)
  }

  data.entries = entries

  return entries
}

function entry({ section, key, items, last }, offset) {
  if (offset === 0) return { kind: 'header', key: `${key}:header`, section }
  if (offset === items.length + 1) return { kind: 'footer', key: `${key}:footer`, section, last }

  const index = offset - 1

  return { kind: 'item', key, section, item: items[index], index, last: index === items.length - 1 }
}

function separator(Component) {
  return Component === null ? null : createElement(Component)
}

function join(content, trailing) {
  return trailing === null ? content : createElement(Fragment, null, content, trailing)
}
