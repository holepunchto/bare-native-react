const { test } = require('bare-tap')
const { createElement: h, createRef } = require('react')
const { Appearance, Dimensions, Keyboard } = require('bare-native')
const { Text, TextInput, View, useColorScheme, useKeyboard, useWindowDimensions } = require('..')
const { afterAnimationFrame, mount } = require('./helpers')

test('a component follows the color scheme as it changes', async (t) => {
  const texts = []

  function Scheme() {
    return h(Text, { ref: (node) => node && texts.push(node) }, useColorScheme())
  }

  await mount(t, h(Scheme))

  const text = texts[texts.length - 1]

  const other = Appearance.getColorScheme() === 'dark' ? 'light' : 'dark'

  t.teardown(() => Appearance.setColorScheme(null))

  Appearance.setColorScheme(other)

  for (let i = 0; i < 60 && text.text !== other; i++) await afterAnimationFrame()

  t.strictEqual(text.text, other)
})

test('a component is given the size of the window', async (t) => {
  let dimensions = null

  function Size() {
    dimensions = useWindowDimensions()

    return null
  }

  await mount(t, h(Size))

  t.deepStrictEqual(dimensions, Dimensions.get('window'))
})

test('a component is given the state of the keyboard', async (t) => {
  let keyboard = null

  function State() {
    keyboard = useKeyboard()

    return null
  }

  await mount(t, h(State))

  t.deepStrictEqual(keyboard, { height: Keyboard.height, visible: Keyboard.isVisible() })
})

// Only a phone or tablet shows a keyboard of its own.
test(
  'a component follows the keyboard as it shows',
  { skip: Bare.platform !== 'ios' && Bare.platform !== 'android' },
  async (t) => {
    const input = createRef()

    let keyboard = null

    function Form() {
      keyboard = useKeyboard()

      return h(View, null, h(TextInput, { ref: input }))
    }

    await mount(t, h(Form))

    t.teardown(() => input.current.blur())

    input.current.focus()

    for (let i = 0; i < 120 && !keyboard.visible; i++) await afterAnimationFrame()

    t.ok(keyboard.visible)
    t.ok(keyboard.height > 0)
  }
)
