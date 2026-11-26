const ASYNC_STORAGE = '@react-native-async-storage/async-storage'
const FAKE_URL = new URL('./fakes/asyncStorage.mjs', import.meta.url).href

export async function resolve(specifier, context, next) {
  if (specifier === ASYNC_STORAGE) return { url: FAKE_URL, shortCircuit: true, format: 'module' }
  try {
    return await next(specifier, context)
  } catch (err) {
    if (err.code === 'ERR_MODULE_NOT_FOUND' && (specifier.startsWith('.') || specifier.startsWith('/'))) {
      return next(specifier + '.js', context)
    }
    throw err
  }
}
