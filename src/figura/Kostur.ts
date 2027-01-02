/**
 * Skelet figure: iz opisa položaja (gde su kukovi, šake, stopala, kuda gleda dlan) računa krute
 * transformacije svih kostiju. Kože nema; mišiće pomera shader, istim težinama kojima je napravljen
 * osnovni stav, pa se figura u mirovanju ne menja.
 *
 * Prostor: x ka levoj strani figure, y gore, z napred. Udovi se zadaju za jednu stranu, x je tada
 * „upolje"; desna strana je isti račun u ogledalu.
 */
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Nacin } from './Tok'

export type V3 = [number, number, number]

export interface KosturPodaci {
  kosti: string[]
  sredina: number
  zglobovi: Record<string, V3>
  stav: { M: number[][]; L: number[][]; D: number[][] }
}

/** ruka: ili mesto hvata `s` (lakat pokazuje ka `lakat`), ili pravci nadlaktice `n` i podlaktice `p` */
export interface Ruka {
  /** mere su u prostoru te kosti (kao da figura stoji uspravno), a ne u prostoru sobe */
  prema?: 'grudi' | 'glava' | 'karlica' | 'butina'
  s?: V3
  n?: V3
  p?: V3
  lakat?: V3
  /** kuda gleda dlan */
  dlan: V3
  /** pravac šipke kroz šaku; bez njega šaka prati podlakticu */
  osa?: V3
  /** kuda idu prsti, kad je šaka oslonjena o pod ili zid */
  prst?: V3
  /** savijanje šake ka dlanu (+) ili nadlanici (-), stepeni */
  zglob?: number
  /** -1 otvorena šaka, 0 opuštena, 1 pesnica */
  prsti?: number
  /** podizanje i guranje ramena napred, stepeni */
  rame?: [number, number]
}
/** noga: ili mesto jastučića stopala `s`, ili pravci butine `b` i potkolenice `g` */
export interface Noga {
  s?: V3
  b?: V3
  g?: V3
  /** kuda gleda koleno */
  kol?: V3
  /** okret prstiju upolje; nagib stopala: + peta gore, - prsti gore */
  okret?: number
  peta?: number
  /** uz `b` i `g`: opružanje stopala od pravog ugla */
  sk?: number
}
export interface Polozaj {
  /** sredina između kukova */
  kuk: V3
  /** karlica: nagnuta napred, na stranu, okrenuta */
  trup: V3
  /** grudi u odnosu na karlicu */
  kicma: V3
  /** glava u odnosu na grudi */
  glava: V3
  noge: { L: Noga; D: Noga }
  ruke: { L: Ruka; D: Ruka }
}
/**
 * Kuda idu šake između početka i kraja: pravo (šipka, sajla), pravo sa blagim lukom (`izboci`: odstupanje
 * na sredini puta), ili kružno oko ose poluge (`osovina`: visina i dubina u sobi).
 */
export type Put = 'pravo' | { izboci: V3 } | { osovina: [number, number] }

export type Strana = 'L' | 'D'
export const STRANE: Strana[] = ['L', 'D']

interface ResenaRuka {
  /** mesto hvata u sobi */
  G: Vector3
  /** u prostoru grudi: pravci nadlaktice i podlaktice, osa lakta, okret šake */
  n: Vector3
  p: Vector3
  osa: Vector3
  q: Quaternion
  /** šta šaka drži, u sobi: pravac šipke i kuda gleda dlan; okret šake se tada računa u svakom položaju */
  drska: { osa: Vector3; dlan: Vector3 } | null
  prsti: number
  rame: [number, number]
  /** zadata u sobi: kad se trup nagne, ruka i dalje visi kako je visila */
  uSobi: boolean
}
interface ResenaNoga {
  /** jastučić stopala, ako je stopalo oslonjeno */
  s: Vector3 | null
  Rf: Quaternion
  prsti: Quaternion
  /** pravci butine i potkolenice i osa kolena, u prostoru karlice */
  b: Vector3
  g: Vector3
  osa: Vector3
}
/** položaj sveden na uglove i mesta, spreman da se spaja sa drugim */
export interface Reseno {
  kuk: Vector3
  karlica: Quaternion
  grudi: Quaternion
  glava: Quaternion
  noge: Record<Strana, ResenaNoga>
  ruke: Record<Strana, ResenaRuka>
}

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
/** izvorni položaj stoji ovoliko ispod nule; u vežbama je pod na nuli */
const TLO = 0.035
const NA_POD = new Matrix4().makeTranslation(0, TLO, 0)
const MIR = new Matrix4().makeScale(-1, 1, 1)
const v = (a: V3) => new Vector3(...a)
export const okretOko = (osa: Vector3, stepeni: number) => new Quaternion().setFromAxisAngle(osa, MathUtils.degToRad(stepeni))
const ugaoTrupa = ([napred, bocno, okret]: V3) =>
  okretOko(Y, okret).multiply(okretOko(Z, bocno)).multiply(okretOko(X, napred))

/** isti okret viđen u ogledalu (leva i desna strana) */
export const uOgledalu = (q: Quaternion) => new Quaternion(q.x, -q.y, -q.z, q.w)

/** kruta transformacija koja tačku p nosi u q */
const postavi = (rot: Quaternion, p: Vector3, q: Vector3) =>
  new Matrix4().makeRotationFromQuaternion(rot).setPosition(q.clone().sub(p.clone().applyQuaternion(rot)))
const rotacija = (m: Matrix4) => new Quaternion().setFromRotationMatrix(m)
/** okvir: prva osa e, druga h upravna na nju */
function okvir(e: Vector3, h: Vector3) {
  const a = e.clone().normalize()
  const b = h.clone().addScaledVector(a, -h.dot(a)).normalize()
  return new Matrix4().makeBasis(a, b, a.clone().cross(b))
}
const izOkvira = (e1: Vector3, h1: Vector3, e0: Vector3, h0: Vector3) =>
  rotacija(okvir(e1, h1).multiply(okvir(e0, h0).transpose()))

/** osa savijanja između dva segmenta; kod skoro opruženog zgloba odlučuje kuda pokazuje koleno ili lakat */
function osaZgloba(a: Vector3, b: Vector3, ka: Vector3) {
  const c = a.clone().cross(b)
  const t = MathUtils.smoothstep(c.length(), 0.1, 0.4)
  return c.normalize().multiplyScalar(t).addScaledVector(ka.clone().cross(a.clone().add(b)).normalize(), 1 - t).normalize()
}

const RODITELJ: Record<string, string> = {
  pojas: 'grudi', nadlaktica: 'pojas', lakatna: 'nadlaktica', zbica: 'lakatna', saka: 'zbica',
  butina: 'karlica', casica: 'butina', cevanica: 'butina', stopalo: 'cevanica', nozni_prsti: 'stopalo',
}
const PRST = { otvoreno: [-14, -16, -8], opusteno: [11, 24, 13] }
const SKUPI = [4, 1, -2, -5]
const KA_DLANU = new Vector3(-0.8, 0, 0.6)
/** opušten palac */
const PALAC = [13, 10, 16]
/** savijanje prstiju [kažiprst…mali][članak] i palca [tri zgloba, popreko], stepeni */
interface Stisak {
  prsti: number[][]
  palac: number[]
}
/** hvat: poluprečnik drške, debljina prstiju po člancima i koliko se savija svaki zglob prsta [najmanje, najviše] */
const DRSKA = 0.0145
const MESO = [0.0078, 0.0072, 0.0062]
const SAVIJANJE = [[54, 78], [76, 95], [36, 54]]
/** koliko šipka sme da legne ukoso preko dlana, u odnosu na liniju zglavaka, stepeni */
const KOSO = [-9, 11]

export class Kostur {
  readonly broj: number
  private z: Record<string, Vector3> = {}
  private imena: string[]
  private udovi: string[]
  /** osnovni stav i trenutni položaj, po dva teksela na kost */
  readonly tekseli: Float32Array
  readonly matrice: Matrix4[]
  /** gde su šake (mesto hvata i pravac šipke) i stopala u poslednjem računu, za opremu */
  hvat = { L: new Vector3(), D: new Vector3() }
  osaHvata = { L: new Vector3(), D: new Vector3() }
  /** koliko je traženi položaj van domašaja: za proveru vežbi */
  greske: string[] = []

  constructor(private p: KosturPodaci) {
    for (const [k, a] of Object.entries(p.zglobovi)) {
      this.z[k] = v(a)
      if (!/_smer$/.test(k)) this.z[k].y += TLO
    }
    // kad se dlan okreće, lakatna kost se malo izmakne u stranu, pa šaka ostaje na sredini podlaktice
    this.z.zbica_osa.lerp(this.z.saka, 0.7)
    this.imena = p.kosti.slice(0, p.sredina)
    this.udovi = p.kosti.slice(p.sredina)
    this.broj = p.sredina + 2 * this.udovi.length
    this.tekseli = new Float32Array(this.broj * 2 * 2 * 4)
    const m = (l: number[][]) => l.map((a) => new Matrix4().set(...(a as Parameters<Matrix4['set']>)))
    this.matrice = [...m(p.stav.M), ...m(p.stav.L), ...m(p.stav.D)]
    this.osnova = this.matrice.map((x) => x.clone())
    this.upisi(0, this.osnova)
    this.upisi(1, this.osnova)
  }
  readonly osnova: Matrix4[]

  /** redni broj roditelja, zbog znaka kvaterniona */
  private roditelj(i: number): number {
    const s = this.p.sredina
    if (i < s) return i - 1
    const ime = this.udovi[(i - s) % this.udovi.length]
    const pomak = i - ((i - s) % this.udovi.length)
    const r = RODITELJ[ime] ?? (ime === 'palac0' || /^prst\d0$/.test(ime) ? 'saka' : ime.slice(0, -1) + (+ime.slice(-1) - 1))
    const u = this.udovi.indexOf(r)
    return u >= 0 ? pomak + u : this.imena.indexOf(r)
  }

  /** dualni kvaternioni u red teksture */
  upisi(red: 0 | 1, m: Matrix4[]) {
    const t = this.tekseli
    const o = red * this.broj * 8
    const gotovo = new Array<Quaternion | undefined>(this.broj)
    const q = (i: number): Quaternion => {
      if (gotovo[i]) return gotovo[i]!
      const a = rotacija(m[i])
      const r = this.roditelj(i)
      if (r >= 0 && q(r).dot(a) < 0) a.set(-a.x, -a.y, -a.z, -a.w)
      return (gotovo[i] = a)
    }
    for (let i = 0; i < this.broj; i++) {
      const r = q(i)
      const [x, y, z] = [m[i].elements[12], m[i].elements[13], m[i].elements[14]]
      t.set([
        r.x, r.y, r.z, r.w,
        0.5 * (x * r.w + y * r.z - z * r.y),
        0.5 * (-x * r.z + y * r.w + z * r.x),
        0.5 * (x * r.y - y * r.x + z * r.w),
        -0.5 * (x * r.x + y * r.y + z * r.z),
      ], o + i * 8)
    }
  }

  /** ista računica kao u shaderu, za jednu tačku osnovnog stava (natpisi) */
  pomeri(tacka: Vector3, normala: Vector3, kosti: number[], tezine: number[]) {
    const mesaj = (red: number) => {
      const a = new Float64Array(8)
      kosti.forEach((k, i) => {
        for (let c = 0; c < 8; c++) a[c] += tezine[i] * this.tekseli[(red * this.broj + k) * 8 + c]
      })
      const n = Math.hypot(a[0], a[1], a[2], a[3])
      const q = new Quaternion(a[0] / n, a[1] / n, a[2] / n, a[3] / n)
      const d = new Quaternion(a[4] / n, a[5] / n, a[6] / n, a[7] / n)
      const t = d.multiply(q.clone().conjugate())
      return { q, t: new Vector3(2 * t.x, 2 * t.y, 2 * t.z) }
    }
    const a = mesaj(0)
    const b = mesaj(1)
    const nazad = a.q.conjugate()
    tacka.sub(a.t).applyQuaternion(nazad).applyQuaternion(b.q).add(b.t)
    normala.applyQuaternion(nazad).applyQuaternion(b.q)
  }

  /** opis -> uglovi i mesta */
  resi(p: Polozaj): Reseno {
    this.greske = []
    const karlica = ugaoTrupa(p.trup)
    const grudi = ugaoTrupa(p.kicma)
    const glava = ugaoTrupa(p.glava)
    this.trup(v(p.kuk), karlica, grudi, glava)
    const R = { kuk: v(p.kuk), karlica, grudi, glava, noge: {}, ruke: {} } as Reseno
    for (const k of STRANE) {
      const out = new Map<string, Matrix4>()
      R.noge[k] = this.resiNogu(p.noge[k], this.kruto('karlica', k), k)
      this.noga(R.noge[k], this.kruto('karlica', k), out, k)
      R.ruke[k] = this.resiRuku(p.ruke[k], this.kruto('grudi', k), out.get('butina')!, k)
    }
    return R
  }

  /** uglovi i mesta -> kosti; `pravo`: šaka drži zadato mesto, a ruka se savija prema njoj; inače po luku zgloba */
  primeni(R: Reseno, pravo = false): Matrix4[] {
    const { matrice: m } = this
    this.greske = []
    this.trup(R.kuk, R.karlica, R.grudi, R.glava)
    const s = this.p.sredina
    const n = this.udovi.length
    for (const k of STRANE) {
      const out = new Map<string, Matrix4>()
      this.noga(R.noge[k], this.kruto('karlica', k), out, k)
      this.ruka(R.ruke[k], this.kruto('grudi', k), out, k, pravo)
      this.udovi.forEach((ime, i) => {
        const a = out.get(ime)!
        m[s + (k === 'D' ? n : 0) + i].copy(k === 'D' ? MIR.clone().multiply(a).multiply(MIR) : a)
      })
    }
    this.upisi(1, m.map((x) => x.clone().multiply(NA_POD)))
    return m
  }

  private trup(kuk: Vector3, Rk: Quaternion, grudi: Quaternion, glava: Quaternion) {
    const Rg = Rk.clone().multiply(grudi)
    this.matrice[0].copy(postavi(Rk, new Vector3(0, this.z.butina.y, this.z.butina.z), kuk))
    const g = this.imena.indexOf('grudi')
    this.lanac(0, g, Rk, Rg)
    this.lanac(g, this.imena.length - 1, Rg, Rg.clone().multiply(glava))
  }

  /** središnja kost u prostoru jedne strane tela */
  private kruto(ime: string, strana: Strana) {
    const a = this.matrice[this.imena.indexOf(ime)]
    return strana === 'D' ? MIR.clone().multiply(a).multiply(MIR) : a
  }

  /** mesto na kosti, zadato u uspravnom položaju (x upolje) -> mesto u sobi */
  naKosti(ime: string, strana: Strana, p: V3, pravac = false) {
    const u = this.udovi.indexOf(ime)
    const a = u < 0 ? this.matrice[this.imena.indexOf(ime)] : this.matrice[this.p.sredina + (strana === 'D' ? this.udovi.length : 0) + u]
    const x = v(p)
    if (strana === 'D') x.x *= -1
    return pravac ? x.applyQuaternion(rotacija(a)) : x.applyMatrix4(a)
  }

  private lanac(od: number, do_: number, A: Quaternion, B: Quaternion) {
    for (let k = od + 1; k <= do_; k++) {
      const j = this.z[this.imena[k]]
      const R = A.clone().slerp(B, (k - od) / (do_ - od))
      this.matrice[k].copy(postavi(R, j, j.clone().applyMatrix4(this.matrice[k - 1])))
    }
  }

  /** zglob u sredini dva segmenta: vraća koleno/lakat i cilj doveden u domašaj */
  private dveKosti(od: Vector3, cilj: Vector3, a: number, b: number, ka: Vector3, ko: string, meko = 0) {
    const e = cilj.clone().sub(od)
    const L = e.length()
    e.normalize()
    const najvise = 0.9992 * (a + b)
    const najmanje = Math.abs(a - b) + 0.12
    if (L > najvise + 0.02) this.greske.push(`${ko} ne doseže ${Math.round((L - najvise) * 1000)} mm`)
    // `meko`: ruka se opružava postepeno, umesto da lakat trzne kad dohvat ponestane
    const l = L > najvise - meko && meko ? najvise - meko * Math.exp((najvise - meko - L) / meko) : MathUtils.clamp(L, najmanje, najvise)
    const upravno = ka.clone().addScaledVector(e, -ka.dot(e)).normalize()
    const c = (a * a + l * l - b * b) / (2 * a * l)
    const sredina = od.clone().addScaledVector(e, a * c).addScaledVector(upravno, a * Math.sqrt(Math.max(0, 1 - c * c)))
    return { sredina, kraj: od.clone().addScaledVector(e, l), osa: upravno.cross(e).normalize() }
  }

  private resiNogu(n: Noga, karlica: Matrix4, strana: Strana): ResenaNoga {
    const { butina: hip, cevanica: kne, stopalo: ank } = this.z
    const h = hip.clone().applyMatrix4(karlica)
    const f0 = ank.clone().sub(kne)
    const nazad = rotacija(karlica).conjugate()
    const u = (b: Vector3, g: Vector3, osa: Vector3) => ({ b: b.applyQuaternion(nazad), g: g.applyQuaternion(nazad), osa: osa.applyQuaternion(nazad) })
    if (n.s) {
      const okret = okretOko(Y, n.okret ?? 8)
      const nagib = n.peta ?? 0
      const Rf = okret.clone().multiply(okretOko(X, nagib))
      const s = v(n.s)
      const r = this.stopaloPa(h, s, Rf, v(n.kol ?? [0.25, 0, 1]), strana)
      return { s, Rf, prsti: nagib > 0 && nagib < 75 ? okret : Rf, ...u(r.k.clone().sub(h).normalize(), r.t.clone().sub(r.k).normalize(), r.osa) }
    }
    const b = v(n.b!).normalize()
    const g = v(n.g!).normalize()
    const osa = osaZgloba(b, g, v(n.kol ?? [0.1, 0, 1]))
    const Rf = izOkvira(g, osa, f0, X).multiply(okretOko(X, n.sk ?? 0))
    return { s: null, Rf, prsti: Rf, ...u(b, g, osa) }
  }

  private stopaloPa(h: Vector3, s: Vector3, Rf: Quaternion, kol: Vector3, strana: Strana) {
    const { butina: hip, cevanica: kne, stopalo: ank, nozni_prsti: ball } = this.z
    const cilj = s.clone().add(ank.clone().sub(ball).applyQuaternion(Rf))
    const r = this.dveKosti(h, cilj, kne.distanceTo(hip), ank.distanceTo(kne), kol, `noga ${strana}`)
    return { k: r.sredina, t: r.kraj, osa: r.osa }
  }

  private noga(n: ResenaNoga, karlica: Matrix4, out: Map<string, Matrix4>, strana: Strana) {
    const { butina: hip, cevanica: kne, stopalo: ank, nozni_prsti: ball } = this.z
    const h = hip.clone().applyMatrix4(karlica)
    const Rk = rotacija(karlica)
    let k: Vector3
    let t: Vector3
    let osa = n.osa.clone().applyQuaternion(Rk)
    if (n.s) {
      // koleno ostaje u ravni u kojoj je bilo: pravac kolena je upravan na osu
      const e = n.b.clone().add(n.g).applyQuaternion(Rk)
      const r = this.stopaloPa(h, n.s, n.Rf, e.cross(osa), strana)
      ;({ k, t, osa } = r)
    } else {
      k = h.clone().addScaledVector(n.b.clone().applyQuaternion(Rk), kne.distanceTo(hip))
      t = k.clone().addScaledVector(n.g.clone().applyQuaternion(Rk), ank.distanceTo(kne))
    }
    const RB = izOkvira(k.clone().sub(h), osa, kne.clone().sub(hip), X)
    const RG = izOkvira(t.clone().sub(k), osa, ank.clone().sub(kne), X)
    out.set('butina', postavi(RB, hip, h))
    out.set('cevanica', postavi(RG, kne, k))
    const c = kne.clone().add(new Vector3(0, 0.006, 0.03))
    out.set('casica', postavi(RB.clone().slerp(RG, 0.45), c, c.clone().applyMatrix4(postavi(RB.clone().slerp(RG, 0.5), kne, k))))
    const stopalo = postavi(n.Rf, ank, t)
    out.set('stopalo', stopalo)
    out.set('nozni_prsti', postavi(n.prsti, ball, ball.clone().applyMatrix4(stopalo)))
  }

  private saka0!: { l: Vector3; d: Vector3; k: Vector3; hvat: Vector3; koso: number; znak: number }
  private izvornaSaka() {
    if (this.saka0) return this.saka0
    const { saka: wri, prst10, prst20, prst30, prst40 } = this.z
    // duž srednjeg prsta, od kažiprsta ka malom prstu, i kuda gleda dlan
    const l = prst20.clone().add(prst30).multiplyScalar(0.5).sub(wri)
    const k = prst40.clone().sub(prst10).normalize()
    const d = k.clone().cross(l).normalize()
    if (d.z < 0) d.negate()
    const lj = l.clone().normalize()
    return (this.saka0 = {
      l, d, k,
      // šipka leži na korenu prstiju, malo ka dlanu
      hvat: prst20.clone().add(prst30).multiplyScalar(0.5).addScaledVector(d, 0.0235).addScaledVector(lj, -0.014),
      koso: MathUtils.radToDeg(Math.asin(k.dot(lj))),
      znak: Math.sign(l.clone().cross(d).dot(k)),
    })
  }

  /**
   * Okret šake koja drži šipku. Kad podlaktica nije uspravna na šipku, pola te razlike primi dlan (šipka
   * legne malo ukoso), a pola ručje, pa zglob ostaje skoro prav.
   */
  private okretSake(f: Vector3, { osa, dlan }: { osa: Vector3; dlan: Vector3 }) {
    const s0 = this.izvornaSaka()
    const o = osa.clone()
    if (f.clone().cross(dlan).multiplyScalar(s0.znak).dot(o) < 0) o.negate()
    const s = f.dot(o)
    const razlika = MathUtils.radToDeg(Math.asin(MathUtils.clamp(s, -1, 1))) - s0.koso
    const u = MathUtils.degToRad(s0.koso + MathUtils.clamp(razlika / 2, KOSO[0], KOSO[1]))
    const l = f.clone().addScaledVector(o, -s).normalize().multiplyScalar(Math.cos(u)).addScaledVector(o, Math.sin(u))
    const d = o.clone().cross(l).normalize()
    if (d.dot(dlan) < 0) d.negate()
    return izOkvira(l, d, s0.l, s0.d)
  }

  /** savijanje jednog članka prsta oko njegovog zgloba, u izvornom položaju šake */
  private clanak(k: number, i: number, ugao: number, skupi = 1) {
    const ime = `prst${k}${i}`
    const rot = okretOko(Z.clone().cross(this.z[`${ime}_smer`]).normalize(), -ugao)
    if (i === 0) rot.premultiply(okretOko(Z, SKUPI[k - 1] * skupi))
    return postavi(rot, this.z[ime], this.z[ime])
  }
  private clanakPalca(i: number, ugao: number, upreko = 0) {
    const ime = `palac${i}`
    const dir = this.z[`${ime}_smer`]
    const osa = KA_DLANU.clone().cross(dir).normalize()
    const rot = okretOko(osa, -ugao)
    if (upreko) rot.premultiply(okretOko(dir.clone().cross(osa).normalize(), upreko))
    return postavi(rot, this.z[ime], this.z[ime])
  }

  private stisci = new Map<number, Stisak>()
  /** kako se prsti zatvore oko drške koja preko dlana leži pod uglom `koso` */
  private stisak(koso: number): Stisak {
    const korak = 3
    const n = Math.floor(koso / korak)
    const uzmi = (j: number) => {
      if (!this.stisci.has(j)) this.stisci.set(j, this.zatvori(j * korak))
      return this.stisci.get(j)!
    }
    const [a, b, t] = [uzmi(n), uzmi(n + 1), koso / korak - n]
    return { prsti: a.prsti.map((p, k) => p.map((u, i) => MathUtils.lerp(u, b.prsti[k][i], t))), palac: a.palac.map((u, i) => MathUtils.lerp(u, b.palac[i], t)) }
  }
  private zatvori(koso: number): Stisak {
    const s0 = this.izvornaSaka()
    const l = s0.l.clone().normalize()
    const popreko = s0.k.clone().addScaledVector(l, -s0.k.dot(l)).normalize()
    const u = MathUtils.degToRad(koso)
    const osa = popreko.multiplyScalar(Math.cos(u)).addScaledVector(l, Math.sin(u))
    /** najmanje rastojanje članka od ose drške */
    const dodir = (a: Vector3, b: Vector3) => {
      const [p, q] = [a, b].map((x) => x.clone().sub(s0.hvat)).map((x) => x.addScaledVector(osa, -x.dot(osa)))
      const e = q.clone().sub(p)
      return p.addScaledVector(e, MathUtils.clamp(-p.dot(e) / e.lengthSq(), 0, 1)).length()
    }
    const vrh = (ime: string, m: number) => this.z[ime].clone().addScaledVector(this.z[`${ime}_smer`], m / this.z[`${ime}_smer`].length())
    const kosti: Vector3[][] = []
    const prsti = [1, 2, 3, 4].map((k) => {
      const tacke = [this.z[`prst${k}0`], this.z[`prst${k}1`], this.z[`prst${k}2`], vrh(`prst${k}2`, 0.02)]
      let M = new Matrix4()
      const mesta = [tacke[0].clone()]
      const uglovi = [0, 1, 2].map((i) => {
        const pre = M
        const na = (g: number) => pre.clone().multiply(this.clanak(k, i, g))
        const slobodno = (g: number) => {
          const m = na(g)
          return dodir(tacke[i].clone().applyMatrix4(m), tacke[i + 1].clone().applyMatrix4(m)) > DRSKA + MESO[i]
        }
        // zatvaraj dok članak ne nalegne na dršku
        let [g] = SAVIJANJE[i]
        while (g < SAVIJANJE[i][1] && slobodno(g + 2)) g += 2
        M = na(g)
        mesta.push(tacke[i + 1].clone().applyMatrix4(M))
        return g
      })
      kosti.push(mesta)
      return uglovi
    })
    // susedni prsti se drže zajedno
    const sam = prsti.map((p) => p.slice())
    prsti.forEach((p, k) => p.forEach((u, i) => (p[i] = 0.45 * u + 0.55 * ((sam[Math.max(0, k - 1)][i] + sam[Math.min(3, k + 1)][i]) / 2))))
    // palac: jagodica leži na srednjem članku kažiprsta i srednjeg prsta
    const naPrstu = (k: number, t: number) => {
      const p = kosti[k][1].clone().lerp(kosti[k][2], t)
      const od = p.clone().sub(s0.hvat)
      return p.add(od.addScaledVector(osa, -od.dot(osa)).normalize().multiplyScalar(MESO[1] + 0.008))
    }
    const cilj = naPrstu(0, 0.75).lerp(naPrstu(1, 0.75), 0.45)
    const P = [this.z.palac0, this.z.palac1, this.z.palac2, vrh('palac2', 0.019)]
    const cena = (g: number[]) => {
      let M = new Matrix4()
      let c = 0
      for (let i = 0; i < 3; i++) {
        M = M.multiply(this.clanakPalca(i, g[i], i ? 0 : g[3]))
        const [a, b] = [P[i].clone().applyMatrix4(M), P[i + 1].clone().applyMatrix4(M)]
        if (i) c += Math.max(0, DRSKA + 0.0088 - dodir(a, b)) ** 2 * 3e5
        if (i === 2) c += b.distanceToSquared(cilj) * 1e5
      }
      return c + ((g[0] - 20) ** 2 + (g[1] - 24) ** 2 + (g[2] - 32) ** 2 + g[3] ** 2) * 2.5e-3
    }
    const granice = [[-15, 60], [-5, 58], [-5, 75], [-35, 45]]
    // spuštanje u svim smerovima odjednom, da palac ne zapne u nezgodnom položaju
    let palac = [20, 24, 32, 0]
    let najbolje = cena(palac)
    for (let korak = 12; korak > 0.6; )
      najblizi: {
        for (let m = 0; m < 81; m++) {
          const p = palac.map((x, i) => MathUtils.clamp(x + ((Math.floor(m / 3 ** i) % 3) - 1) * korak, granice[i][0], granice[i][1]))
          const c = cena(p)
          if (c < najbolje - 1e-6) {
            palac = p
            najbolje = c
            break najblizi
          }
        }
        korak /= 2
      }
    return { prsti, palac }
  }

  /** lopatica prati ruku tek kad se nadlaktica digne tridesetak stepeni; n je u prostoru grudi */
  private pojas(n: Vector3, [gore, napred]: [number, number], grudi: Matrix4) {
    const sc = this.z.pojas
    const dizanje = MathUtils.radToDeg(Math.acos(MathUtils.clamp(-n.y, -1, 1)))
    const Rp = rotacija(grudi)
      .multiply(okretOko(Z, 0.19 * Math.max(0, dizanje - 28) + gore))
      .multiply(okretOko(Y, -(11 * n.z * Math.min(1, dizanje / 60) + napred)))
    return postavi(Rp, sc, sc.clone().applyMatrix4(grudi))
  }

  private resiRuku(r: Ruka, grudi: Matrix4, butina: Matrix4, strana: Strana): ResenaRuka {
    const { nadlaktica: sho, lakatna: elb, saka: wri } = this.z
    const a = elb.distanceTo(sho)
    const b = wri.distanceTo(elb)
    const s0 = this.izvornaSaka()
    const Mp = !r.prema ? new Matrix4() : r.prema === 'butina' ? butina : this.kruto(r.prema, strana)
    const Rp = rotacija(Mp)
    const pravac = (x: V3) => v(x).applyQuaternion(Rp)
    const drska = r.osa && !r.prst && !r.zglob ? { osa: pravac(r.osa).normalize(), dlan: pravac(r.dlan).normalize() } : null
    const saka = (f: Vector3) => {
      if (drska) return this.okretSake(f, drska)
      const dlan = pravac(r.dlan)
      if (r.prst) return izOkvira(pravac(r.prst), dlan, s0.l, s0.d)
      let l = f.clone()
      let d: Vector3
      if (r.osa) {
        const o = pravac(r.osa).normalize()
        l = f.clone().addScaledVector(o, -f.dot(o)).normalize()
        d = o.clone().cross(l)
        if (d.dot(dlan) < 0) d.negate()
      } else d = dlan.addScaledVector(l, -dlan.dot(l)).normalize()
      const R = izOkvira(l, d, s0.l, s0.d)
      if (r.zglob) R.premultiply(okretOko(l.clone().cross(d).normalize(), r.zglob))
      return R
    }
    const ka = pravac(r.lakat ?? [0.35, -0.25, -1])
    const nazad = rotacija(grudi).conjugate()
    const rame = r.rame ?? [0, 0]
    const cilj = r.s ? v(r.s).applyMatrix4(Mp) : null
    let n = cilj ? cilj.clone().sub(sho.clone().applyMatrix4(grudi)).normalize().applyQuaternion(nazad) : pravac(r.n!).normalize().applyQuaternion(nazad)
    let S!: Vector3
    let E!: Vector3
    let W!: Vector3
    let osa!: Vector3
    let Rs!: Quaternion
    if (cilj) {
      let f = cilj.clone().sub(sho.clone().applyMatrix4(grudi)).normalize()
      for (let i = 0; i < 9; i++) {
        S = sho.clone().applyMatrix4(this.pojas(n, rame, grudi))
        Rs = saka(f)
        W = cilj.clone().sub(s0.hvat.clone().sub(wri).applyQuaternion(Rs))
        const g = this.greske.length
        const x = this.dveKosti(S, W, a, b, ka, `ruka ${strana}`, 0.01)
        if (i < 8) this.greske.length = g
        f = x.kraj.clone().sub(x.sredina).normalize()
        n = x.sredina.clone().sub(S).normalize().applyQuaternion(nazad)
        ;({ sredina: E, kraj: W, osa } = x)
      }
    } else {
      S = sho.clone().applyMatrix4(this.pojas(n, rame, grudi))
      const f = pravac(r.p!).normalize()
      E = S.clone().addScaledVector(n.clone().applyQuaternion(rotacija(grudi)), a)
      W = E.clone().addScaledVector(f, b)
      osa = osaZgloba(E.clone().sub(S).normalize(), f, ka)
      Rs = saka(f)
    }
    return {
      G: s0.hvat.clone().sub(wri).applyQuaternion(Rs).add(W),
      n,
      p: W.clone().sub(E).normalize().applyQuaternion(nazad),
      osa: osa.clone().applyQuaternion(nazad),
      q: nazad.clone().multiply(Rs),
      drska,
      prsti: r.prsti ?? 1,
      rame,
      uSobi: !r.prema,
    }
  }

  private ruka(r: ResenaRuka, grudi: Matrix4, out: Map<string, Matrix4>, strana: Strana, pravo: boolean) {
    const { nadlaktica: sho, lakatna: elb, saka: wri, zbica: glavica, zbica_osa: stil } = this.z
    const a = elb.distanceTo(sho)
    const b = wri.distanceTo(elb)
    const s0 = this.izvornaSaka()
    const n0 = new Vector3(-1, 0, 0)
    const Rg = rotacija(grudi)
    const pojas = this.pojas(r.n, r.rame, grudi)
    out.set('pojas', pojas)
    const S = sho.clone().applyMatrix4(pojas)
    let Rs = Rg.clone().multiply(r.q)
    let osa = r.osa.clone().applyQuaternion(Rg)
    let E = S.clone().addScaledVector(r.n.clone().applyQuaternion(Rg), a)
    let W = E.clone().addScaledVector(r.p.clone().applyQuaternion(Rg), b)
    const lakat = E.clone().sub(S).normalize().sub(W.clone().sub(E).normalize())
    const g0 = this.greske.length
    for (let i = r.drska ? 5 : 1; i > 0; i--) {
      if (r.drska) Rs = this.okretSake(W.clone().sub(E).normalize(), r.drska)
      if (!pravo) break
      const cilj = r.G.clone().sub(s0.hvat.clone().sub(wri).applyQuaternion(Rs))
      this.greske.length = g0
      ;({ sredina: E, kraj: W, osa } = this.dveKosti(S, cilj, a, b, lakat, `ruka ${strana}`, 0.01))
    }
    const f = W.clone().sub(E).normalize()
    const RL = izOkvira(f, osa, wri.clone().sub(elb), n0)
    out.set('nadlaktica', postavi(izOkvira(E.clone().sub(S), osa, elb.clone().sub(sho), n0), sho, S))
    const lakatna = postavi(RL, elb, E)
    out.set('lakatna', lakatna)
    // uvrtanje podlaktice: ugao od potpunog izvrtanja do traženog pravca dlana
    const dl = s0.d.clone().applyQuaternion(RL)
    // prvo ispravi zglob šake, pa meri: dlan na podu je i dalje samo uvrnuta podlaktica
    const dt = s0.d.clone().applyQuaternion(Rs).applyQuaternion(new Quaternion().setFromUnitVectors(s0.l.clone().normalize().applyQuaternion(Rs), f))
    for (const q of [dl, dt]) q.addScaledVector(f, -q.dot(f)).normalize()
    let fi = MathUtils.radToDeg(Math.atan2(dl.clone().cross(dt).dot(f), dl.dot(dt)))
    if (fi < -95) fi += 360
    const dozvoljeno = MathUtils.clamp(fi, -20, 172)
    if (Math.abs(fi - dozvoljeno) > 40) this.greske.push(`uvrtanje ${strana} ${Math.round(fi)}°`)
    out.set('zbica', lakatna.clone().multiply(postavi(okretOko(stil.clone().sub(glavica).normalize(), dozvoljeno), glavica, glavica)))
    const Ms = postavi(Rs, wri, W)
    out.set('saka', Ms)
    const zg = MathUtils.radToDeg(s0.l.clone().applyQuaternion(Rs).angleTo(f))
    if (zg > 97) this.greske.push(`zglob šake ${strana} ${Math.round(zg)}°`)
    this.hvat[strana].copy(s0.hvat).applyMatrix4(Ms)
    this.osaHvata[strana].copy(s0.k).applyQuaternion(Rs)
    let koso = s0.koso
    if (r.drska) {
      const o = r.drska.osa.clone()
      if (o.dot(this.osaHvata[strana]) < 0) o.negate()
      this.osaHvata[strana].copy(o)
      koso = MathUtils.radToDeg(Math.asin(MathUtils.clamp(o.dot(s0.l.clone().applyQuaternion(Rs).normalize()), -1, 1)))
    }
    if (strana === 'D') {
      this.hvat.D.x *= -1
      this.osaHvata.D.x *= -1
    }

    const g = r.prsti
    const stisak = g > 0 ? this.stisak(koso) : null
    const lerpG = (i: number, k: number) => (stisak ? MathUtils.lerp(PRST.opusteno[i], stisak.prsti[k][i], g) : MathUtils.lerp(PRST.opusteno[i], PRST.otvoreno[i], -g))
    for (let k = 1; k < 5; k++) {
      let Q = Ms
      for (let i = 0; i < 3; i++) {
        const ime = `prst${k}${i}`
        Q = Q.clone().multiply(this.clanak(k, i, lerpG(i, k - 1), g < 0 ? 0.3 : 1))
        out.set(ime, Q)
      }
    }
    // palac: preko prstiju kad je šaka stisnuta
    let Q = Ms
    const palac = PALAC.map((u, i) => (stisak ? MathUtils.lerp(u, stisak.palac[i], g) : 4))
    for (let i = 0; i < 3; i++) {
      Q = Q.clone().multiply(this.clanakPalca(i, palac[i], i ? 0 : stisak ? stisak.palac[3] * g : 0))
      out.set(`palac${i}`, Q)
    }
  }
}

// ------------------------------------------------------------------ između dva položaja

/** pomera mesto u pokretu ka kraju (k > 0) ili ka početku, a krajeve ostavlja gde jesu */
export function pomereno(t: number, k = 0): number {
  for (; Math.abs(k) > 1; k -= Math.sign(k)) t += Math.sign(k) * t * (1 - t)
  return t + k * t * (1 - t)
}
/** pravac se okreće po luku */
function luk(a: Vector3, b: Vector3, t: number) {
  const q = new Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize())
  return a.clone().normalize().applyQuaternion(new Quaternion().slerp(q, t))
}
function mestoSake(a: Vector3, b: Vector3, t: number, put?: Put) {
  const g = a.clone().lerp(b, t)
  if (!put || put === 'pravo') return g
  if ('izboci' in put) return g.addScaledVector(v(put.izboci), 4 * t * (1 - t))
  const [y, z] = put.osovina
  const [ua, ub] = [a, b].map((q) => Math.atan2(q.z - z, y - q.y))
  const r = MathUtils.lerp(Math.hypot(a.y - y, a.z - z), Math.hypot(b.y - y, b.z - z), t)
  const u = MathUtils.lerp(ua, ub, t)
  return g.set(g.x, y - r * Math.cos(u), z + r * Math.sin(u))
}
const smer = (a: Vector3, b: Vector3, t: number) => a.clone().lerp(b, t).normalize()
const okret = (a: Quaternion, b: Quaternion, t: number) => a.clone().slerp(b, t)

/** okret podlaktice: pravac i osa lakta */
const PODLAKTICA = [new Vector3(0, -1, 0), new Vector3(-1, 0, 0)] as const
const podlaktica = (r: { p: Vector3; osa: Vector3 }) => izOkvira(r.p, r.osa, ...PODLAKTICA)
/** koliko stepeni šaka zaostane za podlakticom kad ova ide najbrže */
const ZAOSTAJE = 5

export interface Izmedju extends Pick<Nacin, 'red' | 'luk' | 'korak'> {
  put?: Put
  /** mesto desne ruke, kad nije isto kao levo */
  desna?: number
  /** brzina od -1 do 1: teška šaka malo zaostaje za podlakticom */
  kasni?: number
}
function ruka(a: ResenaRuka, b: ResenaRuka, t: number, { put, red = {}, luk: L, kasni = 0 }: Izmedju): ResenaRuka {
  const vrh = 4 * t * (1 - t)
  const na = (x: Vector3, y: Vector3, u: number, jos?: V3) => (jos ? luk(x, y, u).addScaledVector(v(jos), vrh).normalize() : luk(x, y, u))
  const uPod = pomereno(t, red.podlaktica)
  const r = { p: na(a.p, b.p, uPod, L?.p), osa: luk(a.osa, b.osa, uPod) }
  // šaka se okreće u odnosu na podlakticu, pa ručje ostaje pravo celim putem
  const q = podlaktica(r).multiply(okret(podlaktica(a).conjugate().multiply(a.q), podlaktica(b).conjugate().multiply(b.q), pomereno(t, red.saka)))
  if (kasni) {
    const ugao = Math.atan2(a.p.clone().cross(b.p).dot(r.osa), a.p.dot(b.p))
    q.premultiply(okretOko(r.osa, -ZAOSTAJE * kasni * MathUtils.clamp(ugao / 2.2, -1, 1)))
  }
  const uRamenu = pomereno(t, red.rame)
  const uTegu = pomereno(t, red.teg)
  return {
    ...r,
    q,
    G: mestoSake(a.G, b.G, uTegu, put),
    drska: a.drska && b.drska ? { osa: smer(a.drska.osa, b.drska.osa, uTegu), dlan: smer(a.drska.dlan, b.drska.dlan, uTegu) } : null,
    n: na(a.n, b.n, pomereno(t, red.nadlaktica), L?.n),
    prsti: MathUtils.lerp(a.prsti, b.prsti, t),
    rame: [MathUtils.lerp(a.rame[0], b.rame[0], uRamenu), MathUtils.lerp(a.rame[1], b.rame[1], uRamenu)],
    uSobi: a.uSobi && b.uSobi,
  }
}
/** deo pokreta u kom stopalo iskorači */
const KORAK = 0.66
function stopaloU(a: Vector3, b: Vector3, t: number, korak = 0) {
  if (!korak || a.distanceTo(b) < 0.01) return a.clone().lerp(b, t)
  const u = MathUtils.smoothstep(t, 0, KORAK)
  const s = a.clone().lerp(b, u)
  return s.setY(s.y + korak * Math.sin(Math.PI * u) ** 2)
}
const noga = (a: ResenaNoga, b: ResenaNoga, t: number, korak?: number): ResenaNoga => ({
  s: a.s && b.s && stopaloU(a.s, b.s, t, korak),
  Rf: okret(a.Rf, b.Rf, t),
  prsti: okret(a.prsti, b.prsti, t),
  b: luk(a.b, b.b, t),
  g: luk(a.g, b.g, t),
  osa: luk(a.osa, b.osa, t),
})
export function izmedju(a: Reseno, b: Reseno, t: number, nacin: Izmedju = {}): Reseno {
  const { red = {}, korak } = nacin
  const uTrupu = pomereno(t, red.trup)
  const uKuku = pomereno(t, red.kuk)
  return {
    kuk: a.kuk.clone().lerp(b.kuk, uKuku).setY(MathUtils.lerp(a.kuk.y, b.kuk.y, korak ? pomereno(t, -1) : t)),
    karlica: okret(a.karlica, b.karlica, uTrupu),
    grudi: okret(a.grudi, b.grudi, pomereno(t, red.kicma ?? red.trup)),
    glava: okret(a.glava, b.glava, uTrupu),
    noge: { L: noga(a.noge.L, b.noge.L, t, korak), D: noga(a.noge.D, b.noge.D, t, korak) },
    ruke: { L: ruka(a.ruke.L, b.ruke.L, t, nacin), D: ruka(a.ruke.D, b.ruke.D, nacin.desna ?? t, nacin) },
  }
}
