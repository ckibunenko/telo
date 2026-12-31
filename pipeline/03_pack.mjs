// Korak 3: model.bin + model.json -> komprimovan glTF (.glb) i spisak delova za aplikaciju.
// node pipeline/03_pack.mjs ulaz_dir izlaz.glb [delovi.json]
import { readFileSync, writeFileSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { quantize, reorder } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const [dir, out, partsOut] = process.argv.slice(2)
const meta = JSON.parse(readFileSync(`${dir}/model.json`, 'utf8'))
const bin = readFileSync(`${dir}/model.bin`)
const view = (Type, [o, n]) => new Type(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n))

await MeshoptEncoder.ready
const doc = new Document()
doc.createBuffer()
const buffer = doc.getRoot().listBuffers()[0]
const scene = doc.createScene('telo')
const acc = (type, array, normalized = false) =>
  doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer)
// leva i desna strana pokazuju na iste podatke za vlakna i trouglove
const kes = new Map()
const deljeno = (opseg, napravi) => {
  const k = opseg.join()
  if (!kes.has(k)) kes.set(k, napravi())
  return kes.get(k)
}

for (const m of meta.meshes) {
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', acc('VEC3', view(Float32Array, m.position)))
    .setAttribute('NORMAL', acc('VEC3', view(Float32Array, m.normal)))
    .setAttribute('COLOR_0', acc('VEC4', view(Uint8Array, m.color), true))
    .setIndices(deljeno(m.index, () => acc('SCALAR', view(Uint32Array, m.index))))
  if (m.uv) prim.setAttribute('TEXCOORD_0', deljeno(m.uv, () => acc('VEC2', view(Float32Array, m.uv))))
  // kosti i težine za kretanje; obične oznake jer ovo nije glTF skelet
  prim.setAttribute('_KOSTI', deljeno(m.kosti, () => acc('VEC4', view(Uint8Array, m.kosti))))
  prim.setAttribute('_TEZINE', deljeno(m.tezine, () => acc('VEC4', view(Uint8Array, m.tezine), true)))
  if (m.gid) {
    // broj dela kao 16-bitna koordinata: celi brojevi preživljavaju kompresiju bez gubitka
    prim.setAttribute('TEXCOORD_1', deljeno(m.gid, () => {
      const g = view(Float32Array, m.gid)
      const uv1 = new Uint16Array(g.length * 2)
      for (let i = 0; i < g.length; i++) uv1[i * 2] = g[i] * 64
      return acc('VEC2', uv1, true)
    }))
  }
  const node = doc.createNode(m.name).setMesh(doc.createMesh(m.name).addPrimitive(prim))
  node.setExtras({ layer: m.layer, side: m.side })
  scene.addChild(node)
}

await doc.transform(
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 16, quantizeColor: 8, pattern: /^(POSITION|NORMAL|TEXCOORD_0)$/ }),
)
doc.createExtension(KHRMeshQuantization).setRequired(true)
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: 'filter' })
const io = new NodeIO()
  .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const glb = await io.writeBinary(doc)
writeFileSync(out, glb)
if (partsOut) writeFileSync(partsOut, JSON.stringify({ phaseMax: meta.phaseMax, kostur: meta.kostur, parts: meta.parts }))
console.log(out, (glb.byteLength / 1e6).toFixed(2), 'MB')
