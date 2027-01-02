/**
 * Figura: samostalan 3D modul (bez React-a), da može da se ugradi i u drugu aplikaciju.
 *
 *   const f = new Figura(canvas); await f.ucitaj('/model/telo.glb', '/model/delovi.json')
 *   f.postaviAktivnost({ pec_sternalni: 1, triceps_duga: 0.6 })
 *   f.izvodi(izvedba('Dumbbell Curl')); f.pusti(true)
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { Izvedba } from '../vezbe/gradja'
import { BROJ, Oprema, VRSTA, type Materijal } from '../vezbe/oprema'
import { Ostrina } from './Ostrina'
import { Kostur, type KosturPodaci, type Reseno, type V3 } from './Kostur'
import { MIRAN_DAH, Tok } from './Tok'
import { FRAG, FRAG_ID, FRAG_SLIKA, KUGLE, VERT, VERT_KVAD } from './shaderi'

export interface Deo {
  gid: number
  id: string
  sr: string
  la: string
  region: string
  kind: string
  kindCode: number
  layer: number
  /** površinski, ali leži ispod drugih: vidi se i kad se skine prvi sloj */
  iSrednji?: boolean
  sides: string
  anchors: number[][]
  box: number[][]
}

/** jačina 0-1 po id-ju mišića */
export type Aktivnost = Record<string, number>
export type Pogled = 'spreda' | 'otpozadi' | 'levo' | 'desno'

/** tačka na površini tela (položaj i normala u prostoru modela) */
export interface Sidro {
  deo: Deo
  p: [number, number, number]
  n: [number, number, number]
  /** četiri kosti i njihove težine, da tačka prati telo u pokretu */
  k: number[]
  w: number[]
}
export interface Margine {
  levo: number
  desno: number
  gore: number
  dole: number
  /** mesto za natpise sa svake strane kad model izvodi vežbu */
  natpisi: number
}

const N = 256
/** kosti koje na površini vire samo uz ivice: bleđe, da ne odvlače pažnju od mišića */
const BLEDE = new Set(['lopatica', 'rebra', 'grudni_prsljenovi', 'slabinski_prsljenovi', 'butna_kost'])
/** vajana šaka: vidi se samo u vežbama i nije mišić koji se bira */
export const SAKA = 'saka_mermer'
/** površinski mišići bez pokrova: kad se zgrče, vidno se zaoble; ostali bi probili fasciju ili tetivu preko sebe */
const ZAOBLI_SE = /^(biceps_(duga|kratka)|triceps_|deltoid_|pec_(klavikularni|sternalni|abdominalni)|gastroknemius_|rectus_femoris|brachioradialis)/
const LOBANJA = new Set(['lobanja', 'donja_vilica', 'zubi', 'hrskavice_grkljana', 'digastricus', 'mylohyoideus', 'geniohyoideus', 'stylohyoideus', 'podjezicna_kost'])
const SREDINA = new THREE.Vector3(0, 0.825, 0)
const UGAO: Record<Pogled, number> = { spreda: 0, desno: -90, otpozadi: 180, levo: 90 }

export class Figura {
  readonly delovi: Deo[] = []
  readonly poId = new Map<string, Deo[]>()
  /** posle svakog crtanja; sveze = upravo je osvežena provera vidljivosti */
  naPromenu?: (sveze: boolean) => void
  naNadletanje?: (d: Deo | null, x: number, y: number) => void
  naKlik?: (d: Deo | null) => void
  /** korisnik je sam počeo da okreće telo */
  naOkretanje?: () => void
  /** mesto u pokretu, 0-1, dok model izvodi vežbu */
  naFazu?: (t: number) => void
  pulsira = true

  private r: THREE.WebGLRenderer
  private scena = new THREE.Scene()
  private kamera = new THREE.PerspectiveCamera(24, 1, 0.1, 30)
  private kontrole: OrbitControls
  private stanje = new Float32Array(N * 2 * 4)
  private cilj = new Float32Array(N * 4)
  private texStanje: THREE.DataTexture
  private mat: THREE.ShaderMaterial
  private matId: THREE.ShaderMaterial
  private matSlika: THREE.ShaderMaterial
  private matOprema: THREE.ShaderMaterial
  private matOpremaId: THREE.ShaderMaterial
  private kvad: THREE.Mesh
  private kvadScena = new THREE.Scene()
  private kvadKam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private rtBoja!: THREE.WebGLRenderTarget
  private rtId!: THREE.WebGLRenderTarget
  private rtMali = new THREE.WebGLRenderTarget(16, 16, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  private mali = new Uint8Array(0)
  private maliSvez = false
  private slojevi = new Map<number, THREE.Object3D[]>()
  private sloj = 1
  private aktivnost: Aktivnost = {}
  private izabrano: string | null = null
  private nadletano: string[] = []
  private prljavo = true
  private raf = 0
  private proslo = 0
  private kameraCilj: { poz: THREE.Vector3; meta: THREE.Vector3 } | null = null
  private miran = 0
  private w = 1
  private h = 1
  private pratilac: ResizeObserver
  /** oštrina platna u ovom trenutku */
  private dpr = 0
  private ostrina: Ostrina
  private readonly dodir = matchMedia('(pointer: coarse)').matches
  /** panel prekriva telo: pokret čeka, da ne troši bateriju */
  zaklonjen = false
  private margine: Margine = { levo: 0, desno: 0, gore: 0, dole: 0, natpisi: 0 }
  private pulsDo = 0
  private pogled: Pogled | null = 'spreda'
  kostur!: Kostur
  private texKosti!: THREE.DataTexture
  private uKosti = { uKosti: { value: null as THREE.Texture | null }, uPokret: { value: 0 }, uKostiju: { value: new THREE.Vector3() } }

  /** kosti šake u spisku (palac od-do, prsti i šaka od-do); -1 = kosti i tetive šake odvojeno */
  private uSaka = { value: new THREE.Vector4(-1, 0, 0, 0) }
  private uRucje = { value: new THREE.Vector4() }
  private kostiSake = new THREE.Vector4()

  constructor(private platno: HTMLCanvasElement, opcije: { dpr?: number } = {}) {
    // tanki potezi vlakana traže bar 1,5 tačaka po pikselu i na običnim ekranima
    this.ostrina = new Ostrina(opcije.dpr ?? Math.min(Math.max(window.devicePixelRatio || 1, 1.5), this.dodir ? 2.5 : 2), this.dodir ? 1.25 : 1)
    this.r = new THREE.WebGLRenderer({ canvas: platno, antialias: false, powerPreference: 'high-performance' })
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace
    this.r.setPixelRatio(1)
    this.r.autoClear = false
    this.texStanje = new THREE.DataTexture(this.stanje, N, 2, THREE.RGBAFormat, THREE.FloatType)
    this.texStanje.needsUpdate = true
    const zajednicko = {
      uStanje: { value: this.texStanje },
      uPuls: { value: 0 },
      uFazaMax: { value: 1 },
      uMiruje: { value: -1 },
      uDah: { value: 0 },
      uStegnuto: { value: 0 },
      ...this.uKosti,
      uSaka: this.uSaka,
      uRucje: this.uRucje,
    }
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        ...zajednicko,
        uOgoljeno: { value: 0 },
        uSvetlo: { value: new THREE.Vector3(-0.42, 0.62, 0.68).normalize() },
        uMermerSve: { value: 0 },
        uKugle: { value: Array.from({ length: KUGLE }, () => new THREE.Vector4(0, -9, 0, 0.01)) },
        uImaKugle: { value: 0 },
      },
    })
    this.matId = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG_ID,
      side: THREE.DoubleSide,
      uniforms: zajednicko,
    })
    // oprema: isti crtež, bez savijanja po kostima
    const miruje = { ...this.uKosti, uPokret: { value: 0 } }
    this.matOprema = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...this.mat.uniforms, ...miruje, uOgoljeno: { value: 0 }, uImaKugle: { value: 1 } } })
    this.matOpremaId = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG_ID, side: THREE.DoubleSide, uniforms: { ...zajednicko, ...miruje } })
    for (const [m, i] of Object.entries(BROJ)) {
      this.stanje[(N + i) * 4] = VRSTA[m as Materijal]
      this.stanje[i * 4 + 2] = this.cilj[i * 4 + 2] = 1
      this.stanje[i * 4 + 3] = this.cilj[i * 4 + 3] = 0.6
    }
    this.matSlika = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT_KVAD,
      fragmentShader: FRAG_SLIKA,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tBoja: { value: null },
        tId: { value: null },
        tDubina: { value: null },
        uStanje: { value: this.texStanje },
        uPx: { value: new THREE.Vector2() },
        uBlizu: { value: 0.1 },
        uDaleko: { value: 30 },
        uDebljina: { value: 1 },
        uRucje: this.uRucje,
        uPapir: { value: new THREE.Color().setRGB(0.905, 0.895, 0.872) },
      },
    })
    this.kvad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.matSlika)
    this.kvadScena.add(this.kvad)

    this.kontrole = new OrbitControls(this.kamera, platno)
    this.kontrole.enableDamping = true
    this.kontrole.dampingFactor = 0.09
    this.kontrole.minDistance = 0.7
    this.kontrole.maxDistance = 9
    this.kontrole.minPolarAngle = 0.25
    this.kontrole.maxPolarAngle = Math.PI - 0.55
    // približava se mestu pod mišem ili prstima, ne sredini tela
    this.kontrole.zoomToCursor = true
    this.klizanje()
    this.kontrole.addEventListener('change', () => {
      this.kameraIde = true
      this.prljavo = true
      this.miran = 0
      this.maliSvez = false
    })
    this.kontrole.addEventListener('start', () => {
      this.kameraCilj = null
      this.pogled = null
      this.ugaoVezbe = null
      this.naOkretanje?.()
    })
    platno.addEventListener('webglcontextlost', (e) => e.preventDefault())
    platno.addEventListener('webglcontextrestored', () => (this.prljavo = true))

    platno.addEventListener('pointermove', this.naPokret)
    platno.addEventListener('pointerleave', () => this.naNadletanje?.(null, 0, 0))
    platno.addEventListener('pointerdown', (e) => {
      this.dole = [e.clientX, e.clientY]
      this.prsti.add(e.pointerId)
      if (this.prsti.size > 1) this.visePrstiju = true
    })
    platno.addEventListener('pointerup', this.naPustanje)
    platno.addEventListener('pointercancel', (e) => this.digni(e))

    this.pratilac = new ResizeObserver(() => this.velicina())
    this.pratilac.observe(platno.parentElement ?? platno)
    this.velicina()
    this.uKadar('spreda', true)
  }

  async ucitaj(urlModel: string, urlDelovi: string, napredak?: (p: number) => void) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [gltf, meta] = await Promise.all([
      loader.loadAsync(urlModel, (e) => napredak?.(e.total ? e.loaded / e.total : 0)),
      fetch(urlDelovi).then((o) => o.json() as Promise<{ phaseMax: number; kostur: KosturPodaci; parts: Deo[] }>),
    ])
    this.mat.uniforms.uFazaMax.value = meta.phaseMax
    this.kostur = new Kostur(meta.kostur)
    this.texKosti = new THREE.DataTexture(this.kostur.tekseli, this.kostur.broj * 2, 2, THREE.RGBAFormat, THREE.FloatType)
    this.texKosti.needsUpdate = true
    this.uKosti.uKosti.value = this.texKosti
    this.uKosti.uKostiju.value.set(meta.kostur.sredina, meta.kostur.kosti.length - meta.kostur.sredina, 0)
    const kost = (ime: string) => meta.kostur.kosti.indexOf(ime)
    this.kostiSake.set(kost('palac0'), kost('palac2'), kost('prst10'), kost('saka'))
    this.uRucje.value.set(kost('lakatna'), kost('zbica'), meta.kostur.zglobovi.saka[1] + 0.034, meta.parts.find((d) => d.id === SAKA)?.gid ?? -1)
    for (const d of meta.parts) {
      this.delovi.push(d)
      if (!this.poId.has(d.id)) this.poId.set(d.id, [])
      this.poId.get(d.id)!.push(d)
      this.stanje[(N + d.gid) * 4] = d.kindCode + (ZAOBLI_SE.test(d.id) ? 0.25 : 0)
      this.stanje[(N + d.gid) * 4 + 1] = 0.5
      this.stanje[(N + d.gid) * 4 + 2] = BLEDE.has(d.id) ? 0.8 : 0
      this.stanje[(N + d.gid) * 4 + 3] = d.sides.includes('L') ? 1 : 0 // razdvaja levu i desnu konturu
    }
    gltf.scene.updateMatrixWorld(true)
    const cvorovi: THREE.Mesh[] = []
    gltf.scene.traverse((o) => (o as THREE.Mesh).isMesh && cvorovi.push(o as THREE.Mesh))
    for (const m of cvorovi) {
      const { layer, side } = this.podaciCvora(m)
      const g = this.prevedi(m.geometry, side === 'D')
      const grupa = new THREE.Group()
      const mreza = new THREE.Mesh(g, this.mat)
      mreza.matrixAutoUpdate = false
      // desna strana je zapisana u ogledalu, da deli trouglove i vlakna sa levom
      if (side === 'D') mreza.matrix.makeScale(-1, 1, 1)
      mreza.matrix.multiply(m.matrixWorld)
      mreza.frustumCulled = false
      grupa.add(mreza)
      this.scena.add(grupa)
      if (!this.slojevi.has(layer)) this.slojevi.set(layer, [])
      this.slojevi.get(layer)!.push(grupa)
    }
    this.scena.updateMatrixWorld(true)
    this.izracunajCilj()
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) this.stanje[i * 4 + k] = this.cilj[i * 4 + k]
    this.texStanje.needsUpdate = true
    this.prljavo = true
    this.petlja(performance.now())
  }

  private podaciCvora(m: THREE.Object3D): { layer: number; side: string } {
    let o: THREE.Object3D | null = m
    while (o) {
      if (o.userData && 'layer' in o.userData) return o.userData as { layer: number; side: string }
      o = o.parent
    }
    return { layer: 1, side: 'M' }
  }

  /** glTF imena atributa -> imena u shaderu */
  private prevedi(g: THREE.BufferGeometry, desno: boolean) {
    const o = new THREE.BufferGeometry()
    o.setIndex(g.index)
    o.setAttribute('position', g.attributes.position)
    o.setAttribute('normal', g.attributes.normal)
    o.setAttribute('aBoja', g.attributes.color)
    const n = g.attributes.position.count
    o.setAttribute('aVlakno', g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    const deo = new Float32Array(n)
    const u1 = g.attributes.uv1
    if (u1) for (let i = 0; i < n; i++) deo[i] = Math.round((u1.getX(i) * 65535) / 64) + (desno ? N : 0)
    o.setAttribute('aDeo', new THREE.BufferAttribute(deo, 1))
    o.setAttribute('aKosti', g.attributes._kosti)
    o.setAttribute('aTezine', g.attributes._tezine)
    return o
  }

  // ------------------------------------------------------------------ stanje

  /** prazno = atlas (svi mišići u boji); inače su u boji samo navedeni */
  postaviAktivnost(a: Aktivnost) {
    this.aktivnost = a
    this.pulsDo = this.pulsira && Object.keys(a).length ? performance.now() + 5200 : 0
    this.izracunajCilj()
  }

  /** 1 = cela figura, 2 = bez površinskih, 3 = samo duboki, 4 = skelet */
  postaviSloj(s: number) {
    this.sloj = s
    this.izracunajCilj()
  }

  izaberi(id: string | null) {
    this.izabrano = id
    this.izracunajCilj()
  }

  nadleti(idjevi: string[]) {
    if (idjevi.join() === this.nadletano.join()) return
    this.nadletano = idjevi
    this.izracunajCilj()
  }

  private izracunajCilj() {
    const ima = Object.keys(this.aktivnost).length > 0
    // u vežbi je šaka jedna vajana celina; odvojene kosti i tetive se vide kad se skine sloj
    const pune = !!this.vezba && this.sloj === 1
    for (const d of this.delovi) {
      const i = d.gid * 4
      const a = this.aktivnost[d.id] ?? 0
      const misic = d.kindCode <= 1
      const kost = d.kindCode >= 3 && d.kindCode <= 5
      this.cilj[i] = misic ? a : 0
      this.cilj[i + 1] = d.id === this.izabrano ? 1 : this.nadletano.includes(d.id) ? 0.75 : 0
      // aktivan duboki mišić ostaje vidljiv tek kad se skinu slojevi iznad njega
      // lice i lobanja se vide tek kad se skine mermerna glava
      const lice = d.region === 'glava' || d.region === 'grlo' || LOBANJA.has(d.id)
      this.cilj[i + 2] = lice
        ? this.sloj > 1 && (kost || Math.max(2, d.layer) >= this.sloj) ? 1 : 0
        : kost || d.layer >= this.sloj || (this.sloj === 2 && d.iSrednji) ? 1 : 0
      this.cilj[i + 3] = ima ? (misic && a > 0 ? Math.max(0, 0.62 - a) * 0.95 : kost && this.sloj > 1 ? 0.15 : d.kindCode === 2 ? 0.75 : 1) : 0
      if (d.id === SAKA) {
        this.cilj[i + 2] = pune ? 1 : 0
        this.cilj[i + 3] = 1
      } else if (d.kindCode === 6) {
        this.cilj[i + 2] = d.region === 'postolje' ? (this.vezba ? 0 : 1) : this.sloj === 1 ? 1 : 0
        this.cilj[i + 3] = 1
      }
      if (pune && d.id === 'vezica_rucja') this.cilj[i + 2] = 0
      this.stanje[(N + d.gid) * 4 + 1] = ima ? a : 0.5
    }
    if (pune) this.uSaka.value.copy(this.kostiSake)
    else this.uSaka.value.set(-1, 0, 0, 0)
    this.miran = 0
    this.maliSvez = false
    this.prljavo = true
  }

  // ------------------------------------------------------------------ izvođenje vežbe

  private vezba: { izvedba: Izvedba; tok: Tok; oprema: Oprema; tacke: THREE.Vector3[]; ivicePoda: THREE.Vector3[]; greske: string[]; dom?: { meta: THREE.Vector3; d: number; visina: number; sirina: number } } | null = null

  /** pripremi vežbu: reši položaje, napravi opremu i postolje; null = osnovni stav iz atlasa. Vraća da li se stav promenio. */
  izvodi(izvedba: Izvedba | null): boolean {
    if ((this.vezba?.izvedba ?? null) === izvedba) return false
    this.ide = false
    this.zivo = 0
    this.vreme = 0
    this.pogled = null
    this.ugaoVezbe = null
    if (this.vezba) this.scena.remove(this.vezba.oprema.grupa)
    this.vezba = null
    this.uKosti.uPokret.value = izvedba ? 1 : 0
    this.mat.uniforms.uMiruje.value = izvedba?.jedna ? 1 : -1
    if (izvedba) {
      const tok = new Tok(this.kostur, izvedba)
      const greske = [...tok.greske]
      let oprema = new Oprema(izvedba.o, this.matOprema)
      const tacke: THREE.Vector3[] = []
      const pod = new THREE.Box3()
      const uPod = (v: THREE.Vector3, r: number) => pod.expandByPoint(v.clone().addScalar(r)).expandByPoint(v.clone().addScalar(-r))
      for (const t of [0, 0.5, 1]) {
        this.kostur.primeni(tok.poza(t), !!izvedba.put)
        greske.push(...this.kostur.greske.map((g) => `> ${g}`))
        oprema.osvezi(this.kostur, t)
        const telo = new THREE.Box3()
        for (const [v, r] of this.kugle()) {
          for (const d of [-r, r]) for (const o of ['x', 'y', 'z'] as const) tacke.push(v.clone().setComponent('xyz'.indexOf(o), v[o] + d))
          telo.expandByPoint(v)
          if (v.y < 0.35) uPod(v, 0.12)
        }
        // sprava ulazi u kadar samo dok je blizu tela, a šipka cela, sa tegovima
        const uKadar = (g: THREE.Box3) => {
          if (g.isEmpty()) return
          for (const px of [g.min.x, g.max.x]) for (const py of [g.min.y, g.max.y]) for (const pz of [g.min.z, g.max.z]) tacke.push(new THREE.Vector3(px, py, pz))
        }
        uKadar(oprema.granice().intersect(telo.expandByVector(new THREE.Vector3(0.42, 0.3, 0.3))))
        uKadar(oprema.granice(false, 'sipka'))
      }
      pod.union(oprema.granice(true))
      if (pod.isEmpty()) pod.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(0.8, 0.1, 0.8))
      const c = pod.getCenter(new THREE.Vector3())
      const m = pod.getSize(new THREE.Vector3())
      const ploca = (dx: number, y: number, h: number) => ({ t: 'kutija', na: { p: [c.x, y, c.z] as V3 }, m: [Math.max(0.7, m.x) + dx, h, Math.max(0.7, m.z) + dx] as V3, mat: 'kamen', obla: 0.012 }) as const
      oprema = new Oprema([...izvedba.o, ploca(0.1, -0.024, 0.048), ploca(0.18, -0.062, 0.03)], this.matOprema)
      this.scena.add(oprema.grupa)
      const ivicePoda = [-1, 1].flatMap((i) => [-1, 1].map((j) => new THREE.Vector3(c.x + (i * (Math.max(0.7, m.x) + 0.18)) / 2, -0.077, c.z + (j * (Math.max(0.7, m.z) + 0.18)) / 2)))
      this.vezba = { izvedba, tok, oprema, tacke, ivicePoda, greske: [...new Set(greske)] }
      this.faza(0)
    }
    this.izracunajCilj()
    return true
  }
  get greskeVezbe() {
    return this.vezba?.greske ?? []
  }

  private ide = false
  /** 0 = telo stoji u zadatom položaju, 1 = vežba: diše, njiše se, menja put prema naporu */
  private zivo = 0
  private vreme = 0
  /** ugao iz koga se vežba gleda dok korisnik sam ne okrene telo */
  private ugaoVezbe: number | null = null

  /** pokreni ili zaustavi ponavljanja; nastavlja od položaja u kome je telo */
  pusti(ide: boolean) {
    this.ide = ide && !!this.vezba
  }

  /** zaustavi se na mestu t (0 = početni, 1 = krajnji položaj) */
  stani(t: number) {
    if (!this.vezba) return
    this.ide = false
    this.zivo = 0
    this.vezba.tok.ritam.naMesto(t)
    this.faza(t)
    this.naFazu?.(t)
  }

  private otkucaj(dt: number) {
    const { tok } = this.vezba!
    const m = tok.ritam.korak(dt)
    this.vreme += dt
    this.zivo = Math.min(1, this.zivo + dt / 0.8)
    const z = this.zivo * this.zivo * (3 - 2 * this.zivo)
    this.postavi(tok.poza(m.t, m, z, this.vreme), m.t, (m.dah - MIRAN_DAH) * z)
    this.naFazu?.(m.t)
  }

  /** položaj u vežbi: 0 = početni, 1 = krajnji */
  faza(t: number) {
    if (this.vezba) this.postavi(this.vezba.tok.poza(t), t, 0)
  }

  private naMestu: [Reseno, number, number] | null = null
  private postavi(poza: Reseno, t: number, dah: number) {
    const { izvedba, oprema, tok } = this.vezba!
    this.naMestu = [poza, t, dah]
    this.kostur.primeni(poza, !!izvedba.put)
    this.texKosti.needsUpdate = true
    this.mat.uniforms.uDah.value = dah
    this.mat.uniforms.uStegnuto.value = tok.stegnuto(t)
    oprema.osvezi(this.kostur, t)
    const kugle = this.kugle()
    this.trup = kugle.slice(0, 4)
    kugle.forEach(([v, r], k) => (this.matOprema.uniforms.uKugle.value as THREE.Vector4[])[k].set(v.x, v.y, v.z, r))
    this.pomereno = true
    this.prljavo = true
  }

  /** telo kao dvadesetak kugli: za kadar, postolje i senku na opremi */
  private kugle(): [THREE.Vector3, number][] {
    const k = this.kostur
    const l: [THREE.Vector3, number][] = [
      [k.naKosti('karlica', 'L', [0, 0.9, -0.02]), 0.14], [k.naKosti('L2', 'L', [0, 1.1, 0.01]), 0.12],
      [k.naKosti('grudi', 'L', [0, 1.3, 0]), 0.15], [k.naKosti('glava', 'L', [0, 1.64, 0]), 0.105],
    ]
    for (const s of ['L', 'D'] as const)
      l.push(
        [k.naKosti('butina', s, [0.09, 0.7, 0]), 0.085], [k.naKosti('cevanica', s, [0.087, 0.47, -0.02]), 0.06], [k.naKosti('cevanica', s, [0.087, 0.27, -0.05]), 0.055],
        [k.naKosti('stopalo', s, [0.086, 0.05, -0.05]), 0.045], [k.naKosti('stopalo', s, [0.098, 0.03, 0.08]), 0.045],
        [k.naKosti('pojas', s, [0.19, 1.4, -0.03]), 0.07], [k.naKosti('nadlaktica', s, [0.215, 1.27, -0.03]), 0.055], [k.naKosti('lakatna', s, [0.245, 1.13, -0.03]), 0.045],
        [k.naKosti('lakatna', s, [0.265, 1.0, -0.01]), 0.04], [k.hvat[s].clone(), 0.05],
      )
    return l
  }

  /** kamera koja vidi ceo pokret iz datog ugla, u okviru širine i visine w×h */
  private kadarVezbe(ugao: number, w: number, h: number, visina = 9) {
    const a = THREE.MathUtils.degToRad(ugao)
    const e = THREE.MathUtils.degToRad(visina)
    const nazad = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    const desno = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))
    const gore = nazad.clone().cross(desno)
    const t = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2))
    const [tx, ty] = [(t * w) / h, t]
    // najmanja daljina za koju postoji pomeraj koji sve tačke drži u kadru
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    const T = this.vezba!.tacke.map((v) => [v.dot(desno), v.dot(gore), v.dot(nazad)])
    for (const [x, y, z] of T) {
      x1 = Math.max(x1, x + z * tx)
      x0 = Math.min(x0, x - z * tx)
      y1 = Math.max(y1, y + z * ty)
      y0 = Math.min(y0, y - z * ty)
    }
    // postolje sme da izađe sa strane, ali ne i dole
    for (const v of this.vezba!.ivicePoda) y0 = Math.min(y0, v.dot(gore) - v.dot(nazad) * ty)
    const d = 1.03 * Math.max((x1 - x0) / (2 * tx), (y1 - y0) / (2 * ty), 2.15)
    const meta = desno.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(gore, (y0 + y1) / 2)
    // meta u dubini figure, da okretanje mišem ide oko tela
    const dub = T.reduce((s, q) => s + q[2], 0) / T.length
    meta.addScaledVector(nazad, dub)
    return { poz: meta.clone().addScaledVector(nazad, d - dub), meta }
  }

  /** ceo pokret u kadru; bez ugla: strana sa koje se vežba najbolje vidi */
  vezbaUKadar(odmah = false, ugao?: number) {
    if (!this.vezba) return
    const s = this.slobodno
    this.pogled = null
    this.ugaoVezbe = ugao ?? this.vezba.izvedba.ugao
    const { poz, meta } = this.kadarVezbe(this.ugaoVezbe, Math.max(120, s.r - s.l - 2 * this.margine.natpisi), s.b - s.t)
    // tan se odnosi na celu visinu platna, a slobodan je samo deo
    poz.sub(meta).multiplyScalar(this.h / (s.b - s.t)).add(meta)
    const d = poz.distanceTo(meta)
    this.vezba.dom = {
      meta: meta.clone(),
      d,
      visina: d * Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * ((s.b - s.t) / this.h),
      sirina: Math.max(...this.vezba.tacke.map((t) => Math.hypot(t.x - meta.x, t.z - meta.z))),
    }
    this.leti(poz, meta, odmah)
  }

  /** slika položaja istim crtačem, mimo ekrana; položaj na ekranu ostaje isti */
  slicica(faza: number, w: number, h: number, ugao?: number): ImageData {
    const pre = this.naMestu
    const kam = new THREE.PerspectiveCamera(this.kamera.fov, w / h, 0.1, 30)
    const { poz, meta } = this.kadarVezbe(ugao ?? this.vezba!.izvedba.ugao, w, h)
    kam.position.copy(poz)
    kam.lookAt(meta)
    this.faza(faza)
    const boja = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType })
    const id = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) })
    const slika = new THREE.WebGLRenderTarget(w, h)
    const cuvaj = this.stanje.slice(0, N * 4)
    this.stanje.set(this.cilj)
    this.texStanje.needsUpdate = true
    const og = this.mat.uniforms.uOgoljeno.value
    this.mat.uniforms.uOgoljeno.value = this.sloj > 1 ? 1 : 0
    const px = this.matSlika.uniforms.uPx.value.clone()
    const deb = this.matSlika.uniforms.uDebljina.value
    this.matSlika.uniforms.uPx.value.set(1 / w, 1 / h)
    this.matSlika.uniforms.uDebljina.value = 0.8
    this.crtaj(kam, boja, id, slika)
    const p = new Uint8Array(w * h * 4)
    this.r.readRenderTargetPixels(slika, 0, 0, w, h, p)
    this.r.setRenderTarget(null)
    this.matSlika.uniforms.uPx.value.copy(px)
    this.matSlika.uniforms.uDebljina.value = deb
    this.mat.uniforms.uOgoljeno.value = og
    this.stanje.set(cuvaj)
    this.texStanje.needsUpdate = true
    for (const t of [boja, id, slika]) {
      t.depthTexture?.dispose()
      t.dispose()
    }
    const o = new ImageData(w, h)
    for (let y = 0; y < h; y++) o.data.set(p.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4)
    if (pre) this.postavi(...pre)
    return o
  }

  // ------------------------------------------------------------------ kamera

  /** koliko ivica ekrana zauzimaju paneli: figura se centrira u ostatku */
  postaviMargine(m: Margine) {
    this.margine = m
    this.velicina()
    if (this.ugaoVezbe !== null) this.vezbaUKadar(true, this.ugaoVezbe)
    else if (this.pogled) this.uKadar(this.pogled, true)
  }

  get slobodno() {
    const { levo, desno, gore, dole } = this.margine
    return { l: levo, t: gore, r: Math.max(levo + 40, this.w - desno), b: Math.max(gore + 40, this.h - dole) }
  }

  uKadar(p: Pogled, odmah = false) {
    if (this.vezba) return this.vezbaUKadar(odmah, UGAO[p])
    this.pogled = p
    const ugao = THREE.MathUtils.degToRad(UGAO[p])
    const d = this.udaljenost()
    this.leti(new THREE.Vector3(Math.sin(ugao) * d, 0.98, Math.cos(ugao) * d), SREDINA.clone(), odmah)
  }

  /**
   * Izbliza prevlačenje gore-dole vodi pogled po telu, umesto da ga naginje; levo-desno i dalje okreće.
   * Isto važi za miša i za jedan prst, zato je na mestu gde kontrole od oba prave nagib.
   */
  private klizanje() {
    const k = this.kontrole as unknown as { _rotateUp(ugao: number): void; _panOffset: THREE.Vector3 }
    const nagni = k._rotateUp.bind(k)
    k._rotateUp = (ugao) => {
      const o = this.kamera.position.clone().sub(this.kontrole.target)
      const d = o.length()
      if (d > 0.88 * this.dom.d) return nagni(ugao)
      // ugao nazad u piksele, pa u metre: telo ostaje pod prstom
      const metara = (ugao / this.kontrole.rotateSpeed / Math.PI) * d * Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2))
      k._panOffset.y += metara / Math.max(0.5, Math.hypot(o.x, o.z) / d)
    }
  }

  /** pogled u kome se vidi sve: sredina, daljina i koliko se od sredine sme otići */
  private get dom() {
    return this.vezba?.dom ?? { meta: SREDINA, d: this.udaljenost(), visina: 0.985, sirina: 0.5 }
  }

  /** pogled se promenio od prošle slike */
  kameraIde = false
  private proslaDaljina = 0
  private vraca = false

  /** pogled ne može da pobegne sa tela; pri udaljavanju se sam vraća na sredinu */
  private drziNaTelu(dt: number) {
    const { meta, d, visina, sirina } = this.dom
    const cilj = this.kontrole.target
    const daljina = this.kamera.position.distanceTo(cilj)
    if (Math.abs(daljina - this.proslaDaljina) > 1e-4) this.vraca = daljina > this.proslaDaljina
    this.proslaDaljina = daljina
    const z = daljina / d
    const pomak = cilj.clone().sub(meta)
    const stegni = (dodatak: number) => {
      const [y, x] = [visina, sirina].map((m) => m * Math.max(0, 1 - z) + dodatak)
      const p = pomak.clone()
      p.y = THREE.MathUtils.clamp(p.y, -y, y)
      const r = Math.hypot(p.x, p.z)
      if (r > x) {
        p.x *= x / r
        p.z *= x / r
      }
      return p
    }
    const novi = stegni(0.35 * Math.min(1, z))
    if (this.vraca) novi.lerp(stegni(0), 1 - Math.exp(-dt * 9))
    const razlika = novi.sub(pomak)
    if (razlika.lengthSq() < 1e-10) return
    cilj.add(razlika)
    this.kamera.position.add(razlika)
    this.prljavo = true
    this.miran = 0
    this.maliSvez = false
  }

  private udaljenost() {
    const t = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2))
    const s = this.slobodno
    return Math.max((0.985 * this.h) / (t * (s.b - s.t)), (0.56 * this.h) / (t * (s.r - s.l)))
  }

  /** kamera na stranu sa koje se izabrani delovi najbolje vide */
  kadrirajDelove(idjevi: string[], priblizi = 0, odmah = false) {
    const delovi = idjevi.flatMap((id) => this.poId.get(id) ?? [])
    if (!delovi.length) return
    if (this.vezba) return this.vezbaUKadar(false, THREE.MathUtils.radToDeg(this.najboljiUgao(idjevi)))
    this.pogled = null
    let y = 0
    let k = 0
    for (const d of delovi)
      for (const a of d.anchors) {
        y += a[1]
        k++
      }
    const ugao = this.najboljiUgao(idjevi)
    const d = this.udaljenost() * (1 - 0.55 * priblizi)
    const meta = new THREE.Vector3(0, THREE.MathUtils.lerp(SREDINA.y, k ? y / k : SREDINA.y, Math.min(1, priblizi * 1.6)), 0)
    this.leti(new THREE.Vector3(Math.sin(ugao) * d, meta.y + 0.155, Math.cos(ugao) * d), meta, odmah)
  }

  private rtUgao = new THREE.WebGLRenderTarget(96, 160, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })

  /** slika telo iz 12 pravaca i broji koliko se traženih delova zaista vidi */
  najboljiUgao(idjevi: string[]): number {
    const tezina = new Float32Array(N)
    for (const id of idjevi) for (const d of this.poId.get(id) ?? []) tezina[d.gid] = this.aktivnost[id] || 1
    const { width: w, height: h } = this.rtUgao
    const kam = new THREE.PerspectiveCamera(24, w / h, 0.1, 30)
    const slika = new Uint8Array(w * h * 4)
    const cuvaj = this.stanje.slice(0, N * 4)
    this.stanje.set(this.cilj)
    this.texStanje.needsUpdate = true
    this.sve(this.matId, true)
    const sada = Math.atan2(this.kamera.position.x - this.kontrole.target.x, this.kamera.position.z - this.kontrole.target.z)
    let naj = 0
    let najOcena = -1
    const sredina = new THREE.Vector3(0, 0.9, 0)
    let daljina = 5.2
    if (this.vezba) {
      const kugla = new THREE.Box3().setFromPoints(this.vezba.tacke).getBoundingSphere(new THREE.Sphere())
      sredina.copy(kugla.center)
      daljina = kugla.radius * 5.2
    }
    this.r.setClearColor(0x000000, 0)
    for (let i = 0; i < 12; i++) {
      const u = (i * Math.PI) / 6
      kam.position.set(Math.sin(u) * daljina, 0.1, Math.cos(u) * daljina).add(sredina)
      kam.lookAt(sredina)
      this.r.setRenderTarget(this.rtUgao)
      this.r.clear()
      this.r.render(this.scena, kam)
      this.r.readRenderTargetPixels(this.rtUgao, 0, 0, w, h, slika)
      const broj = new Uint16Array(N)
      for (let p = 0; p < slika.length; p += 4) broj[slika[p]]++
      // koren: bolje videti više mišića pomalo nego samo jedan veliki
      let ocena = 0
      for (let g = 1; g < N; g++) if (tezina[g]) ocena += tezina[g] * Math.sqrt(broj[g])
      // čist bok i kosi uglovi samo ako stvarno pokazuju više
      ocena *= 1 + 0.04 * Math.cos(u - sada) - 0.16 * Math.sin(u) ** 2
      if (ocena > najOcena) {
        najOcena = ocena
        naj = u
      }
    }
    this.r.setRenderTarget(null)
    this.stanje.set(cuvaj)
    this.texStanje.needsUpdate = true
    this.prljavo = true
    this.najvidljivost = najOcena
    return naj
  }
  najvidljivost = 0

  /** najdalje dokle se sme udaljiti: duga sprava na uskom ekranu traži više od cele figure */
  private granicaDaljine() {
    return Math.max(9, this.dom.d * 1.3)
  }

  private leti(poz: THREE.Vector3, meta: THREE.Vector3, odmah = false) {
    // dok kamera leti, granica je ona šira od polaska i dolaska, da je ne bi zaustavila na pola puta
    this.kontrole.maxDistance = odmah ? this.granicaDaljine() : Math.max(this.kontrole.maxDistance, this.granicaDaljine())
    if (odmah) {
      this.kamera.position.copy(poz)
      this.kontrole.target.copy(meta)
      this.kontrole.update()
      this.proslaDaljina = poz.distanceTo(meta)
      this.vraca = false
      this.prljavo = true
    } else this.kameraCilj = { poz, meta }
  }

  // ------------------------------------------------------------------ prikaz

  private velicina() {
    const el = this.platno.parentElement ?? this.platno
    const w = Math.max(1, el.clientWidth)
    const h = Math.max(1, el.clientHeight)
    this.w = w
    this.h = h
    this.platno.style.width = `${w}px`
    this.platno.style.height = `${h}px`
    this.kamera.aspect = w / h
    const s = this.slobodno
    this.kamera.setViewOffset(w, h, w / 2 - (s.l + s.r) / 2, h / 2 - (s.t + s.b) / 2, w, h)
    this.kamera.updateProjectionMatrix()
    this.kontrole.maxDistance = this.granicaDaljine()
    // na telefonu je platno nisko: isti potez prsta treba da okrene telo isto koliko i na visokom
    this.kontrole.rotateSpeed = this.dodir ? Math.min(1, h / 844) : 1
    const mw = Math.min(640, w)
    const mh = Math.round((mw * h) / w)
    this.rtMali.setSize(mw, mh)
    this.mali = new Uint8Array(mw * mh * 4)
    this.maliSvez = false
    this.postaviOstrinu(this.ostrina.dpr, true)
    this.prljavo = true
  }

  private postaviOstrinu(dpr: number, uvek = false) {
    if (dpr === this.dpr && !uvek) return
    this.dpr = dpr
    const W = Math.round(this.w * dpr)
    const H = Math.round(this.h * dpr)
    this.r.setSize(W, H, false)
    this.rtBoja?.dispose()
    this.rtId?.depthTexture?.dispose()
    this.rtId?.dispose()
    this.rtBoja = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType })
    this.rtId = new THREE.WebGLRenderTarget(W, H, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType),
    })
    this.matSlika.uniforms.uPx.value.set(1 / W, 1 / H)
    this.matSlika.uniforms.uDebljina.value = Math.max(0.75, dpr * 0.62)
  }

  private petlja = (t: number) => {
    this.raf = requestAnimationFrame(this.petlja)
    // ekrani od 120 Hz: pokretu je dosta 60 slika, a telefon se upola manje greje
    if (this.ide && this.dodir && t - this.proslo < 10) return
    const proteklo = t - this.proslo
    const dt = Math.min(0.05, proteklo / 1000)
    this.proslo = t
    if (this.kameraCilj) {
      const k = 1 - Math.exp(-dt * 5.5)
      const { poz, meta } = this.kameraCilj
      // po luku, ne kroz telo
      const o = this.kamera.position.clone().sub(this.kontrole.target)
      const c = poz.clone().sub(meta)
      const s0 = new THREE.Spherical().setFromVector3(o)
      const s1 = new THREE.Spherical().setFromVector3(c)
      let dth = s1.theta - s0.theta
      dth = Math.atan2(Math.sin(dth), Math.cos(dth))
      s0.theta += dth * k
      s0.phi += (s1.phi - s0.phi) * k
      s0.radius += (s1.radius - s0.radius) * k
      this.kontrole.target.lerp(meta, k)
      this.kamera.position.copy(this.kontrole.target).add(new THREE.Vector3().setFromSpherical(s0))
      if (Math.abs(dth) < 0.002 && Math.abs(s1.radius - s0.radius) < 0.003) {
        this.kameraCilj = null
        this.kontrole.maxDistance = this.granicaDaljine()
      }
      this.prljavo = true
    }
    this.kontrole.update()
    if (this.kameraCilj) {
      this.proslaDaljina = this.kamera.position.distanceTo(this.kontrole.target)
      this.vraca = false
    } else this.drziNaTelu(dt)

    let menja = false
    const k = 1 - Math.exp(-dt * 7)
    for (let i = 0; i < N * 4; i++) {
      const d = this.cilj[i] - this.stanje[i]
      if (d !== 0) {
        this.stanje[i] = Math.abs(d) < 0.004 ? this.cilj[i] : this.stanje[i] + d * k
        menja = true
      }
    }
    const og = this.mat.uniforms.uOgoljeno
    const cilj = this.sloj > 1 ? 1 : 0
    if (og.value !== cilj) {
      og.value = Math.abs(cilj - og.value) < 0.01 ? cilj : og.value + (cilj - og.value) * k
      menja = true
    }
    if (this.ide && !this.zaklonjen) this.otkucaj(dt)
    if (menja) {
      this.texStanje.needsUpdate = true
      this.miran = 0
      this.maliSvez = false
      this.prljavo = true
    }
    if (t < this.pulsDo) {
      this.mat.uniforms.uPuls.value = (Math.sin(t / 420) * 0.5 + 0.5) * Math.min(1, (this.pulsDo - t) / 900)
      this.prljavo = true
    } else if (this.mat.uniforms.uPuls.value !== 0) {
      this.mat.uniforms.uPuls.value = 0
      this.prljavo = true
    }
    if (this.prljavo) {
      this.prljavo = false
      // broje se samo slike koje idu jedna za drugom
      if (this.uNizu) this.ostrina.slika(proteklo)
      this.uNizu = true
      this.stoji = 0
      this.postaviOstrinu(this.ostrina.dpr)
      this.crtaj()
      this.naPromenu?.(false)
      this.kameraIde = false
    } else {
      this.uNizu = false
      this.stoji += dt
      // slabiji uređaj u pokretu crta grublje, a kad sve stane dobija jednu potpuno oštru sliku
      if (this.dpr < this.ostrina.puna && this.stoji > 0.3) {
        this.postaviOstrinu(this.ostrina.puna)
        this.crtaj()
      }
    }
    this.miran += dt
    // natpisi se raspoređuju kad kamera stane; dok telo radi vežbu, samo ga prate
    if (!this.maliSvez && this.miran > 0.06) {
      this.osveziMali()
      this.naPromenu?.(true)
    } else if (this.pomereno && !this.ide && this.miran > 0.12) this.osveziMali()
  }

  private uNizu = false
  private stoji = 0

  private sve(m: THREE.Material, cilj = false) {
    for (const [sloj, grupe] of this.slojevi)
      for (const g of grupe) {
        g.visible = sloj >= 4 || sloj === 0 || sloj >= this.sloj || this.uPrelazu(sloj, cilj)
        for (const c of g.children) (c as THREE.Mesh).material = m
      }
    if (this.vezba) for (const c of this.vezba.oprema.grupa.children) (c as THREE.Mesh).material = m === this.mat ? this.matOprema : this.matOpremaId
  }

  /** ima li u skinutom sloju nečeg što se (još) vidi */
  private uPrelazu(sloj: number, cilj: boolean) {
    return this.delovi.some((d) => d.layer === sloj && Math.max(cilj ? 0 : this.stanje[d.gid * 4 + 2], this.cilj[d.gid * 4 + 2]) > 0.02)
  }

  private crtaj(kamera: THREE.PerspectiveCamera = this.kamera, boja = this.rtBoja, id = this.rtId, cilj: THREE.WebGLRenderTarget | null = null) {
    const r = this.r
    this.sve(this.matId)
    r.setRenderTarget(id)
    r.setClearColor(0x000000, 0)
    r.clear()
    r.render(this.scena, kamera)
    this.sve(this.mat)
    r.setRenderTarget(boja)
    r.clear()
    r.render(this.scena, kamera)
    r.setRenderTarget(cilj)
    const u = this.matSlika.uniforms
    u.tBoja.value = boja.texture
    u.tId.value = id.texture
    u.tDubina.value = id.depthTexture
    r.render(this.kvadScena, this.kvadKam)
  }

  /** mala slika brojeva delova: za klik, nadletanje i proveru da li je tačka zaklonjena */
  private osveziMali() {
    this.sve(this.matId)
    this.r.setRenderTarget(this.rtMali)
    this.r.setClearColor(0x000000, 0)
    this.r.clear()
    this.r.render(this.scena, this.kamera)
    this.r.readRenderTargetPixels(this.rtMali, 0, 0, this.rtMali.width, this.rtMali.height, this.mali)
    this.r.setRenderTarget(null)
    this.maliSvez = true
    this.pomereno = false
    this.miran = 0
  }
  /** telo se pomerilo od poslednje male slike */
  private pomereno = false

  private gidNa(x: number, y: number): number {
    const mx = Math.floor((x / this.w) * this.rtMali.width)
    const my = Math.floor((1 - y / this.h) * this.rtMali.height)
    if (mx < 0 || my < 0 || mx >= this.rtMali.width || my >= this.rtMali.height) return 0
    return this.mali[(my * this.rtMali.width + mx) * 4]
  }

  deoNa(x: number, y: number): Deo | null {
    const g = this.gidNa(x, y)
    return g ? (this.delovi.find((d) => d.gid === g) ?? null) : null
  }

  /** položaj sidra na ekranu; f = koliko gleda ka posmatraču */
  projektuj(s: Sidro) {
    const v = this.v1.set(...s.p)
    const n = this.v3.set(...s.n)
    if (this.vezba) this.kostur.pomeri(v, n, s.k, s.w)
    const ka = this.v2.copy(this.kamera.position).sub(v).normalize()
    // u pokretu ruka ili noga zađe iza trupa ili glave
    const iza = !!this.vezba && this.trup.some(([c, r]) => {
      const o = this.v4.copy(c).sub(v)
      const duz = o.dot(ka)
      return duz > 0.1 && o.lengthSq() - duz * duz < (0.8 * r) ** 2
    })
    const f = iza ? -1 : ka.dot(n)
    v.project(this.kamera)
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, f }
  }
  private v1 = new THREE.Vector3()
  private v2 = new THREE.Vector3()
  private v3 = new THREE.Vector3()
  private v4 = new THREE.Vector3()
  private trup: [THREE.Vector3, number][] = []

  /** najbolje vidljivo mesto za natpis, posebno za levu i desnu stranu ekrana */
  sidra(idjevi: string[]): { leva: Sidro | null; desna: Sidro | null } {
    const osa = this.osaX()
    const naj = { leva: null as Sidro | null, desna: null as Sidro | null }
    const ocene = { leva: 0, desna: 0 }
    for (const id of idjevi)
      for (const deo of this.poId.get(id) ?? [])
        for (const a of deo.anchors) {
          if (this.vezba?.izvedba.jedna && a[0] < 0) continue
          const k: Sidro = { deo, p: [a[0], a[1], a[2]], n: [a[3], a[4], a[5]], k: a.slice(7, 11), w: a.slice(11, 15) }
          const { x, y, f } = this.projektuj(k)
          if (f < 0.12) continue
          const g = this.slobodno
          if (x < g.l || y < g.t || x > g.r || y > g.b || this.gidNa(x, y) !== deo.gid) continue
          const ocena = f * Math.max(0.2, this.aktivnost[id] ?? 1) + 0.0006 * Math.abs(x - osa)
          const strana = x < osa ? 'leva' : 'desna'
          if (!naj[strana] || ocena > ocene[strana]) {
            naj[strana] = k
            ocene[strana] = ocena
          }
        }
    return naj
  }

  /** x ose tela na ekranu */
  osaX() {
    if (this.vezba) {
      const [l, d] = this.ivice()
      return (l + d) / 2
    }
    const v = this.v1.set(0, this.kontrole.target.y, 0).project(this.kamera)
    return ((v.x + 1) / 2) * this.w
  }

  /** leva i desna ivica figure na ekranu, za kolone natpisa */
  ivice(): [number, number] {
    if (!this.vezba) {
      // koliko piksela ima jedan metar u ravni tela
      const metar = this.h / (2 * Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * this.kamera.position.distanceTo(this.kontrole.target))
      const osa = this.osaX()
      return [osa - 0.5 * metar, osa + 0.5 * metar]
    }
    let [l, d] = [Infinity, -Infinity]
    for (const t of this.vezba.tacke) {
      const x = ((this.v1.copy(t).project(this.kamera).x + 1) / 2) * this.w
      l = Math.min(l, x)
      d = Math.max(d, x)
    }
    return [l, d]
  }

  // ------------------------------------------------------------------ miš i dodir

  private dole: [number, number] = [0, 0]
  private prsti = new Set<number>()
  private visePrstiju = false

  /** true = ceo dodir je bio jednim prstom */
  private digni(e: PointerEvent) {
    this.prsti.delete(e.pointerId)
    const jedan = !this.visePrstiju
    if (!this.prsti.size) this.visePrstiju = false
    return jedan
  }

  /** prst je širok: ako je tačno mesto prazno, važi najbliži deo tela oko njega */
  private deoPodPrstom(x: number, y: number): Deo | null {
    for (let r = 0; r <= 14; r += 3.5)
      for (let i = 0; i < (r ? 12 : 1); i++) {
        const d = this.deoNa(x + r * Math.cos((i * Math.PI) / 6), y + r * Math.sin((i * Math.PI) / 6))
        if (d) return d
      }
    return null
  }

  private naPokret = (e: PointerEvent) => {
    if (e.buttons || e.pointerType === 'touch') return
    const b = this.platno.getBoundingClientRect()
    if (this.pomereno && this.maliSvez) this.osveziMali()
    this.naNadletanje?.(this.deoNa(e.clientX - b.left, e.clientY - b.top), e.clientX - b.left, e.clientY - b.top)
  }

  private naPustanje = (e: PointerEvent) => {
    const prst = e.pointerType === 'touch'
    if (!this.digni(e) || Math.hypot(e.clientX - this.dole[0], e.clientY - this.dole[1]) > (prst ? 10 : 6)) return
    const b = this.platno.getBoundingClientRect()
    if (!this.maliSvez || this.pomereno) this.osveziMali()
    const [x, y] = [e.clientX - b.left, e.clientY - b.top]
    this.naKlik?.(prst ? this.deoPodPrstom(x, y) : this.deoNa(x, y))
  }

  unisti() {
    cancelAnimationFrame(this.raf)
    this.pratilac.disconnect()
    this.kontrole.dispose()
    for (const t of [this.rtBoja, this.rtId, this.rtMali, this.rtUgao]) t.dispose()
    this.platno.removeEventListener('pointermove', this.naPokret)
    this.platno.removeEventListener('pointerup', this.naPustanje)
    this.r.dispose()
  }
}
