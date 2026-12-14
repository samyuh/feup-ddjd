import * as T from 'three'
const loader = new T.TextureLoader()
export async function maps(...names) {
  return Promise.all(
    names.map(async (name) => {
      const texture = await loader.loadAsync('/maps/' + name + '.webp')
      texture.colorSpace = T.SRGBColorSpace
      return texture
    }),
  )
}
