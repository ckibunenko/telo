/** Oprema: nekoliko prostih oblika koji prate šake, kosti ili stoje u sobi. Sve ostalo je slaganje. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Kostur, V3 } from '../figura/Kostur'

type Strana = 'L' | 'D'

/** gde je predmet: između šaka, u jednoj šaci, na kosti (mere kao da figura stoji uspravno) ili u sobi */
export interface Mesto {
  ruke?: true
  ruka?: Strana
  kost?: string
  strana?: Strana
  p?: V3
  /** pravac x ose predmeta i približno „gore" */
  o?: V3
  g?: V3
  /** pomeri mesto ka ovoj tački sobe za toliko metara (spoj konopca i sajle) */
  ka?: V3
  za?: number
  /** osa predmeta gleda ka toj tački: tegovi na kosoj šipki */
  uzKa?: true
  /** pomeraj u sobi */
  pom?: V3
  /** osa predmeta je upravna i na šake i na dršku: tanjir koji se drži za ivice */
  preko?: true
  /** sredina između jastučića oba stopala, pomerena za toliko u sobi: kolica nožne prese */
  stopala?: V3
  /** osa poluge koju drži `ruka`: tada je p = [upolje, duž poluge od ose, upravno na nju] */
  osovina?: V3
  /** pravo iznad ili ispod šake, na ovoj visini: poluga koja se okreće oko uspravne ose */
  naVisini?: number
  /** toliko se digne (m) od početnog do krajnjeg položaja: tegovi mašine */
  dize?: number
}
export type Materijal = 'metal' | 'teg' | 'jastuk' | 'kamen' | 'guma' | 'drvo'
export type Predmet =
  | { t: 'sipka'; na: Mesto; d?: number; teg?: number; ez?: boolean }
  | { t: 'bucica'; na: Mesto; d?: number }
  | { t: 'ploca'; na: Mesto; r?: number; debljina?: number; mat?: Materijal }
  | { t: 'kutija'; na: Mesto; m: V3; mat?: Materijal; obla?: number }
  | { t: 'valjak'; na: Mesto; r: number; d: number; mat?: Materijal }
  | { t: 'lopta'; na: Mesto; r: number; mat?: Materijal }
  | { t: 'linija'; od: Mesto; do: Mesto; r?: number; mat?: Materijal }

/** brojevi u teksturi stanja, iza svih delova tela */
export const BROJ: Record<Materijal, number> = { metal: 240, teg: 241, jastuk: 242, kamen: 243, guma: 244, drvo: 245 }
export const VRSTA: Record<Materijal, number> = { metal: 7, teg: 7, jastuk: 8, kamen: 6, guma: 9, drvo: 10 }

// ------------------------------------------------------------------ oblici

type Deo3 = [THREE.BufferGeometry, Materijal]
const X = new THREE.Vector3(1, 0, 0)

function spoji(delovi: Deo3[]): THREE.BufferGeometry {
  const poz: number[] = []
  const nor: number[] = []
  const deo: number[] = []
  for (const [g0, mat] of delovi) {
    const g = g0.index ? g0.toNonIndexed() : g0
    poz.push(...(g.attributes.position.array as Float32Array))
    nor.push(...(g.attributes.normal.array as Float32Array))
    for (let i = 0; i < g.attributes.position.count; i++) deo.push(BROJ[mat])
  }
  const n = deo.length
  const o = new THREE.BufferGeometry()
  o.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3))
  o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  o.setAttribute('aDeo', new THREE.Float32BufferAttribute(deo, 1))
  o.setAttribute('aBoja', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 2 ? 1 : 0)), 4))
  o.setAttribute('aVlakno', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2))
  return o
}
const valjak = (r: number, d: number, x = 0, r2 = r) => new THREE.CylinderGeometry(r2, r, d, 28).rotateZ(-Math.PI / 2).translate(x, 0, 0)
/** tanjir tega: blago zaobljena ivica i udubljena sredina */
function tanjir(r: number, d: number, x = 0) {
  const p = [[0.026, d * 0.3], [r * 0.3, d * 0.5], [r * 0.36, d * 0.28], [r * 0.78, d * 0.28], [r * 0.84, d * 0.5], [r * 0.97, d * 0.5], [r, d * 0.36]]
  const tacke = [...p.map(([a, b]) => new THREE.Vector2(a, b)), ...p.reverse().map(([a, b]) => new THREE.Vector2(a, -b))]
  return new THREE.LatheGeometry(tacke.reverse(), 40).rotateZ(-Math.PI / 2).translate(x, 0, 0)
}
const oblaKutija = ([a, b, c]: V3, r: number) => new RoundedBoxGeometry(a, b, c, 4, Math.min(r, a / 2.05, b / 2.05, c / 2.05))

const ostava = new Map<string, THREE.BufferGeometry>()
function oblik(p: Predmet): THREE.BufferGeometry {
  const { na: _, od: __, do: ___, ...mere } = p as Record<string, unknown>
  const kljuc = JSON.stringify(mere)
  let g = ostava.get(kljuc)
  if (!g) ostava.set(kljuc, (g = napravi(p)))
  return g
}
function napravi(p: Predmet): THREE.BufferGeometry {
  switch (p.t) {
    case 'sipka': {
      const d = p.d ?? 1.72
      const r = p.teg ?? 0.2
      const x = d / 2 - 0.13
      const l: Deo3[] = [[valjak(0.0225, 0.17, x + 0.05), 'metal'], [valjak(0.0225, 0.17, -x - 0.05), 'metal'], [valjak(0.032, 0.02, x - 0.035), 'metal'], [valjak(0.032, 0.02, -x + 0.035), 'metal']]
      if (p.ez) {
        // izlomljena sredina: hvat je ukoso
        const t: [number, number][] = [[-x, 0], [-0.27, 0], [-0.2, 0.045], [-0.1, -0.012], [-0.045, 0.03], [0.045, 0.03], [0.1, -0.012], [0.2, 0.045], [0.27, 0], [x, 0]]
        for (let i = 1; i < t.length; i++) {
          const [a, b] = [new THREE.Vector3(...t[i - 1], 0), new THREE.Vector3(...t[i], 0)]
          const c = valjak(0.0135, a.distanceTo(b) + 0.008)
          c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(X, b.clone().sub(a).normalize()))
          c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0)
          l.push([c, 'metal'])
        }
      } else l.push([valjak(0.0135, d - 0.1), 'metal'])
      if (r > 0)
        for (const s of [-1, 1]) {
          l.push([tanjir(r, 0.042, s * (x + 0.001)), 'teg'])
          if (r > 0.12) l.push([tanjir(r * 0.8, 0.034, s * (x + 0.041)), 'teg'])
          l.push([valjak(0.034, 0.018, s * (x + 0.07)), 'metal'])
        }
      return spoji(l)
    }
    case 'bucica': {
      const d = p.d ?? 0.15
      const l: Deo3[] = [[valjak(0.0145, d), 'metal']]
      for (const s of [-1, 1]) {
        l.push([valjak(0.058, 0.03, s * (d / 2 + 0.012)), 'teg'], [valjak(0.066, 0.034, s * (d / 2 + 0.042)), 'teg'], [valjak(0.05, 0.02, s * (d / 2 + 0.068)), 'teg'])
      }
      return spoji(l)
    }
    case 'ploca':
      return spoji([[tanjir(p.r ?? 0.2, p.debljina ?? 0.04), p.mat ?? 'teg']])
    case 'kutija':
      return spoji([[oblaKutija(p.m, p.obla ?? 0.012), p.mat ?? 'metal']])
    case 'valjak':
      return spoji([[valjak(p.r, p.d), p.mat ?? 'metal']])
    case 'lopta':
      return spoji([[new THREE.SphereGeometry(p.r, 48, 32), p.mat ?? 'guma']])
    case 'linija':
      return spoji([[valjak(p.r ?? 0.004, 1), p.mat ?? 'metal']])
  }
}

// ------------------------------------------------------------------ mesto u trenutku

const Y = new THREE.Vector3(0, 1, 0)
/** zglob palca i prstiju, kao da figura stoji */
const JASTUCIC: V3 = [0.1, 0.018, 0.085]
function tacka(m: Mesto, k: Kostur): THREE.Vector3 {
  const c = osnovna(m, k)
  if (m.ka) c.addScaledVector(new THREE.Vector3(...m.ka).sub(c).normalize(), m.za ?? 0.1)
  return m.pom ? c.add(new THREE.Vector3(...m.pom)) : c
}
function osnovna(m: Mesto, k: Kostur): THREE.Vector3 {
  if (m.ruke) {
    const c = k.hvat.L.clone().add(k.hvat.D).multiplyScalar(0.5)
    if (m.p) c.add(pomak(m, k))
    return c
  }
  if (m.stopala) return k.naKosti('stopalo', 'L', JASTUCIC).add(k.naKosti('stopalo', 'D', JASTUCIC)).multiplyScalar(0.5).add(new THREE.Vector3(...m.stopala))
  if (m.osovina) {
    const [x, y, z] = m.p ?? [0, 0, 0]
    const e = duzPoluge(m, k)
    return new THREE.Vector3(m.osovina[0] + (m.ruka === 'D' ? -x : x), m.osovina[1], m.osovina[2]).addScaledVector(e, y).addScaledVector(X.clone().cross(e), z)
  }
  if (m.ruka) {
    const c = k.hvat[m.ruka].clone()
    if (m.naVisini) c.y = m.naVisini
    return m.p ? c.add(pomak(m, k)) : c
  }
  if (m.kost) return k.naKosti(m.kost, m.strana ?? 'L', m.p ?? [0, 0, 0])
  return new THREE.Vector3(...(m.p ?? [0, 0, 0]))
}
/** pravac poluge od ose ka šaci, u ravni napred-nazad */
const duzPoluge = (m: Mesto, k: Kostur) => k.hvat[m.ruka!].clone().sub(new THREE.Vector3(...m.osovina!)).setX(0).normalize()
/** odstupanje od hvata: x duž šipke, y od dlana ka prstima, z od dlana */
function pomak(m: Mesto, k: Kostur) {
  const [x, y, z] = m.p!
  const s = m.ruka ?? 'L'
  const o = osa(m, k)
  const l = k.naKosti('saka', s, [0.03, -1, 0.15], true).normalize()
  return o.clone().multiplyScalar(x).addScaledVector(l, y).addScaledVector(o.clone().cross(l), z)
}
function osa(m: Mesto, k: Kostur): THREE.Vector3 {
  if (m.uzKa) return new THREE.Vector3(...m.ka!).sub(osnovna(m, k)).normalize()
  if (m.preko) return k.hvat.L.clone().sub(k.hvat.D).cross(k.osaHvata.L).normalize()
  if (m.kost && m.o) return k.naKosti(m.kost, m.strana ?? 'L', m.o, true).normalize()
  if (m.o) return new THREE.Vector3(...m.o).normalize()
  if (m.osovina) return X.clone()
  if (m.ruke) return k.hvat.L.clone().sub(k.hvat.D).normalize()
  if (m.ruka) return k.osaHvata[m.ruka].clone().normalize()
  return X.clone()
}
function okvir(m: Mesto, k: Kostur, cilj: THREE.Matrix4) {
  const o = osa(m, k)
  const g = m.osovina ? duzPoluge(m, k) : m.g ? (m.kost ? k.naKosti(m.kost, m.strana ?? 'L', m.g, true) : new THREE.Vector3(...m.g)) : Math.abs(o.y) > 0.92 ? new THREE.Vector3(0, 0, 1) : Y.clone()
  const z = o.clone().cross(g).normalize()
  return cilj.makeBasis(o, z.clone().cross(o), z).setPosition(tacka(m, k))
}

export class Oprema {
  readonly grupa = new THREE.Group()
  private stvari: { p: Predmet; m: THREE.Mesh }[] = []

  constructor(predmeti: Predmet[], mat: THREE.Material) {
    for (const p of predmeti) {
      const m = new THREE.Mesh(oblik(p), mat)
      m.matrixAutoUpdate = false
      m.frustumCulled = false
      this.grupa.add(m)
      this.stvari.push({ p, m })
    }
  }

  /** t = mesto u pokretu, 0-1 */
  osvezi(k: Kostur, t = 0) {
    const visina = (m: Mesto) => (m.dize ?? 0) * t
    for (const { p, m } of this.stvari) {
      if (p.t === 'linija') {
        const a = tacka(p.od, k)
        const b = tacka(p.do, k)
        a.y += visina(p.od)
        b.y += visina(p.do)
        const d = b.clone().sub(a)
        const q = new THREE.Quaternion().setFromUnitVectors(X, d.clone().normalize())
        m.matrix.compose(a.add(b).multiplyScalar(0.5), q, new THREE.Vector3(d.length(), 1, 1))
      } else {
        okvir(p.na, k, m.matrix)
        m.matrix.elements[13] += visina(p.na)
      }
      m.matrixWorldNeedsUpdate = true
    }
  }

  /** gabarit, za kadar i postolje; dugačka šipka ne sme da odgurne figuru u daljinu */
  granice(samoPod = false, samo?: Predmet['t']) {
    const b = new THREE.Box3()
    for (const { p, m } of this.stvari) {
      if (samo && p.t !== samo) continue
      m.geometry.computeBoundingBox()
      const k = m.geometry.boundingBox!.clone().applyMatrix4(m.matrix)
      if (samoPod && k.min.y > 0.06) continue
      if (!samoPod && p.t === 'linija') continue
      b.union(k)
    }
    return b
  }
}
