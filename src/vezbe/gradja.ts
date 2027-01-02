/** Građa za izvedbe: stavovi tela, pokreti ruku i sklopovi opreme. Mere su u metrima, uglovi u stepenima. */
import type { Noga, Polozaj, Put, Ruka, V3 } from '../figura/Kostur'
import type { Nacin } from '../figura/Tok'
import type { Materijal, Mesto, Predmet } from './oprema'

export type Telo = Omit<Polozaj, 'ruke'>
export interface Izvedba {
  /** početak i kraj pokreta */
  f: [Polozaj, Polozaj]
  o: Predmet[]
  /** od početnog ka krajnjem položaju teg se spušta (potisak sa klupe, čučanj) */
  spust?: boolean
  /** radi samo leva strana */
  jedna?: boolean
  /** kuda idu šake; bez toga se ruke okreću oko zglobova */
  put?: Put
  /** ritam, redosled zglobova i ravnoteža */
  nacin?: Nacin
  /** sa koje strane se najbolje vidi pokret: 0 spreda, 90 sa leve strane figure, 180 otpozadi */
  ugao: number
}
export const oba = <T>(x: T) => ({ L: x, D: x })
const spoj = (t: Telo, r: Ruka | { L: Ruka; D: Ruka }): Polozaj => ({ ...t, ruke: 'L' in r ? r : oba(r) })
/** isti ili dva stava, i ruke na početku i na kraju; `druga` = desna ruka miruje */
export function faze(t: Telo | [Telo, Telo], a: Ruka, b: Ruka, druga?: Ruka): [Polozaj, Polozaj] {
  const [p, k] = Array.isArray(t) ? t : [t, t]
  return [spoj(p, druga ? { L: a, D: druga } : a), spoj(k, druga ? { L: b, D: druga } : b)]
}
const sin = (a: number) => Math.sin((a * Math.PI) / 180)
const cos = (a: number) => Math.cos((a * Math.PI) / 180)

// ------------------------------------------------------------------ stavovi

interface Opste { kic?: V3; gl?: V3 }

export function stoj(o: Opste & { sir?: number; prsti?: number; spust?: number; nagib?: number; z?: number } = {}): Telo {
  const { sir = 0.12, prsti = 12, spust = 0, nagib = 0 } = o
  return {
    // težište ostaje iznad stopala: što je veći pretklon i dublji čučanj, kukovi idu više unazad
    kuk: [0, 0.893 - spust, o.z ?? 0.012 - 0.2 * sin(nagib) - 0.2 * spust],
    trup: [nagib, 0, 0], kicma: o.kic ?? [0, 0, 0], glava: o.gl ?? [-0.35 * nagib, 0, 0],
    noge: oba<Noga>({ s: [sir, 0.018, 0.085], okret: prsti, kol: [0.18 + prsti / 45, 0, 1] }),
  }
}
export function sed(o: Opste & { h?: number; nagib?: number; stopala?: number; noge?: Noga } = {}): Telo {
  const { h = 0.5, nagib = 0, stopala = 0.47 } = o
  return {
    kuk: [0, h + 0.092, 0], trup: [nagib, 0, 0], kicma: o.kic ?? [0, 0, 0], glava: o.gl ?? [-0.4 * nagib, 0, 0],
    noge: oba<Noga>(o.noge ?? { s: [0.17, 0.018, stopala], okret: 14, kol: [0.3, 0.6, 1] }),
  }
}
/** na leđima; ugao = koliko je naslon podignut od vodoravnog */
export function ledja(ugao = 0, h = 0.45): Telo {
  return {
    kuk: [0, h + 0.112 * cos(ugao) + 0.05 * sin(ugao), 0], trup: [-90 + ugao, 0, 0], kicma: [0, 0, 0], glava: [8, 0, 0],
    noge: oba<Noga>({ s: [0.25, 0.018, 0.5], okret: 18, kol: [0.45, 1, 0.2] }),
  }
}
/** sedeći na niskoj klupi, stopala o ploču */
export const niskoVeslo = (nagib: number, o: Opste = {}): Telo => ({ ...sed({ h: 0.36, nagib, ...o }), noge: oba<Noga>({ s: [0.11, 0.3, 0.72], okret: 4, peta: -78, kol: [0.15, 1, 0.1] }) })

// ------------------------------------------------------------------ ruke (u prostoru grudi, kao da figura stoji)

export type Hvat = 'nad' | 'pod' | 'neut'
const C = 'grudi' as const
/** uz telo, sa tegom u šaci */
export const NOSI: Ruka = { n: [0.17, -1, 0], p: [0.08, -1, 0.04], dlan: [-1, 0, 0] }
export const NA_KUKU: Ruka = { prema: 'karlica', s: [0.175, 1.0, 0.03], lakat: [1, 0.1, -0.5], dlan: [-1, -0.2, 0], prst: [-0.15, -0.35, 1], prsti: 0.1 }
export const SKRSTENE: { L: Ruka; D: Ruka } = {
  L: { prema: C, s: [-0.112, 1.345, 0.108], lakat: [0.7, -1, 0.35], dlan: [-0.42, -0.15, -0.9], prst: [-0.85, 0.42, -0.42], prsti: -0.35 },
  D: { prema: C, s: [-0.108, 1.325, 0.101], lakat: [0.7, -1, 0.35], dlan: [-0.28, -0.1, -1], prst: [-0.85, 0.42, -0.26], prsti: -0.35 },
}
const osaHvata = (h: Hvat, uspravno: V3): V3 => (h === 'neut' ? uspravno : [1, 0, 0])

/** mesto na trupu, zadato kao da figura stoji uspravno -> mesto u sobi */
export function naTrupu(t: Telo, [x, y, z]: V3): V3 {
  const f = t.trup[0]
  const [a, b] = [y - 0.903, z + 0.012]
  return [x, t.kuk[1] + a * cos(f) - b * sin(f), t.kuk[2] + a * sin(f) + b * cos(f)]
}
const NA_KLUPI = { dlan: [0, 0, 1] as V3, osa: [1, 0, 0] as V3 }
/** teg na grudima: šaka iznad lakta; y = visina dodira na grudima */
export const naGrudima = (t: Telo, w: number, y: number, z = 0.172): Ruka => ({ ...NA_KLUPI, s: naTrupu(t, [w, y, z]), lakat: [0.25, -1, t.trup[0] > -80 ? 0.36 : 0.14], rame: [0, -7] })
/** opružene ruke, teg pravo iznad ramena, ma koliko klupa bila nagnuta */
export function iznadRamena(t: Telo, w: number, pruzeno = 0.66): Ruka {
  const [, y, z] = naTrupu(t, [0, 1.414, -0.03])
  return { ...NA_KLUPI, s: [w, y + Math.sqrt(pruzeno ** 2 - (w - 0.182) ** 2), z + 0.03], lakat: [1, -0.25, -0.4] }
}
/** odozgo ka ključnoj kosti */
export const vuci = (t: number, w: number, h: Hvat): Ruka => ({
  prema: C, s: t ? [w, 1.44, 0.165] : [w, h === 'neut' ? 2.115 : 2.095, 0.04], lakat: h === 'neut' ? (t ? [0.3, -1, 0] : [0.35, 0, 1]) : [1, -1, -0.12],
  dlan: h === 'neut' ? [-1, 0, 0] : [0, 0, 1], osa: osaHvata(h, [0, t ? -0.27 : 0, 1]), rame: t ? [-8, -8] : [8, 0],
})
/** pregib u laktu */
export const pregib = (t: number, h: 'pod' | 'neut'): Ruka => ({
  prema: C, n: [0.14, -1, 0.02 + t * 0.1], p: t ? [-0.02, 0.78, 0.62] : [0.07, -1, 0.16], dlan: h === 'neut' ? [-1, 0, 0] : t ? [0, 0.62, -0.78] : [0, 0, 1],
})
/** razvlačenje: 0 ispred grudi, 1 otvoreno */
export const razvuci = (t: number): Ruka => ({
  prema: C, n: t ? [1, -0.12, 0.02] : [-0.25, 0.05, 1], p: t ? [0.86, -0.02, 0.55] : [-0.45, 0.05, 1], dlan: t ? [-0.5, 0, 0.9] : [-1, 0, 0], lakat: [1, -0.4, -0.3], rame: t ? [-2, -12] : [0, 8],
})

// ------------------------------------------------------------------ oprema

export const RUKE: Mesto = { ruke: true }
export const kutija = (p: V3, m: V3, mat: Materijal = 'metal', g?: V3, obla?: number): Predmet => ({ t: 'kutija', na: { p, g, o: [1, 0, 0] }, m, mat, obla })
export const cev = (a: V3, b: V3, r = 0.022): Predmet => ({ t: 'linija', od: { p: a }, do: { p: b }, r })
export const valjak = (p: V3, d: number, r = 0.055): Predmet => ({ t: 'valjak', na: { p }, r, d, mat: 'jastuk' })
export const bucice = (): Predmet[] => [{ t: 'bucica', na: { ruka: 'L' } }, { t: 'bucica', na: { ruka: 'D' } }]
export const rucka = (r: 'L' | 'D', d = 0.16): Predmet => ({ t: 'valjak', na: { ruka: r }, r: 0.015, d })
export const rucke = () => [rucka('L'), rucka('D')]
export const drska = (d: number): Predmet => ({ t: 'valjak', na: RUKE, r: 0.014, d })
const postolje = (z: number): Predmet => kutija([0, 0.025, z], [0.48, 0.05, 0.08])

/** ravna klupa; `kraj` = dubina do koje ide iza glave */
export function klupa(kraj = -1): Predmet[] {
  const h = 0.45
  const [z, duz] = [(0.12 + kraj) / 2, 0.12 - kraj]
  const noga = (z: number): Predmet[] => [kutija([0, h / 2 - 0.03, z], [0.06, h - 0.08, 0.06]), postolje(z)]
  return [kutija([0, h - 0.04, z], [0.28, 0.08, duz], 'jastuk', undefined, 0.03), kutija([0, h - 0.1, z], [0.07, 0.05, duz - 0.22]), ...noga(kraj + 0.16), ...noga(-0.04)]
}
/** jastuk uz leđa, ili uz grudi */
export function naslon(t: Telo, o: { d?: number; od?: number; sir?: number; ispred?: boolean } = {}): Predmet {
  const { d = 0.78, od = 0.33, sir = 0.29, ispred = false } = o
  const f = t.trup[0]
  const s = ispred ? 0.17 : -0.152
  return kutija([0, t.kuk[1] + cos(f) * od - sin(f) * s, t.kuk[2] + sin(f) * od + cos(f) * s], [sir, 0.08, d], 'jastuk', [0, -sin(f), cos(f)], 0.03)
}
export function sediste(t: Telo, o: { d?: number; sir?: number; napred?: number } = {}): Predmet[] {
  const { d = 0.42, sir = 0.36, napred = 0.1 } = o
  const h = t.kuk[1] - 0.092
  return [kutija([0, h - 0.04, napred], [sir, 0.08, d], 'jastuk', undefined, 0.03), kutija([0, h / 2 - 0.04, napred], [0.08, h - 0.08, 0.1]), postolje(napred - 0.05)]
}
export function kosaKlupa(t: Telo): Predmet[] {
  const n = naslon(t, { d: 0.82, od: 0.36 }) as Extract<Predmet, { t: 'kutija' }>
  const p = n.na.p!
  return [...sediste(t, { d: 0.34, napred: 0.09, sir: 0.3 }), n, cev([0, 0.05, p[2] - 0.12], [0, p[1] - 0.06, p[2] - 0.02], 0.028), postolje(p[2] - 0.12)]
}
/** toranj sa tegovima; gornjih pet se diže sa sajlom */
export function toranj(z: number, h = 1.72, x = 0): Predmet[] {
  const l: Predmet[] = [kutija([x, h, z], [0.36, 0.06, 0.2]), kutija([x, 0.03, z], [0.42, 0.06, 0.34])]
  for (const s of [-1, 1]) l.push(kutija([x + s * 0.155, h / 2, z], [0.045, h, 0.09]))
  const dize = 0.2
  for (let i = 0; i < 9; i++) l.push({ t: 'kutija', na: { p: [x, 0.1 + i * 0.062, z], o: [1, 0, 0], dize: i > 3 ? dize : 0 }, m: [0.24, 0.052, 0.13], mat: 'teg', obla: 0.006 })
  for (const s of [-1, 1]) l.push(cev([x + s * 0.09, 0.06, z], [x + s * 0.09, h, z], 0.006))
  l.push({ t: 'linija', od: { p: [x, 0.6, z], dize }, do: { p: [x, h, z] }, r: 0.006 })
  return l
}
/** stub sa koturom i sajlom do šaka */
export function sajla(od: V3, ka: Mesto, stub = true): Predmet[] {
  const bok = Math.abs(od[0]) > Math.abs(od[2])
  const l: Predmet[] = [{ t: 'linija', od: { p: od }, do: ka, r: 0.005 }, { t: 'ploca', na: { p: od, o: bok ? [0, 0, 1] : [1, 0, 0] }, r: 0.055, debljina: 0.03, mat: 'metal' }]
  if (stub) {
    const d = Math.hypot(od[0], od[2])
    const [x, z] = [od[0] * (1 + 0.12 / d), od[2] * (1 + 0.12 / d)]
    const h = Math.max(2.1, od[1] + 0.12)
    l.push(kutija([x, h / 2, z], [0.09, h, 0.09]), kutija([x, 0.03, z], bok ? [0.3, 0.06, 0.6] : [0.6, 0.06, 0.3]))
    l.push(kutija([(x + od[0]) / 2, od[1] + 0.07, (z + od[2]) / 2], bok ? [0.18, 0.04, 0.05] : [0.05, 0.04, 0.18]))
  }
  return l
}
/** konopac: sajla do spoja, pa po jedan krak do svake šake */
export function konopac(od: V3): Predmet[] {
  const spojnica: Mesto = { ruke: true, ka: od, za: 0.17 }
  return [...sajla(od, spojnica), ...(['L', 'D'] as const).flatMap((r): Predmet[] => [{ t: 'linija', od: spojnica, do: { ruka: r }, r: 0.012, mat: 'drvo' }, { t: 'lopta', na: { ruka: r, p: [-0.055, 0, 0] }, r: 0.024 }])]
}
/** poluga mašine sa svake strane, od ose do ručke */
export const poluge = (x: number, y: number, z: number): Predmet[] => [
  ...([['L', x], ['D', -x]] as const).map(([r, s]): Predmet => ({ t: 'linija', od: { p: [s, y, z] }, do: { ruka: r }, r: 0.02 })),
  cev([x, y, z], [-x, y, z], 0.026),
]

export const STRANE = [['L', 1], ['D', -1]] as const
export const sipka = (teg = 0.2, ez = false): Predmet => ({ t: 'sipka', na: RUKE, teg, ez })
/** klupa bilo gde: sredina, dužina duž z i širina; `h` je visina na koju se leže ili seda */
export function ravnaKlupa([x, z]: [number, number], duz: number, sir = 0.28, h = 0.45): Predmet[] {
  const popreko = sir > duz
  const kraj = (popreko ? sir : duz) / 2 - 0.12
  return [
    kutija([x, h - 0.04, z], [sir, 0.08, duz], 'jastuk', undefined, 0.03),
    ...[-kraj, kraj].flatMap((k): Predmet[] => {
      const [px, pz] = popreko ? [x + k, z] : [x, z + k]
      return [kutija([px, h / 2 - 0.03, pz], [0.06, h - 0.08, 0.06]), kutija([px, 0.025, pz], popreko ? [0.08, 0.05, 0.42] : [0.42, 0.05, 0.08])]
    }),
  ]
}
/** vratilo na dva stuba */
export const vratilo = (y: number, z = 0, x = 0.72): Predmet[] => [
  cev([-x, y, z], [x, y, z], 0.016),
  ...STRANE.flatMap(([, s]): Predmet[] => [kutija([s * x, y / 2 + 0.03, z], [0.08, y + 0.06, 0.08]), kutija([s * x, 0.03, z], [0.1, 0.06, 0.9])]),
]
/** trup nagnut za `nagib`, pomeren tako da mesto na njemu padne u zadatu tačku sobe [y, z] */
export function osloni(nagib: number, [y, z]: [number, number], [Y, Z]: [number, number]): V3 {
  const [, a, b] = naTrupu({ kuk: [0, 0, 0], trup: [nagib, 0, 0] } as unknown as Telo, [0, y, z])
  return [0, Y - a, Z - b]
}
/** Smit mašina: šipka ide samo gore-dole, po dve uspravne šine na dubini z; `na` = mesto na šipci, x upolje */
export const smit = (z: number, na: (x: number) => Mesto): Predmet[] => [
  cev([0.62, 2.16, z - 0.15], [-0.62, 2.16, z - 0.15], 0.03),
  ...STRANE.flatMap(([, s]): Predmet[] => [
    { t: 'valjak', na: na(s * 0.62), r: 0.036, d: 0.08 }, cev([s * 0.62, 0.08, z], [s * 0.62, 2.12, z], 0.013), kutija([s * 0.62, 1.1, z - 0.15], [0.07, 2.2, 0.07]), kutija([s * 0.62, 0.03, z], [0.08, 0.06, 1.1]),
    ...[0.1, 2.1].map((y) => kutija([s * 0.62, y, z - 0.07], [0.05, 0.05, 0.2])),
  ]),
]
export const prostirka = (z: number, duz = 1.5) => kutija([0, 0.011, z], [0.64, 0.022, duz], 'guma', undefined, 0.01)
/** slobodna šaka na butini, dok se sedi */
export const NA_BUTINI: Ruka = { prema: 'butina', s: [0.09, 0.6, 0.125], lakat: [0.8, 0, -0.6], dlan: [0, 0, -1], prst: [-0.15, -1, 0], prsti: 0.1 }
/** dlanovi pod gornjim tanjirom bučice koja visi uspravno */
export const POD_TANJIROM = { dlan: [0, 1, 0] as V3, prst: [-0.25, 0, -1] as V3, prsti: -0.2 }
export const uspravnaBucica = (): Predmet => ({ t: 'bucica', na: { ruke: true, pom: [0, -0.06, 0], o: [0, 1, 0] }, d: 0.14 })
/** levo stopalo napred, desno nazad na prstima */
export const raskorak = (t: Telo, napred = 0.24, nazad = -0.2, peta = 26, sir = 0.11): Telo => ({
  ...t, noge: { L: { s: [sir, 0.018, napred], okret: 6, kol: [0.15, 0, 1] }, D: { s: [sir, 0.018, nazad], okret: 10, peta, kol: [0.15, 0, 1] } },
})

// ---- vučenje na lat mašini: butine ispod jastuka, sajla odozgo
export const uLatu = [sed({ nagib: -4 }), sed({ nagib: -14 })] as [Telo, Telo]
export const latMasina = (ka = RUKE): Predmet[] => [
  ...sediste(uLatu[0]), valjak([0, 0.745, 0.24], 0.5, 0.06), cev([0, 0.72, 0.24], [0, 0.72, 0.66]),
  kutija([0, 1.25, 0.72], [0.09, 2.5, 0.09]), kutija([0, 2.48, 0.42], [0.05, 0.05, 0.6]), kutija([0, 0.03, 0.72], [0.6, 0.06, 0.3]), ...sajla([0, 2.42, 0.16], ka, false),
]
export const veslacka = (kotur: V3): Predmet[] => [
  kutija([0, 0.32, 0], [0.34, 0.08, 0.7], 'jastuk', undefined, 0.03), kutija([0, 0.15, 0.1], [0.08, 0.26, 0.9]), kutija([0, 0.27, 0.757], [0.5, 0.025, 0.36], 'metal', [0, 0.208, -0.978]), kutija([0, 0.11, 0.6], [0.08, 0.08, 0.36]),
  kutija([0, 0.025, -0.28], [0.46, 0.05, 0.08]), ...sajla(kotur, RUKE),
]
export const V_RUCKA = () => [...rucke(), drska(0.13)]

// ---- noge na mašini: butina leži, radi potkolenica
export const potkolenica = (gg: V3, sk = 0): Noga => ({ b: [0.06, -0.01, 1], g: gg, kol: [0.08, 1, 0], sk })
export const drziSediste: Ruka = { s: [0.25, 0.555, -0.05], lakat: [0.8, 0, -1], dlan: [-1, 0, 0], osa: [0, 0, 1] }
export const masinaZaNoge = (t: Telo, valjak: V3, jastuk: Predmet[] = []): Predmet[] => [
  ...sediste(t, { d: 0.5, napred: 0.13 }), naslon(t), ...toranj(-0.62), ...jastuk, ...rucke(),
  { t: 'valjak', na: { kost: 'cevanica', strana: 'L', p: valjak, o: [1, 0, 0] }, r: 0.05, d: 0.36, mat: 'jastuk' },
  ...STRANE.map(([s, x]): Predmet => ({ t: 'linija', od: { p: [x * 0.24, t.kuk[1] - 0.02, 0.42] }, do: { kost: 'cevanica', strana: s, p: [0.17, valjak[1], valjak[2]] }, r: 0.018 })),
]
