/**
 * Figura: samostalan 3D modul (bez React-a), da može da se ugradi i u drugu aplikaciju.
 *
 *   const f = new Figura(canvas); await f.ucitaj('/model/telo.glb', '/model/delovi.json')
 *   f.postaviAktivnost({ pec_sternalni: 1, triceps_duga: 0.6 })
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { FRAG, FRAG_ID, FRAG_SLIKA, VERT, VERT_KVAD } from './shaderi'

export interface Deo {
  gid: number
  id: string
  sr: string
  la: string
  region: string
  kind: string
  kindCode: number
  layer: number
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
}
export interface Margine {
  levo: number
  desno: number
  gore: number
  dole: number
}

const N = 256
/** kosti koje na površini vire samo uz ivice: bleđe, da ne odvlače pažnju od mišića */
const BLEDE = new Set(['karlicna_kost', 'lopatica', 'rebra', 'krsna_kost', 'grudni_prsljenovi', 'slabinski_prsljenovi', 'butna_kost'])
const LOBANJA = new Set(['lobanja', 'donja_vilica', 'zubi', 'hrskavice_grkljana', 'digastricus', 'mylohyoideus', 'geniohyoideus', 'stylohyoideus', 'podjezicna_kost'])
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
  private dpr: number
  private margine: Margine = { levo: 0, desno: 0, gore: 0, dole: 0 }
  private pulsDo = 0
  private sporo = 0
  private pogled: Pogled | null = 'spreda'

  constructor(private platno: HTMLCanvasElement, opcije: { dpr?: number } = {}) {
    // tanki potezi vlakana traže bar 1,5 tačaka po pikselu i na običnim ekranima
    this.dpr = opcije.dpr ?? Math.min(Math.max(window.devicePixelRatio || 1, 1.5), matchMedia('(pointer: coarse)').matches ? 2.5 : 2)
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
      },
    })
    this.matId = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG_ID,
      side: THREE.DoubleSide,
      uniforms: zajednicko,
    })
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
    this.kontrole.addEventListener('change', () => {
      this.prljavo = true
      this.miran = 0
      this.maliSvez = false
    })
    this.kontrole.addEventListener('start', () => {
      this.kameraCilj = null
      this.pogled = null
      this.naOkretanje?.()
    })
    platno.addEventListener('webglcontextlost', (e) => e.preventDefault())
    platno.addEventListener('webglcontextrestored', () => (this.prljavo = true))

    platno.addEventListener('pointermove', this.naPokret)
    platno.addEventListener('pointerleave', () => this.naNadletanje?.(null, 0, 0))
    platno.addEventListener('pointerdown', (e) => (this.dole = [e.clientX, e.clientY]))
    platno.addEventListener('pointerup', this.naPustanje)

    this.pratilac = new ResizeObserver(() => this.velicina())
    this.pratilac.observe(platno.parentElement ?? platno)
    this.velicina()
    this.uKadar('spreda', true)
  }

  async ucitaj(urlModel: string, urlDelovi: string, napredak?: (p: number) => void) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [gltf, meta] = await Promise.all([
      loader.loadAsync(urlModel, (e) => napredak?.(e.total ? e.loaded / e.total : 0)),
      fetch(urlDelovi).then((o) => o.json() as Promise<{ phaseMax: number; parts: Deo[] }>),
    ])
    this.mat.uniforms.uFazaMax.value = meta.phaseMax
    for (const d of meta.parts) {
      this.delovi.push(d)
      if (!this.poId.has(d.id)) this.poId.set(d.id, [])
      this.poId.get(d.id)!.push(d)
      this.stanje[(N + d.gid) * 4] = d.kindCode
      this.stanje[(N + d.gid) * 4 + 1] = 0.5
      this.stanje[(N + d.gid) * 4 + 2] = BLEDE.has(d.id) ? 0.8 : 0
      this.stanje[(N + d.gid) * 4 + 3] = d.sides.includes('L') ? 1 : 0 // razdvaja levu i desnu konturu
    }
    gltf.scene.updateMatrixWorld(true)
    const cvorovi: THREE.Mesh[] = []
    gltf.scene.traverse((o) => (o as THREE.Mesh).isMesh && cvorovi.push(o as THREE.Mesh))
    for (const m of cvorovi) {
      const g = this.prevedi(m.geometry)
      const { layer, side } = this.podaciCvora(m)
      const grupa = new THREE.Group()
      const levi = new THREE.Mesh(g, this.mat)
      levi.matrixAutoUpdate = false
      levi.matrix.copy(m.matrixWorld)
      levi.frustumCulled = false
      grupa.add(levi)
      if (side === 'L') {
        const desni = new THREE.Mesh(g, this.mat)
        desni.matrixAutoUpdate = false
        desni.matrix.makeScale(-1, 1, 1).multiply(m.matrixWorld)
        desni.frustumCulled = false
        grupa.add(desni)
      }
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
  private prevedi(g: THREE.BufferGeometry) {
    const o = new THREE.BufferGeometry()
    o.setIndex(g.index)
    o.setAttribute('position', g.attributes.position)
    o.setAttribute('normal', g.attributes.normal)
    o.setAttribute('aBoja', g.attributes.color)
    const n = g.attributes.position.count
    o.setAttribute('aVlakno', g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    const deo = new Float32Array(n)
    const u1 = g.attributes.uv1
    if (u1) for (let i = 0; i < n; i++) deo[i] = Math.round((u1.getX(i) * 65535) / 64)
    o.setAttribute('aDeo', new THREE.BufferAttribute(deo, 1))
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
        : kost || d.layer >= this.sloj ? 1 : 0
      this.cilj[i + 3] = ima ? (misic && a > 0 ? Math.max(0, 0.62 - a) * 0.95 : kost && this.sloj > 1 ? 0.15 : d.kindCode === 2 ? 0.75 : 1) : 0
      if (d.kindCode === 6) {
        this.cilj[i + 2] = d.region === 'postolje' || this.sloj === 1 ? 1 : 0
        this.cilj[i + 3] = 1
      }
      this.stanje[(N + d.gid) * 4 + 1] = ima ? a : 0.5
    }
    this.miran = 0
    this.maliSvez = false
    this.prljavo = true
  }

  // ------------------------------------------------------------------ kamera

  /** koliko ivica ekrana zauzimaju paneli: figura se centrira u ostatku */
  postaviMargine(m: Margine) {
    this.margine = m
    this.velicina()
    if (this.pogled) this.uKadar(this.pogled, true)
  }

  get slobodno() {
    const { levo, desno, gore, dole } = this.margine
    return { l: levo, t: gore, r: Math.max(levo + 40, this.w - desno), b: Math.max(gore + 40, this.h - dole) }
  }

  uKadar(p: Pogled, odmah = false) {
    this.pogled = p
    const ugao = THREE.MathUtils.degToRad(UGAO[p])
    const d = this.udaljenost()
    this.leti(new THREE.Vector3(Math.sin(ugao) * d, 0.98, Math.cos(ugao) * d), new THREE.Vector3(0, 0.825, 0), odmah)
  }

  private udaljenost() {
    const t = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2))
    const s = this.slobodno
    return Math.max((0.985 * this.h) / (t * (s.b - s.t)), (0.56 * this.h) / (t * (s.r - s.l)))
  }

  /** kamera na stranu sa koje se izabrani delovi najbolje vide */
  kadrirajDelove(idjevi: string[], priblizi = 0) {
    const delovi = idjevi.flatMap((id) => this.poId.get(id) ?? [])
    if (!delovi.length) return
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
    const meta = new THREE.Vector3(0, THREE.MathUtils.lerp(0.825, k ? y / k : 0.825, Math.min(1, priblizi * 1.6)), 0)
    this.leti(new THREE.Vector3(Math.sin(ugao) * d, meta.y + 0.155, Math.cos(ugao) * d), meta)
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
    this.r.setClearColor(0x000000, 0)
    for (let i = 0; i < 12; i++) {
      const u = (i * Math.PI) / 6
      kam.position.set(Math.sin(u) * 5.2, 1, Math.cos(u) * 5.2)
      kam.lookAt(0, 0.9, 0)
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

  private leti(poz: THREE.Vector3, meta: THREE.Vector3, odmah = false) {
    if (odmah) {
      this.kamera.position.copy(poz)
      this.kontrole.target.copy(meta)
      this.kontrole.update()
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
    const W = Math.round(w * this.dpr)
    const H = Math.round(h * this.dpr)
    this.r.setSize(W, H, false)
    this.platno.style.width = `${w}px`
    this.platno.style.height = `${h}px`
    this.kamera.aspect = w / h
    const s = this.slobodno
    this.kamera.setViewOffset(w, h, w / 2 - (s.l + s.r) / 2, h / 2 - (s.t + s.b) / 2, w, h)
    this.kamera.updateProjectionMatrix()
    this.kontrole.maxDistance = Math.max(9, this.udaljenost() * 1.3)
    this.rtBoja?.dispose()
    this.rtId?.dispose()
    this.rtBoja = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType })
    this.rtId = new THREE.WebGLRenderTarget(W, H, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType),
    })
    const mw = Math.min(640, w)
    const mh = Math.round((mw * h) / w)
    this.rtMali.setSize(mw, mh)
    this.mali = new Uint8Array(mw * mh * 4)
    this.maliSvez = false
    this.matSlika.uniforms.uPx.value.set(1 / W, 1 / H)
    this.matSlika.uniforms.uDebljina.value = Math.max(0.75, this.dpr * 0.62)
    this.prljavo = true
  }

  private petlja = (t: number) => {
    this.raf = requestAnimationFrame(this.petlja)
    const dt = Math.min(0.05, (t - this.proslo) / 1000)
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
      if (Math.abs(dth) < 0.002 && Math.abs(s1.radius - s0.radius) < 0.003) this.kameraCilj = null
      this.prljavo = true
    }
    this.kontrole.update()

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
      this.crtaj()
      this.naPromenu?.(false)
      this.pratiBrzinu(t - this.proslaSlika)
      this.proslaSlika = t
    }
    this.miran += dt
    if (!this.maliSvez && this.miran > 0.06) this.osveziMali()
  }

  private proslaSlika = 0

  /** ako uređaj ne stiže, spusti oštrinu umesto da secka */
  private pratiBrzinu(ms: number) {
    if (ms > 250) return
    this.sporo = ms > 34 ? this.sporo + 1 : Math.max(0, this.sporo - 1)
    if (this.sporo > 25 && this.dpr > 1) {
      this.sporo = 0
      this.dpr = Math.max(1, this.dpr * 0.8)
      this.velicina()
    }
  }

  private sve(m: THREE.Material, cilj = false) {
    for (const [sloj, grupe] of this.slojevi)
      for (const g of grupe) {
        g.visible = sloj >= 4 || sloj === 0 || sloj >= this.sloj || (!cilj && this.uPrelazu(sloj))
        for (const c of g.children) (c as THREE.Mesh).material = m
      }
  }

  private uPrelazu(sloj: number) {
    return this.delovi.some((d) => d.layer === sloj && Math.max(this.stanje[d.gid * 4 + 2], this.cilj[d.gid * 4 + 2]) > 0.02)
  }

  private crtaj() {
    const r = this.r
    this.sve(this.matId)
    r.setRenderTarget(this.rtId)
    r.setClearColor(0x000000, 0)
    r.clear()
    r.render(this.scena, this.kamera)
    this.sve(this.mat)
    r.setRenderTarget(this.rtBoja)
    r.clear()
    r.render(this.scena, this.kamera)
    r.setRenderTarget(null)
    const u = this.matSlika.uniforms
    u.tBoja.value = this.rtBoja.texture
    u.tId.value = this.rtId.texture
    u.tDubina.value = this.rtId.depthTexture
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
    this.naPromenu?.(true)
  }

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
    const f = this.v2.copy(this.kamera.position).sub(v).normalize().dot(this.v3.set(...s.n))
    v.project(this.kamera)
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, f }
  }
  private v1 = new THREE.Vector3()
  private v2 = new THREE.Vector3()
  private v3 = new THREE.Vector3()

  /** najbolje vidljivo mesto za natpis, posebno za levu i desnu stranu ekrana */
  sidra(idjevi: string[]): { leva: Sidro | null; desna: Sidro | null } {
    const osa = this.osaX()
    const naj = { leva: null as Sidro | null, desna: null as Sidro | null }
    const ocene = { leva: 0, desna: 0 }
    for (const id of idjevi)
      for (const deo of this.poId.get(id) ?? [])
        for (const a of deo.anchors)
          for (const s of deo.sides.includes('L') ? [1, -1] : [1]) {
            const k: Sidro = { deo, p: [a[0] * s, a[1], a[2]], n: [a[3] * s, a[4], a[5]] }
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
    const v = this.v1.set(0, this.kontrole.target.y, 0).project(this.kamera)
    return ((v.x + 1) / 2) * this.w
  }

  /** koliko piksela ima jedan metar u ravni tela */
  get metar() {
    return this.h / (2 * Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * this.kamera.position.distanceTo(this.kontrole.target))
  }

  // ------------------------------------------------------------------ miš i dodir

  private dole: [number, number] = [0, 0]

  private naPokret = (e: PointerEvent) => {
    if (e.buttons || e.pointerType === 'touch') return
    const b = this.platno.getBoundingClientRect()
    this.naNadletanje?.(this.deoNa(e.clientX - b.left, e.clientY - b.top), e.clientX - b.left, e.clientY - b.top)
  }

  private naPustanje = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.dole[0], e.clientY - this.dole[1]) > 6) return
    const b = this.platno.getBoundingClientRect()
    if (!this.maliSvez) this.osveziMali()
    this.naKlik?.(this.deoNa(e.clientX - b.left, e.clientY - b.top))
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
