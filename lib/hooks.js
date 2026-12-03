const { useSyncExternalStore } = require('react')
const { Appearance, Dimensions, Keyboard } = require('bare-native')

exports.useColorScheme = hook(Appearance, () => Appearance.getColorScheme())

exports.useWindowDimensions = hook(Dimensions, () => Dimensions.get('window'))

exports.useKeyboard = hook(Keyboard, () => ({
  height: Keyboard.height,
  visible: Keyboard.isVisible()
}))

// A hook that reads a value from `emitter` and renders again when it changes.
// React compares snapshots by identity, so a value that reads the same as the
// last one is returned as that one.
function hook(emitter, read) {
  let last

  const subscribe = (onchange) => {
    emitter.on('change', onchange)

    return () => emitter.off('change', onchange)
  }

  const snapshot = () => {
    const value = read()

    if (!same(value, last)) last = value

    return last
  }

  return function () {
    return useSyncExternalStore(subscribe, snapshot)
  }
}

function same(a, b) {
  if (a === b) return true

  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false

  const keys = Object.keys(a)

  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key])
}
