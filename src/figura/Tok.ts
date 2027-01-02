/**
 * Kako vežba teče: ritam ponavljanja, redosled zglobova, ravnoteža prema tegu i disanje.
 * Kostur zna kako telo stoji u jednom položaju; ovde se odlučuje kako kroz položaje prolazi.
 *
 * Mesto u pokretu je t, od 0 (početni) do 1 (krajnji položaj). Na krajevima su svi zglobovi na svom
 * mestu; između njih jedni prednjače, a drugi kasne. Isto t zato uvek daje isti položaj, pa klizač i
 * sličice pokazuju tačno ono kroz šta telo prolazi.
 */
import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Izvedba } from '../vezbe/gradja'
import { izmedju, type Kostur, okretOko, pomereno, type Reseno, STRANE, uOgledalu, type V3 } from './Kostur'

/** po čemu se izvođenje razlikuje od vežbe do vežbe */
export interface Nacin {
  /** sekunde: mir na početku, tamo, mir na kraju, nazad */
  tempo?: [number, number, number, number]
  /** koliko se teg uspori na najtežem mestu, 0-0,6 */
  zastoj?: number
  /** ko prednjači (+) ili kasni (-) za tegom, od -2 do 2 */
  red?: Red
  /**
   * Stoji slobodno: koliko kilograma svake ruke drži u ravnoteži nagibom tela (ostatak primi raskorak).
   * `od` = kotur sajle, jedan ili za levu i desnu; bez njega teg vuče nadole.
   */
  teret?: { kg: number; od?: V3 | [V3, V3] }
  /** telo leži ili je naslonjeno: trup miruje, diše samo grudni koš */
  oslonac?: boolean
  /** na sredini dizanja: trup se nagne za toliko stepeni, a šake odstupe od puta (pri spuštanju obrnuto) */
  napor?: { trup?: number; sake?: V3 }
  /** na pola puta nadlaktica i podlaktica odstupe od najkraćeg luka */
  luk?: { n?: V3; p?: V3 }
  /** stopalo koje menja mesto digne se toliko (m) i prvo iskorači, pa se tek onda telo spusti */
  korak?: number
}
export interface Red {
  /** kukovi napred-nazad u čučnju; visina ide sa tegom */
  kuk?: number
  trup?: number
  /** savijanje kičme, kad ne ide zajedno sa karlicom */
  kicma?: number
  rame?: number
  nadlaktica?: number
  podlaktica?: number
  saka?: number
  teg?: number
}

// ------------------------------------------------------------------ ritam

const { smoothstep, clamp, lerp } = MathUtils
const TABLICA = 160
/** iz oblika brzine: mesto i brzina (najveća = 1) za deo puta x */
function profil(oblik: (x: number) => number) {
  const put = [0]
  let vrh = 0
  for (let i = 0; i < TABLICA; i++) {
    const v = oblik((i + 0.5) / TABLICA)
    vrh = Math.max(vrh, v)
    put.push(put[i] + v)
  }
  const ceo = put[TABLICA]
  return {
    mesto(x: number) {
      const u = clamp(x, 0, 1) * TABLICA
      const i = Math.min(TABLICA - 1, Math.floor(u))
      return lerp(put[i], put[i + 1], u - i) / ceo
    },
    brzina: (x: number) => (x <= 0 || x >= 1 ? 0 : oblik(x) / vrh),
    kada(t: number) {
      let [a, b] = [0, 1]
      for (let i = 0; i < 26; i++) {
        const m = (a + b) / 2
        if (this.mesto(m) < t) a = m
        else b = m
      }
      return (a + b) / 2
    },
  }
}
/** spuštanje: mek početak, ravnomerno, pa kočenje */
const SPUSTANJE = profil((x) => smoothstep(x, 0, 0.3) * (1 - smoothstep(x, 0.68, 1)))
/** dizanje: brz polazak, usporenje na najtežem mestu, dugo smirivanje na kraju */
const dizanje = (zastoj: number) => profil((x) => smoothstep(x, 0, 0.24) * (1 - smoothstep(x, 0.5, 1)) * (1 - zastoj * Math.exp(-(((x - 0.42) / 0.13) ** 2))))

/** udah kad niko ne vežba */
export const MIRAN_DAH = 0.35
export interface Trenutak {
  t: number
  /** + ka krajnjem položaju, - nazad; od -1 do 1 */
  brzina: number
  /** 0 izdahnuto, 1 udahnuto */
  dah: number
}
const slucajno = (a: number, b: number) => {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return 2 * (x - Math.floor(x)) - 1
}

/** sat jednog ponavljanja; nijedno ne traje potpuno isto kao prethodno */
export class Ritam {
  private readonly osnovno: [number, number, number, number]
  private readonly profili: [ReturnType<typeof profil>, ReturnType<typeof profil>]
  private traje: number[]
  private sat = 0
  private broj = 0

  constructor(private spust: boolean, nacin: Nacin = {}) {
    this.osnovno = nacin.tempo ?? (spust ? [0.55, 1.9, 0.16, 1.4] : [0.4, 1.35, 0.3, 1.95])
    this.traje = this.osnovno
    const gore = dizanje(nacin.zastoj ?? 0.25)
    this.profili = spust ? [SPUSTANJE, gore] : [gore, SPUSTANJE]
  }

  /** nastavi od mesta t, u smeru ka krajnjem položaju */
  naMesto(t: number) {
    const [mir, tamo] = this.traje
    this.sat = mir + tamo * this.profili[0].kada(t)
  }

  korak(dt: number): Trenutak {
    this.sat += dt
    for (let ceo = this.ukupno; this.sat >= ceo; ceo = this.ukupno) {
      this.sat -= ceo
      this.broj++
      this.traje = this.osnovno.map((x, i) => x * (1 + 0.08 * slucajno(this.broj, i)))
    }
    return this.sada
  }
  private get ukupno() {
    return this.traje.reduce((a, b) => a + b)
  }

  get sada(): Trenutak {
    const [a, b, c, d] = this.traje
    const s = this.sat
    const [x, y] = [(s - a) / b, (s - a - b - c) / d]
    const tamo = y <= 0
    const t = tamo ? this.profili[0].mesto(x) : 1 - this.profili[1].mesto(y)
    const brzina = tamo ? this.profili[0].brzina(x) * Math.min(1, 1.3 / b) : -this.profili[1].brzina(y) * Math.min(1, 1.3 / d)
    // udah dok se teg spušta, izdah kad prođe najteže mesto dizanja
    const dah = this.spust
      ? smoothstep(s, 0.3 * a, a + 0.8 * b) * (1 - smoothstep(s, a + b + c + 0.35 * d, a + b + c + d))
      : 1 - smoothstep(s, a + 0.35 * b, a + b + 0.7 * c) * (1 - smoothstep(s, a + b + c, a + b + c + 0.85 * d))
    return { t, brzina, dah }
  }
}

// ------------------------------------------------------------------ položaj u trenutku

/** udeo mase po delovima tela i gde mu je težište */
const MASE: [string, V3, number][] = [
  ['karlica', [0, 0.93, -0.02], 0.13], ['L2', [0, 1.1, 0], 0.15], ['grudi', [0, 1.28, 0], 0.16], ['glava', [0, 1.6, 0.01], 0.08],
  ['butina', [0.09, 0.69, -0.01], 0.135], ['cevanica', [0.087, 0.29, -0.04], 0.043], ['stopalo', [0.09, 0.04, 0.02], 0.014],
  ['nadlaktica', [0.21, 1.25, -0.03], 0.028], ['lakatna', [0.262, 1.0, -0.01], 0.022],
]
const TELO = 85
const OSMINE = 8
const o0 = new Vector3()

export class Tok {
  readonly faze: [Reseno, Reseno]
  /** šta telo ne može da dohvati, iz opisa oba položaja */
  readonly greske: string[] = []
  readonly ritam: Ritam
  private readonly n: Nacin
  /** šake drže istu šipku ili ručku, pa ne mogu jedna bez druge */
  private readonly zajedno: boolean
  /** nagib tela [u stranu, napred] koji drži ravnotežu sa tegom, na svakoj osmini pokreta */
  private readonly nagib: [number, number][]

  constructor(private kostur: Kostur, readonly izvedba: Izvedba) {
    this.n = izvedba.nacin ?? {}
    this.faze = izvedba.f.map((p, i) => {
      const r = kostur.resi(p)
      this.greske.push(...kostur.greske.map((g) => `${i}: ${g}`))
      return r
    }) as [Reseno, Reseno]
    this.ritam = new Ritam(!!izvedba.spust, this.n)
    this.zajedno = izvedba.o.some((p) => 'na' in p && p.na.ruke)
    this.nagib = this.ravnoteza()
  }

  /** skrati se mišić koji radi: 0 istegnut, 1 zgrčen */
  stegnuto(t: number) {
    return this.izvedba.spust ? 1 - t : t
  }

  /**
   * `zivo` pojačava ono čega nema dok telo stoji u zadatom položaju: uticaj napora, disanje, sitno
   * njihanje i razliku između dve ruke. `vreme` u sekundama vodi njihanje.
   */
  poza(t: number, { brzina = 0, dah = MIRAN_DAH } = {}, zivo = 0, vreme = 0): Reseno {
    const { n, izvedba, faze } = this
    const vrh = 4 * t * (1 - t)
    const napor = (izvedba.spust ? -brzina : brzina) * zivo
    const druga = this.zajedno ? t : pomereno(t, 0.14 * zivo * Math.sin(vreme * 0.83))
    const R = izmedju(faze[0], faze[1], t, { put: izvedba.put, red: n.red, luk: n.luk, korak: n.korak, desna: druga, kasni: brzina * zivo })
    if (n.napor?.sake) for (const s of STRANE) R.ruke[s].G.addScaledVector(o0.set(...n.napor.sake), napor * vrh)

    const udah = (dah - MIRAN_DAH) * zivo
    for (const s of STRANE) R.ruke[s].rame = [R.ruke[s].rame[0] + udah * (n.oslonac ? 1 : 2.4), R.ruke[s].rame[1]]
    const [uStranu, napred] = this.nagibU(t)
    const ljulja = n.teret ? zivo : 0
    const talas = (a: number, b: number) => (Math.sin(vreme * a) + 0.6 * Math.sin(vreme * b + 1.3)) / 1.6
    const bocno = uStranu + 0.3 * ljulja * talas(1.1, 2.3)
    const nagnuto = napred + 0.35 * ljulja * talas(1.6, 0.9)
    const trup = (n.napor?.trup ?? 0) * napor * vrh - (n.oslonac ? 0 : 1.8 * udah)
    if (bocno || nagnuto || trup) nagni(R, bocno, nagnuto, trup)
    return R
  }

  private nagibU(t: number): [number, number] {
    if (!this.nagib.length) return [0, 0]
    const u = clamp(t, 0, 1) * OSMINE
    const i = Math.min(OSMINE - 1, Math.floor(u))
    const f = u - i
    const na = (j: number, o: number) => this.nagib[clamp(j, 0, OSMINE)][o]
    // Catmull-Rom: nagib se menja bez trzaja
    const [x, y] = [0, 1].map((o) => {
      const [p, q, r, s] = [na(i - 1, o), na(i, o), na(i + 1, o), na(i + 2, o)]
      return q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)))
    })
    return [x, y]
  }

  private ravnoteza(): [number, number][] {
    const { teret } = this.n
    if (!teret) return []
    const { kostur: k, izvedba } = this
    const stani = (R: Reseno) => k.primeni(R, !!izvedba.put)
    /** težište tela i tačka na podu na koju se telo sa tegom oslanja: [x, z] */
    const meri = () => {
      const c = new Vector3()
      let zbir = 0
      for (const [kost, p, m] of MASE)
        for (const s of STRANE) {
          c.addScaledVector(k.naKosti(kost, s, p), m)
          zbir += m
        }
      c.divideScalar(zbir)
      let [x, z, dole] = [TELO * c.x, TELO * c.z, TELO]
      STRANE.forEach((s, i) => {
        if (izvedba.jedna && s === 'D') return
        const h = k.hvat[s]
        const kotur = teret.od && ((typeof teret.od[0] === 'number' ? teret.od : teret.od[i]) as V3)
        const F = (kotur ? new Vector3(...kotur).sub(h).normalize() : new Vector3(0, -1, 0)).multiplyScalar(teret.kg)
        x += h.y * F.x - h.x * F.y
        z += h.y * F.z - h.z * F.y
        dole -= F.y
      })
      return { telo: c, oslonac: [x / dole, z / dole], dole }
    }
    stani(this.faze[0])
    const [levo, desno] = STRANE.map((s) => k.naKosti('stopalo', s, [0.09, 0, 0.03]))
    const sredina = levo.add(desno).multiplyScalar(0.5)
    const l: [number, number][] = []
    for (let i = 0; i <= OSMINE; i++) {
      const u = i / OSMINE
      const poza = () => izmedju(this.faze[0], this.faze[1], u, { put: izvedba.put, red: this.n.red, luk: this.n.luk, korak: this.n.korak })
      stani(poza())
      const pre = meri()
      const odziv = [[2, 0], [0, 2]].map(([a, b], o) => {
        const R = poza()
        nagni(R, a, b, 0)
        stani(R)
        const posle = meri()
        return (o ? posle.telo.z - pre.telo.z : posle.telo.x - pre.telo.x) / 2
      })
      // telo ne poništi ceo pomak: deo primi pritisak stopala
      l.push([sredina.x, sredina.z].map((cilj, o) => {
        const treba = ((cilj - pre.oslonac[o]) * pre.dole) / TELO
        return clamp((0.7 * treba) / odziv[o], -6, 6)
      }) as [number, number])
    }
    return l
  }
}

/**
 * Nagni telo oko stopala za `uStranu` i `napred` stepeni, a trup još za `trup`. Ruke koje vise i dalje
 * vise pravo, a glava prati trup samo upola: pogled ostaje miran.
 */
function nagni(R: Reseno, uStranu: number, napred: number, trup: number) {
  const nagnuto = (udeo: number, jos: number) => okretOko(Z, -uStranu * udeo).multiply(okretOko(X, napred * udeo + jos))
  const pre = { karlica: R.karlica.clone(), grudi: R.karlica.clone().multiply(R.grudi) }
  const glava = pre.grudi.clone().multiply(R.glava)
  const kuk = R.kuk.clone()
  R.kuk.x += 0.8 * MathUtils.degToRad(uStranu)
  R.kuk.z += 0.8 * MathUtils.degToRad(napred)
  R.karlica = nagnuto(0.5, 0.45 * trup).multiply(pre.karlica)
  const grudi = nagnuto(1.3, trup).multiply(pre.grudi)
  R.grudi = R.karlica.clone().conjugate().multiply(grudi)
  R.glava = grudi.clone().conjugate().multiply(nagnuto(0.6, 0.5 * trup).multiply(glava))
  const saTrupom = grudi.clone().multiply(pre.grudi.clone().conjugate())
  const nazad = { karlica: R.karlica.clone().conjugate().multiply(pre.karlica), grudi: grudi.conjugate().multiply(pre.grudi) }
  for (const s of STRANE) {
    const u = (q: Quaternion) => (s === 'D' ? uOgledalu(q) : q)
    const { ruke: { [s]: r }, noge: { [s]: g } } = R
    if (r.uSobi) {
      const q = u(nazad.grudi)
      for (const x of [r.n, r.p, r.osa]) x.applyQuaternion(q)
      r.q.premultiply(q)
    } else {
      // mesto zadato prema grudima ide sa njima
      const o = (k: Vector3) => (s === 'D' ? k.clone().setX(-k.x) : k)
      r.G.sub(o(kuk)).applyQuaternion(u(saTrupom)).add(o(R.kuk))
    }
    if (!g.s) for (const x of [g.b, g.g, g.osa]) x.applyQuaternion(u(nazad.karlica))
  }
}
const X = new Vector3(1, 0, 0)
const Z = new Vector3(0, 0, 1)
