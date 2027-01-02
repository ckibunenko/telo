/** Kako se koja vežba izvodi: početni i krajnji položaj i sprava. Ključ je naziv vežbe iz spiska. */
import type { Noga, Ruka, V3 } from '../figura/Kostur'
import * as g from './gradja'
import type { Predmet } from './oprema'

const STRANE = [['L', 1], ['D', -1]] as const
const sipka = (teg = 0.2): Predmet => ({ t: 'sipka', na: g.RUKE, teg })

// ---- grudi
const kosiPotisak = g.ledja(38, 0.46)
const ravni = g.ledja()
/** od grudi teg ide malo ka glavi, pa uvis: na pola puta je bliže ramenima */
const LUK = { izboci: [0, 0, -0.018] as V3 }
const LUK_BUCICA = { izboci: [0.022, 0, -0.014] as V3 }
/** šipka pored lica prolazi malo napred */
const ISPRED_LICA = { izboci: [0, 0, 0.028] as V3 }

// ---- vučenje na lat mašini: butine ispod jastuka, sajla odozgo
const uLatu = [g.sed({ nagib: -4 }), g.sed({ nagib: -14 })] as [g.Telo, g.Telo]
const latMasina = (): Predmet[] => [
  ...g.sediste(uLatu[0]), g.valjak([0, 0.745, 0.24], 0.5, 0.06), g.cev([0, 0.72, 0.24], [0, 0.72, 0.66]),
  g.kutija([0, 1.25, 0.72], [0.09, 2.5, 0.09]), g.kutija([0, 2.48, 0.42], [0.05, 0.05, 0.6]), g.kutija([0, 0.03, 0.72], [0.6, 0.06, 0.3]), ...g.sajla([0, 2.42, 0.16], g.RUKE, false),
]
const veslacka = (sajla: V3): Predmet[] => [
  g.kutija([0, 0.32, 0], [0.34, 0.08, 0.7], 'jastuk', undefined, 0.03), g.kutija([0, 0.15, 0.1], [0.08, 0.26, 0.9]), g.kutija([0, 0.27, 0.757], [0.5, 0.025, 0.36], 'metal', [0, 0.208, -0.978]), g.kutija([0, 0.11, 0.6], [0.08, 0.08, 0.36]),
  g.kutija([0, 0.025, -0.28], [0.46, 0.05, 0.08]), ...g.sajla(sajla, g.RUKE),
]
const V_RUCKA = () => [...g.rucke(), g.drska(0.13)]

// ---- noge na mašini: butina leži, radi potkolenica
const potkolenica = (gg: V3, sk = 0): Noga => ({ b: [0.06, -0.01, 1], g: gg, kol: [0.08, 1, 0], sk })
const drziSediste: Ruka = { s: [0.25, 0.555, -0.05], lakat: [0.8, 0, -1], dlan: [-1, 0, 0], osa: [0, 0, 1] }
const masinaZaNoge = (t: g.Telo, valjak: V3, jastuk: Predmet[] = []): Predmet[] => [
  ...g.sediste(t, { d: 0.5, napred: 0.13 }), g.naslon(t), ...g.toranj(-0.62), ...jastuk, ...g.rucke(),
  { t: 'valjak', na: { kost: 'cevanica', strana: 'L', p: valjak, o: [1, 0, 0] }, r: 0.05, d: 0.36, mat: 'jastuk' },
  ...STRANE.map(([s, x]): Predmet => ({ t: 'linija', od: { p: [x * 0.24, t.kuk[1] - 0.02, 0.42] }, do: { kost: 'cevanica', strana: s, p: [0.17, valjak[1], valjak[2]] }, r: 0.018 })),
]

export const IZVEDBE: Record<string, () => g.Izvedba> = {
  // ------------------------------------------------ grudi
  'Barbell Incline Bench Press - Medium Grip': () => ({ f: g.faze(kosiPotisak, g.iznadRamena(kosiPotisak, 0.34, 0.672), g.naGrudima(kosiPotisak, 0.34, 1.355)), spust: true, o: [...g.kosaKlupa(kosiPotisak), sipka()], put: 'pravo', nacin: { oslonac: true, tempo: [0.6, 2, 0.16, 1.5], zastoj: 0.4, napor: { sake: [0, 0, -0.018] } }, ugao: 58 }),
  'Incline Dumbbell Press': () => ({ f: g.faze(kosiPotisak, g.iznadRamena(kosiPotisak, 0.21, 0.672), g.naGrudima(kosiPotisak, 0.375, 1.35, 0.15)), spust: true, o: [...g.kosaKlupa(kosiPotisak), ...g.bucice()], put: LUK_BUCICA, nacin: { oslonac: true, tempo: [0.55, 1.9, 0.16, 1.45], zastoj: 0.3 }, ugao: 52 }),
  'Dumbbell Bench Press': () => ({ f: g.faze(ravni, g.iznadRamena(ravni, 0.21), g.naGrudima(ravni, 0.385, 1.3, 0.15)), spust: true, o: [...g.klupa(), ...g.bucice()], put: LUK_BUCICA, nacin: { oslonac: true, tempo: [0.55, 1.9, 0.16, 1.4], zastoj: 0.3 }, ugao: 58 }),
  'Wide-Grip Barbell Bench Press': () => ({ f: g.faze(ravni, g.iznadRamena(ravni, 0.405, 0.636), g.naGrudima(ravni, 0.405, 1.29)), spust: true, o: [...g.klupa(), sipka()], put: LUK, nacin: { oslonac: true, tempo: [0.6, 2, 0.16, 1.5], zastoj: 0.4, napor: { sake: [0, 0, -0.018] } }, ugao: 58 }),
  'Technogym MG1000 Wide Chest Press': () => {
    // poluge vise odozgo; ručke idu od sredine grudi napred i ka sredini
    const t = g.sed({ nagib: -20, h: 0.48, gl: [10, 0, 0] })
    const [x, y, z] = [0.46, 1.68, 0.16]
    const hvat = { dlan: [0, -1, 0.2] as V3, osa: [1, -0.22, 0] as V3 }
    return {
      f: g.faze(t, { ...hvat, s: [0.38, 0.985, 0.07], lakat: [1, -0.45, -0.2] }, { ...hvat, s: [0.2, 1.065, 0.45], lakat: [1, -0.5, 0] }), put: { osovina: [y, z] }, nacin: { oslonac: true, red: { rame: -0.6 } }, ugao: 20,
      o: [
        ...g.sediste(t, { d: 0.38 }), g.naslon(t), g.cev([0.5, 1.2, -0.36], [-0.5, 1.2, -0.36], 0.026), g.cev([0, 1.2, -0.36], [0, 0.05, -0.36], 0.03), g.kutija([0, 0.03, -0.12], [0.08, 0.06, 0.6]),
        ...STRANE.flatMap(([s, k]): Predmet[] => [
          { t: 'linija', od: { p: [k * x, y, z] }, do: { ruka: s, p: [0.11, 0, 0] }, r: 0.027 }, { t: 'valjak', na: { ruka: s, p: [0.035, 0, 0] }, r: 0.016, d: 0.2 },
          { t: 'ploca', na: { ruka: s, osovina: [k * x, y, z], p: [0.12, 0.2, 0] }, r: 0.17 }, { t: 'valjak', na: { ruka: s, osovina: [k * x, y, z], p: [0.09, 0.2, 0] }, r: 0.018, d: 0.24 },
          g.cev([k * 0.5, y, z], [k * 0.5, 1.2, -0.36], 0.03), g.cev([k * 0.5, 1.2, -0.36], [k * 0.5, 0.04, -0.5], 0.03), g.cev([k * (x - 0.03), y, z], [k * 0.53, y, z], 0.036), g.kutija([k * 0.5, 0.03, -0.12], [0.07, 0.06, 1.0]),
        ]),
        g.kutija([0, 0.03, -0.4], [1.0, 0.06, 0.07]),
      ],
    }
  },

  // ------------------------------------------------ ramena
  'Machine Shoulder Press': () => {
    const t = g.sed({ nagib: -5 })
    const [y, z] = [1.33, -0.575]
    const hvat = { dlan: [0, 0, 1] as V3, osa: [1, 0, 0] as V3 }
    return { f: g.faze(t, { ...hvat, s: [0.33, 1.18, 0.1], lakat: [0.6, -1, 0.1] }, { ...hvat, s: [0.235, 1.775, -0.03], lakat: [1, -0.4, 0.4] }), o: [...g.sediste(t), g.naslon(t), ...g.toranj(-0.66), ...g.rucke(), ...g.poluge(0.42, y, z)], put: { osovina: [y, z] }, nacin: { oslonac: true, zastoj: 0.35, red: { rame: -0.4 } }, ugao: 38 }
  },
  'Machine Lateral Raise': () => {
    const t = g.sed()
    const r = (gore: number): Ruka => ({ prema: 'grudi', n: gore ? [1, -0.04, 0.06] : [0.14, -1, 0.02], p: gore ? [0.04, -0.03, 1] : [0.0, -0.04, 1], dlan: gore ? [0, -1, 0] : [-1, 0, 0], lakat: [0, -0.2, -1] })
    return {
      f: g.faze(t, r(0), r(1)), nacin: { oslonac: true, tempo: [0.35, 1.15, 0.4, 1.9] }, ugao: 28,
      o: [...g.sediste(t), g.naslon(t), ...g.toranj(-0.62), g.cev([0.2, 1.1, -0.28], [-0.2, 1.1, -0.28], 0.028), g.kutija([0, 1.1, -0.42], [0.06, 0.06, 0.3]),
        ...STRANE.flatMap(([s, x]): Predmet[] => [
          { t: 'valjak', na: { kost: 'nadlaktica', strana: s, p: [0.305, 1.185, -0.035], o: [0.22, -1, 0] }, r: 0.042, d: 0.17, mat: 'jastuk' },
          { t: 'linija', od: { p: [x * 0.2, 1.1, -0.28] }, do: { kost: 'nadlaktica', strana: s, p: [0.325, 1.185, -0.06] }, r: 0.018 },
        ])],
    }
  },
  'Cable Lateral Raise': () => {
    const t = g.stoj({ sir: 0.14 })
    return {
      f: g.faze(t, { n: [-0.05, -1, 0.24], p: [-0.32, -1, 0.3], dlan: [-0.4, 0, -1] }, { n: [1, -0.06, 0.16], p: [1, 0.0, 0.26], dlan: [0, -1, 0], lakat: [0, -0.4, -1] }, g.NA_KUKU),
      o: [...g.sajla([-0.82, 0.16, 0.2], { ruka: 'L' }), g.rucka('L')], jedna: true, nacin: { teret: { kg: 7, od: [-0.82, 0.16, 0.2] }, tempo: [0.4, 1.25, 0.35, 2], red: { podlaktica: -0.35 } }, ugao: 14,
    }
  },
  'Upright Barbell Row': () => ({
    f: g.faze(g.stoj(), { prema: 'grudi', s: [0.2, 0.83, 0.115], lakat: [1, 0, -0.3], dlan: [0, 0, -1], osa: [1, 0, 0] }, { prema: 'grudi', s: [0.2, 1.2, 0.17], lakat: [1, 0.62, 0.12], dlan: [0, -0.3, -1], osa: [1, 0, 0], rame: [5, 0] }),
    o: [sipka(0.17)], put: 'pravo', nacin: { teret: { kg: 17 }, tempo: [0.4, 1.15, 0.25, 1.7], red: { nadlaktica: 0.5 }, napor: { trup: -1.2 } }, ugao: 25,
  }),
  'Cable Rear Delt Fly': () => ({
    f: g.faze(g.stoj({ sir: 0.14 }), g.razvuci(0), g.razvuci(1)), nacin: { teret: { kg: 8, od: [[-1.15, 1.62, 0.55], [1.15, 1.62, 0.55]] }, tempo: [0.4, 1.25, 0.4, 1.9], red: { rame: 1.2, podlaktica: -0.3 } }, ugao: 150,
    o: [...g.sajla([-1.15, 1.62, 0.55], { ruka: 'L' }), ...g.sajla([1.15, 1.62, 0.55], { ruka: 'D' }), ...g.rucke()],
  }),
  'Face Pull': () => {
    const drzi = { dlan: [-1, 0, 0] as V3, osa: [0, 1, 0] as V3, prema: 'grudi' as const }
    return { f: g.faze(g.stoj({ nagib: -4, spust: 0.03, sir: 0.13 }), { ...drzi, s: [0.07, 1.5, 0.61], lakat: [1, -0.2, -0.2] }, { ...drzi, s: [0.215, 1.585, 0.085], lakat: [1, -0.25, -0.5], rame: [0, -14] }), o: g.konopac([0, 1.62, 1.3]), put: 'pravo', nacin: { teret: { kg: 3, od: [0, 1.62, 1.3] }, tempo: [0.4, 1.1, 0.45, 1.7], red: { rame: 0.9, nadlaktica: 0.5 } }, ugao: 130 }
  },

  // ------------------------------------------------ leđa
  'Lat Pulldown (Normal Grip)': () => ({ f: g.faze(uLatu, g.vuci(0, 0.32, 'nad'), g.vuci(1, 0.32, 'nad')), o: [...latMasina(), g.drska(1.05)], put: ISPRED_LICA, nacin: { tempo: [0.45, 1.25, 0.3, 2], red: { trup: 0.8, rame: 1.4 } }, ugao: 140 }),
  'Close-Grip Front Lat Pulldown': () => ({ f: g.faze(uLatu, g.vuci(0, 0.07, 'neut'), { ...g.vuci(1, 0.07, 'neut'), s: [0.07, 1.4, 0.18] }), o: [...latMasina(), ...V_RUCKA()], put: ISPRED_LICA, nacin: { tempo: [0.45, 1.25, 0.3, 2], red: { trup: 0.8, rame: 1.4 } }, ugao: 132 }),
  'Seated Cable Row (Wide Grip)': () => {
    const [a, b] = [g.niskoVeslo(10), g.niskoVeslo(-6)]
    const hvat = { dlan: [0, -1, 0] as V3, osa: [1, 0, 0] as V3 }
    return { f: g.faze([a, b], { ...hvat, s: [0.37, 0.88, 0.735], lakat: [1, -0.4, -0.3], rame: [0, 12] }, { ...hvat, s: g.naTrupu(b, [0.37, 1.235, 0.16]), lakat: [0.9, -0.3, -1], rame: [-2, -14] }), o: [...veslacka([0, 0.72, 1.5]), g.drska(1.0)], put: 'pravo', nacin: { tempo: [0.45, 1.2, 0.35, 1.9], red: { trup: 0.7, rame: 1.1 } }, ugao: 128 }
  },
  'Cable Flexion Row': () => {
    const [a, b] = [g.niskoVeslo(22, { kic: [36, 0, 0], gl: [14, 0, 0] }), g.niskoVeslo(-4)]
    const hvat = { dlan: [-1, 0, 0] as V3, osa: [0, 1, 0] as V3 }
    return { f: g.faze([a, b], { ...hvat, n: [-0.2, -0.24, 1], p: [-0.24, -0.24, 1], rame: [0, 12] }, { ...hvat, s: g.naTrupu(b, [0.065, 1.12, 0.15]), lakat: [0.3, -0.35, -1], rame: [-2, -14] }), o: [...veslacka([0, 0.5, 1.5]), ...V_RUCKA()], put: 'pravo', nacin: { tempo: [0.45, 1.6, 0.35, 2.2], red: { trup: 0.6, kicma: 0.6, rame: -0.4 } }, ugao: 104 }
  },
  'Technogym Pure Strength Low Row': () => {
    // jastuk uz grudi, poluge vise ispred; ručke idu odozdo ka struku, nazad i naviše
    const t = g.sed({ nagib: 3 })
    const [x, y, z] = [0.32, 1.47, 0.525]
    const hvat = { dlan: [-1, 0, 0] as V3, osa: [0, 1, 0.25] as V3 }
    return {
      f: g.faze(t, { ...hvat, s: [0.27, 0.72, 0.485], lakat: [0.5, -0.3, -1], rame: [-2, 10] }, { ...hvat, s: [0.27, 0.875, 0.06], lakat: [0.35, 0.1, -1], rame: [-2, -14] }), put: { osovina: [y, z] }, nacin: { oslonac: true, tempo: [0.4, 1.15, 0.35, 1.9], red: { rame: 1.1 } }, ugao: 122,
      o: [
        ...g.sediste(t, { d: 0.36, napred: 0.04 }), g.naslon(t, { ispred: true, d: 0.34, od: 0.36, sir: 0.25 }), g.cev([0, 0.95, 0.24], [0, 0.95, 0.5], 0.03),
        g.cev([x + 0.04, y, z], [-x - 0.04, y, z], 0.03), g.kutija([0, 0.03, 0.2], [0.08, 0.06, 1.0]), g.kutija([0, 0.03, 0.62], [0.9, 0.06, 0.08]), g.kutija([0, 0.03, -0.28], [0.7, 0.06, 0.08]),
        ...STRANE.flatMap(([s, k]): Predmet[] => [
          { t: 'linija', od: { p: [k * x, y, z] }, do: { ruka: s, p: [-0.1, 0, 0] }, r: 0.026 }, { t: 'valjak', na: { ruka: s, p: [-0.03, 0, 0] }, r: 0.016, d: 0.2 },
          { t: 'linija', od: { p: [k * x, y, z] }, do: { ruka: s, osovina: [k * x, y, z], p: [0, 0.12, -0.3] }, r: 0.026 },
          { t: 'valjak', na: { ruka: s, osovina: [k * x, y, z], p: [0.09, 0.12, -0.3] }, r: 0.018, d: 0.24 }, { t: 'ploca', na: { ruka: s, osovina: [k * x, y, z], p: [0.12, 0.12, -0.3] }, r: 0.17 },
          g.cev([k * 0.1, y, z], [k * 0.1, 0.05, 0.62], 0.03),
        ]),
      ],
    }
  },
  'Bent Over Two-Dumbbell Row': () => {
    const t = (nagib: number) => g.stoj({ nagib, spust: 0.1, sir: 0.13, gl: [-26, 0, 0] })
    // podlaktica visi pravo nadole sve vreme: lakat vodi, bučica ide ka kuku
    return { f: g.faze([t(56), t(52)], { n: [0.08, -1, 0.02], p: [0.03, -1, 0.04], dlan: [-0.5, 0, -1], rame: [0, 8] }, { n: [0.36, -0.22, -0.82], p: [0.02, -1, 0.06], dlan: [-1, 0, -0.15], rame: [-2, -14] }), o: g.bucice(), nacin: { teret: { kg: 4 }, tempo: [0.35, 1.05, 0.25, 1.6], red: { rame: 1.1, trup: 0.5 }, napor: { trup: -2 } }, ugao: 58 }
  },
  'Barbell Shrug': () => {
    const r = (gore: number): Ruka => ({ n: [0.16, -1, 0.08], p: [0.1, -1, 0.14], dlan: [0, 0, -1], osa: [1, 0, 0], rame: [gore ? 21 : -5, 0] })
    return { f: g.faze(g.stoj({ nagib: 2 }), r(0), r(1)), o: [sipka()], nacin: { teret: { kg: 45 }, tempo: [0.4, 0.8, 0.5, 1.35], zastoj: 0 }, ugao: 155 }
  },
  'Dumbbell Shrug': () => ({ f: g.faze(g.stoj({ nagib: 2 }), { ...g.NOSI, rame: [-5, 0] }, { ...g.NOSI, rame: [21, 0] }), o: g.bucice(), nacin: { teret: { kg: 28 }, tempo: [0.4, 0.8, 0.5, 1.35], zastoj: 0 }, ugao: 155 }),
  'Back Raise (45 Degree)': () => {
    // telo je oslonjeno na butine, noge miruju pod 45°, trup se savija u kuku
    const y = 0.94
    const u: V3 = [0, -0.707, -0.707] // od kuka ka stopalima
    const n: V3 = [0, -0.707, 0.707] // ispred butina
    const na = (duz: number, od: number): V3 => [0, y + u[1] * duz + n[1] * od, u[2] * duz + n[2] * od]
    const noge = { L: { b: [0.05, u[1], u[2]], g: [0.0, u[1], u[2]], kol: [0.05, -0.7, 0.7] }, D: { b: [0.05, u[1], u[2]], g: [0.0, u[1], u[2]], kol: [0.05, -0.7, 0.7] } } as g.Telo['noge']
    const t = (trup: number, kic: number): g.Telo => ({ kuk: [0, y, 0], trup: [trup, 0, 0], kicma: [kic, 0, 0], glava: [-8, 0, 0], noge })
    const f = g.faze([t(46, 0), t(112, 14)], g.SKRSTENE.L, g.SKRSTENE.L).map((p) => ({ ...p, ruke: g.SKRSTENE })) as g.Izvedba['f']
    return {
      f, spust: true, nacin: { tempo: [0.55, 2.1, 0.25, 1.7], red: { kicma: -0.9 } }, ugao: 112,
      o: [
        ...STRANE.map(([, x]): Predmet => { const c = na(0.2, 0.135); return g.kutija([x * 0.1, c[1], c[2]], [0.17, 0.08, 0.27], 'jastuk', [0, 0.707, -0.707], 0.03) }),
        g.valjak(na(0.77, -0.085), 0.42, 0.045), g.kutija(na(0.93, 0.06), [0.42, 0.03, 0.3], 'metal', [0, 0.707, 0.707]),
        g.cev(na(0.1, 0.2), na(0.98, 0.2), 0.03), g.cev(na(0.22, 0.2), [0, 0.04, 0.32], 0.03), g.cev(na(0.93, 0.2), [0, 0.04, -0.62], 0.03), g.kutija([0, 0.03, -0.15], [0.08, 0.06, 1.1]), g.kutija([0, 0.03, 0.36], [0.5, 0.06, 0.08]), g.kutija([0, 0.03, -0.66], [0.5, 0.06, 0.08]),
      ],
    }
  },

  // ------------------------------------------------ ruke
  'Dumbbell Curl': () => ({ f: g.faze(g.stoj(), g.pregib(0, 'pod'), g.pregib(1, 'pod')), o: g.bucice(), nacin: { teret: { kg: 12 }, tempo: [0.4, 1.2, 0.3, 1.95], zastoj: 0.35, red: { nadlaktica: -1.2 }, napor: { trup: -1.5 } }, ugao: 32 }),
  'Hammer Curls': () => ({ f: g.faze(g.stoj(), g.pregib(0, 'neut'), g.pregib(1, 'neut')), o: g.bucice(), nacin: { teret: { kg: 14 }, tempo: [0.4, 1.2, 0.3, 1.95], zastoj: 0.35, red: { nadlaktica: -1.2 }, napor: { trup: -1.5 } }, ugao: 48 }),
  'Incline Dumbbell Curl': () => {
    const t = g.ledja(52, 0.46)
    return { f: g.faze(t, { n: [0.17, -1, -0.04], p: [0.1, -1, 0.06], dlan: [0, 0, 1] }, { n: [0.17, -1, 0.08], p: [0.02, 0.72, 0.68], dlan: [0, 0.68, -0.72] }), o: [...g.kosaKlupa(t), ...g.bucice()], nacin: { oslonac: true, tempo: [0.45, 1.3, 0.3, 2.1], zastoj: 0.35, red: { nadlaktica: -1.2 } }, ugao: 55 }
  },
  'Cable Rope Twist Curl': () => ({ f: g.faze(g.stoj({ spust: 0.01 }), { ...g.pregib(0, 'neut'), n: [0.08, -1, 0.05], p: [-0.12, -1, 0.42] }, { ...g.pregib(1, 'pod'), n: [0.08, -1, 0.14], p: [0.02, 0.74, 0.66] }), o: g.konopac([0, 0.16, 1.05]), nacin: { teret: { kg: 5, od: [0, 0.16, 1.05] }, tempo: [0.4, 1.25, 0.35, 1.9], red: { nadlaktica: -1.2, saka: -0.3 }, napor: { trup: -1 } }, ugao: 48 }),
  'Cable Triceps Pushdown (Rope)': () => {
    const t = g.stoj({ nagib: 9, spust: 0.02 })
    const r = (dole: number): Ruka => ({ n: [0.06, -1, 0.1], p: dole ? [0.1, -1, 0.1] : [-0.16, 0.42, 0.9], dlan: dole ? [-0.8, 0, -0.6] : [-1, 0, 0] })
    return { f: g.faze(t, r(0), r(1)), o: g.konopac([0, 2.02, 0.72]), nacin: { teret: { kg: 10, od: [0, 2.02, 0.72] }, tempo: [0.35, 1.05, 0.45, 1.7], red: { nadlaktica: -0.6 }, luk: { p: [-0.09, 0, 0] } }, ugao: 62 }
  },
  'Cable Overhead Triceps Extension': () => {
    const t = g.stoj({ nagib: 20, spust: 0.07, z: -0.02, gl: [2, 0, 0] })
    // iskorak: levo stopalo napred, desno nazad na prstima
    t.noge = { L: { s: [0.11, 0.018, 0.34], okret: 6, kol: [0.15, 0, 1] }, D: { s: [0.11, 0.018, -0.26], okret: 8, peta: 34, kol: [0.15, 0, 1] } }
    const r = (gore: number): Ruka => ({ prema: 'grudi', n: gore ? [0.0, 1, 0.3] : [0.02, 1, 0.34], p: gore ? [0.02, 1, 0.26] : [-0.13, -0.3, -1], dlan: [-1, 0, 0], lakat: [0.2, 0.4, 1] })
    return { f: g.faze(t, r(0), r(1)), o: g.konopac([0, 1.05, -1.35]), nacin: { teret: { kg: 3, od: [0, 1.05, -1.35] }, tempo: [0.35, 1.15, 0.4, 1.9], red: { nadlaktica: -0.5 }, luk: { p: [-0.07, 0, 0] } }, ugao: 82 }
  },

  'Technogym Pure Strength Seated Dip': () => {
    // poluge se okreću nisko iza sedišta: ručke idu naniže i malo napred, a tegovi se iza ose dižu
    const t = g.sed({ h: 0.46, nagib: -7, gl: [5, 0, 0] })
    const [x, y, z] = [0.4, 0.447, -0.5]
    const r = (dole: number): Ruka => ({
      s: dole ? [0.27, 0.46, 0.085] : [0.27, 0.715, 0.02], lakat: dole ? [0.5, 0.1, -1] : [0.35, 0.3, -1], dlan: [-1, 0, 0], osa: dole ? [0, 0.02, 1] : [0, 0.45, 0.89], rame: dole ? [-5, 2] : [7, -6],
    })
    return {
      f: g.faze(t, r(0), r(1)), put: { osovina: [y, z] }, nacin: { oslonac: true, tempo: [0.4, 1.2, 0.35, 1.9], zastoj: 0.3, red: { rame: 0.5 } }, ugao: 114,
      o: [
        ...g.sediste(t, { d: 0.4, napred: 0.08 }), g.naslon(t, { d: 0.44, od: 0.24, sir: 0.27 }), g.cev([0, 0.72, -0.22], [0, 0.05, -0.3], 0.03),
        g.valjak([0, 0.665, 0.25], 0.46, 0.05), g.cev([0, 0.66, 0.25], [0, 0.66, 0.6], 0.024), g.kutija([0, 0.34, 0.62], [0.07, 0.68, 0.07]), g.kutija([0, 0.03, 0.62], [0.5, 0.06, 0.08]),
        g.kutija([0, 0.03, 0], [0.08, 0.06, 1.24]), g.kutija([0, 0.03, z], [0.98, 0.06, 0.08]), g.cev([x + 0.02, y, z], [-x - 0.02, y, z], 0.03), g.kutija([0, y / 2, z], [0.08, y, 0.08]),
        ...STRANE.flatMap(([s, k]): Predmet[] => [
          { t: 'linija', od: { p: [k * x, y, z] }, do: { ruka: s, osovina: [k * x, y, z], p: [0, 0.5, 0] }, r: 0.026 }, { t: 'linija', od: { ruka: s, osovina: [k * x, y, z], p: [0, 0.5, 0] }, do: { ruka: s, p: [-0.06, 0, 0] }, r: 0.02 }, { t: 'valjak', na: { ruka: s }, r: 0.016, d: 0.17 },
          { t: 'linija', od: { p: [k * x, y, z] }, do: { ruka: s, osovina: [k * x, y, z], p: [0, -0.2, 0] }, r: 0.026 },
          { t: 'valjak', na: { ruka: s, osovina: [k * x, y, z], p: [0.09, -0.2, 0] }, r: 0.018, d: 0.24 }, { t: 'ploca', na: { ruka: s, osovina: [k * x, y, z], p: [0.1, -0.2, 0] }, r: 0.17 },
        ]),
      ],
    }
  },

  // ------------------------------------------------ noge
  'Goblet Squat': () => {
    const drzi: Ruka = { prema: 'grudi', s: [0.048, 1.3, 0.215], lakat: [0.55, -1, 0.1], dlan: [-1, 0.35, 0], prst: [-0.05, 0.75, 0.65], prsti: 0.15 }
    return { f: g.faze([g.stoj({ sir: 0.19, prsti: 26, spust: 0.01 }), g.stoj({ sir: 0.19, prsti: 26, spust: 0.43, nagib: 24, z: -0.17, gl: [-12, 0, 0] })], drzi, drzi), spust: true, o: [{ t: 'bucica', na: { kost: 'grudi', p: [0, 1.25, 0.215], o: [0, 1, 0], g: [0, 0, 1] }, d: 0.17 }], nacin: { teret: { kg: 12 }, tempo: [0.65, 1.95, 0.16, 1.5], zastoj: 0.35, red: { kuk: 0.9, trup: 0.7 }, napor: { trup: 4 } }, ugao: 38 }
  },
  'Technogym Pure Strength Hack Squat': () => {
    // leđa klize po šinama pod 45°, stopala na velikoj kosoj ploči ispred
    const nag = 45
    const [s, c] = [Math.sin((nag * Math.PI) / 180), Math.cos((nag * Math.PI) / 180)]
    const niz = (d: number, iza = 0, x = 0): V3 => [x, 0.845 - d * c - iza * s, -0.21 + d * s - iza * c]
    const noga: Noga = { s: [0.15, 0.34, 0.52], okret: 14, peta: -38, kol: [0.4, 1, 0.8] }
    const t = (d: number): g.Telo => ({ kuk: niz(d), trup: [-nag, 0, 0], kicma: [0, 0, 0], glava: [10, 0, 0], noge: g.oba(noga) })
    const drzi: Ruka = { prema: 'grudi', s: [0.27, 1.5, 0.07], lakat: [0.7, -1, 0.2], dlan: [0, -0.4, 1], osa: [1, 0, 0] }
    const naLedjima = (p: V3, m: V3, mat: 'jastuk' | 'metal', gg: V3 = [0, 0, 1]): Predmet => ({ t: 'kutija', na: { kost: 'grudi', p, o: [1, 0, 0], g: gg }, m, mat, obla: mat === 'jastuk' ? 0.03 : 0.012 })
    const vrh = niz(-0.86, 0.31)
    return {
      f: g.faze([t(-0.005), t(0.41)], drzi, drzi), spust: true, nacin: { oslonac: true, tempo: [0.55, 2.1, 0.2, 1.6], zastoj: 0.4 }, ugao: 66,
      o: [
        naLedjima([0, 1.2, -0.185], [0.34, 0.08, 0.82], 'jastuk'), naLedjima([0, 1.2, -0.245], [0.6, 0.04, 0.5], 'metal'),
        ...STRANE.flatMap(([str, x]): Predmet[] => [
          { t: 'kutija', na: { kost: 'grudi', strana: str, p: [0.135, 1.51, -0.02], o: [0, 0, 1], g: [0.12, 1, 0] }, m: [0.28, 0.07, 0.11], mat: 'jastuk', obla: 0.03 },
          g.rucka(str, 0.13), { t: 'linija', od: { ruka: str }, do: { kost: 'grudi', strana: str, p: [0.27, 1.42, -0.25] }, r: 0.015 },
          { t: 'ploca', na: { kost: 'grudi', strana: str, p: [0.43, 1.32, -0.27], o: [1, 0, 0] }, r: 0.19 }, { t: 'linija', od: { kost: 'grudi', strana: str, p: [0.25, 1.32, -0.27] }, do: { kost: 'grudi', strana: str, p: [0.5, 1.32, -0.27] }, r: 0.02 },
          g.cev(niz(0.8, 0.31, x * 0.24), niz(-0.86, 0.31, x * 0.24), 0.026), g.kutija([x * 0.24, vrh[1] / 2, vrh[2]], [0.06, vrh[1], 0.06]),
          g.kutija([x * 0.33, 0.16, 0.6], [0.05, 0.3, 0.05]), g.kutija([x * 0.33, 0.03, 0.02], [0.07, 0.06, 1.3]),
        ]),
        g.kutija([0, 0.325, 0.555], [0.74, 0.03, 0.62], 'metal', [0, 0.788, -0.616]), g.kutija([0, 0.03, vrh[2]], [0.62, 0.06, 0.08]), g.kutija([0, 0.03, 0.3], [0.6, 0.06, 0.07]),
      ],
    }
  },
  'Leg Press': () => {
    // leđa leže, ploča sa tegovima klizi po šinama pod 45° ka kukovima i od njih
    const [nag, sina] = [38, Math.SQRT1_2]
    const kuk: V3 = [0, 0.4, 0]
    /** mesto na putu ploče: koliko od kukova duž šine i koliko iznad te prave */
    const na = (duz: number, iznad = 0, x = 0): V3 => [x, kuk[1] + (duz + iznad) * sina, (duz - iznad) * sina]
    const t = (duz: number): g.Telo => ({ kuk, trup: [-90 + nag, 0, 0], kicma: [0, 0, 0], glava: [16, 0, 0], noge: g.oba<Noga>({ s: na(duz, 0.17, 0.16), okret: 5, peta: -135, kol: [0.35, 1, -0.6] }) })
    const drzi: Ruka = { s: [0.33, 0.44, 0.08], lakat: [1, 0.2, -0.5], dlan: [-1, 0, 0], osa: [0, 0.89, 0.46] }
    const [a, b] = [t(0.86), t(0.53)]
    const nn: V3 = [0, sina, sina] // pravac šine
    const upravno: V3 = [0, sina, -sina]
    const uzPlocu = (duz: number, iznad: number, x = 0): V3 => [x, (duz + iznad) * sina, (duz - iznad) * sina]
    const sediste = Math.sin((nag * Math.PI) / 180)
    return {
      f: g.faze([a, b], drzi, drzi), spust: true, nacin: { oslonac: true, tempo: [0.55, 2.1, 0.2, 1.6], zastoj: 0.4 }, ugao: 104,
      o: [
        g.naslon(a, { d: 0.9, od: 0.42, sir: 0.34 }), g.kutija([0, kuk[1] - 0.15 * sediste - 0.03, 0.07], [0.36, 0.08, 0.3], 'jastuk', [0, sediste, -0.788], 0.03),
        { t: 'kutija', na: { stopala: uzPlocu(0.035, -0.06), o: [1, 0, 0], g: nn }, m: [0.66, 0.03, 0.5], mat: 'metal' },
        { t: 'linija', od: { stopala: uzPlocu(0.24, -0.24, 0.66) }, do: { stopala: uzPlocu(0.24, -0.24, -0.66) }, r: 0.022 },
        g.kutija([0, 0.03, -0.35], [0.08, 0.06, 0.8]), ...[-0.74, -0.24, 1.02].map((z) => g.kutija([0, 0.03, z], [0.92, 0.06, 0.08])),
        g.cev([0, 0.5, -0.45], [0, 0.05, -0.45], 0.03), g.cev([0, 0.7, -0.7], [0, 0.05, -0.74], 0.03), g.cev([0, 0.27, 0.03], [0, 0.05, -0.24], 0.03),
        ...STRANE.flatMap(([s, x]): Predmet[] => [
          { t: 'linija', od: { stopala: uzPlocu(0.04, -0.12, x * 0.24) }, do: { stopala: uzPlocu(0.24, -0.24, x * 0.24) }, r: 0.026 },
          { t: 'kutija', na: { stopala: uzPlocu(0.24, -0.24, x * 0.42), o: [1, 0, 0], g: upravno }, m: [0.08, 0.09, 0.2], mat: 'metal' },
          { t: 'ploca', na: { stopala: uzPlocu(0.24, -0.24, x * 0.54), o: [1, 0, 0] }, r: 0.2 }, { t: 'ploca', na: { stopala: uzPlocu(0.24, -0.24, x * 0.585), o: [1, 0, 0] }, r: 0.2 },
          g.cev(na(-0.42, -0.07, x * 0.42), na(1.44, -0.07, x * 0.42), 0.028), g.kutija([x * 0.42, 0.68, 1.02], [0.06, 1.3, 0.06]), g.kutija([x * 0.42, 0.03, 0.1], [0.07, 0.06, 1.9]),
          g.rucka(s, 0.15), { t: 'linija', od: { ruka: s, p: [-0.06, 0, 0] }, do: { p: na(0.12, -0.07, x * 0.42) }, r: 0.016 },
        ]),
      ],
    }
  },
  'Leg Extension': () => {
    const t = (noga: Noga) => g.sed({ h: 0.56, nagib: -12, noge: noga })
    const [a, b] = [t(potkolenica([0, -1, -0.12])), t(potkolenica([0, 0.0, 1], 12))]
    return { f: g.faze([a, b], drziSediste, drziSediste), o: masinaZaNoge(a, [0, 0.14, 0.045]), nacin: { oslonac: true, tempo: [0.35, 1.15, 0.5, 1.9] }, ugao: 52 }
  },
  'Seated Leg Curl': () => {
    const t = (noga: Noga) => g.sed({ h: 0.56, nagib: -14, noge: noga })
    const [a, b] = [t(potkolenica([0, 0.0, 1], 0)), t(potkolenica([0, -1, -0.32], 8))]
    return { f: g.faze([a, b], drziSediste, drziSediste), o: masinaZaNoge(a, [0, 0.14, -0.13], [g.valjak([0, 0.795, 0.3], 0.42, 0.05), g.cev([-0.2, 0.795, 0.3], [-0.29, 0.795, 0.3], 0.018), g.cev([-0.29, 0.81, 0.3], [-0.29, 0.5, 0.2], 0.02), g.cev([-0.29, 0.5, 0.2], [-0.1, 0.5, 0.2], 0.02)]), nacin: { oslonac: true, tempo: [0.35, 1.15, 0.4, 1.9] }, ugao: 62 }
  },
}
