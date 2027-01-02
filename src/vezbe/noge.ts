/** Noge: čučnjevi, mrtvo dizanje, zadnjica i listovi. */
import type { Noga, Ruka, V3 } from '../figura/Kostur'
import * as g from './gradja'
import { drziSediste, sipka, STRANE } from './gradja'
import type { Mesto, Predmet } from './oprema'

const X: V3 = [1, 0, 0]
const NAZAD: V3 = [0, 0, -1]
const naKosti = (kost: string, p: V3, strana: 'L' | 'D' = 'L', o: V3 = X, gg?: V3) => ({ kost, strana, p, o, g: gg })

/** listovi: jastučići stoje, peta ide od ispod ivice do najvišeg mesta; kukovi prate opruženu nogu */
const PETA = { dole: -17, gore: 36 }
const skocni = (peta: number) => {
  const a = (peta * Math.PI) / 180
  return 0.055 * (Math.cos(a) - 1) + 0.128 * Math.sin(a)
}
/** na prednjem delu stopala, na stepeniku visine H */
const naStepeniku = (peta: number, H: number): g.Telo => ({ kuk: [0, 0.886 + H + skocni(peta), 0.012], trup: [0, 0, 0], kicma: [0, 0, 0], glava: [0, 0, 0], noge: g.oba<Noga>({ s: [0.1, 0.018 + H, 0.085], okret: 6, peta, kol: [0.15, 0, 1] }) })

/** mašina za kukove: kolena se šire ili, sa jastucima iznutra, skupljaju */
function rasiriNoge(skupi: boolean): g.Izvedba {
  const t = (rasiri: number) => g.sed({ h: 0.5, nagib: -14, noge: { b: rasiri ? [0.72, 0.02, 1] : [0.06, 0.02, 1], g: rasiri ? [0.14, -1, 0.14] : [0, -1, 0.12], kol: [0.2, 1, 0.4] } })
  const [a, b] = skupi ? [t(1), t(0)] : [t(0), t(1)]
  // jastuk je sa one strane butine koja gura
  const x0 = skupi ? 0.0 : 0.185
  return {
    f: g.faze([a, b], drziSediste, drziSediste), nacin: { oslonac: true, tempo: [0.35, 1.1, 0.5, 1.8] }, ugao: 24,
    o: [
      ...g.sediste(a, { d: 0.44, napred: 0.08 }), g.naslon(a), ...g.toranj(-0.66), ...g.rucke(),
      ...STRANE.flatMap(([s, x]): Predmet[] => [
        { t: 'kutija', na: naKosti('butina', [x0, skupi ? 0.56 : 0.55, -0.01], s, [0, 1, 0], [1, 0, 0]), m: [0.18, skupi ? 0.035 : 0.05, 0.14], mat: 'jastuk', obla: 0.022 },
        { t: 'linija', od: { p: [x * 0.1, 0.36, 0.1] }, do: naKosti('butina', [x0 + (skupi ? 0 : 0.035), 0.52, -0.07], s), r: 0.022 },
        { t: 'kutija', na: naKosti('stopalo', [0.09, -0.018, 0.03], s, X, [0, 1, 0]), m: [0.13, 0.025, 0.28], mat: 'metal' }, { t: 'linija', od: { p: [x * 0.1, 0.3, 0.1] }, do: naKosti('stopalo', [0.09, -0.03, -0.02], s), r: 0.018 },
      ]),
      g.kutija([0, 0.33, 0.12], [0.3, 0.1, 0.1]),
    ],
  }
}

/** šipka na leđima, šake je drže uz ramena */
const NA_LEDJIMA: V3 = [0, 1.465, -0.115]
const drziNaLedjima: Ruka = { prema: 'grudi', s: [0.285, 1.465, -0.115], lakat: [0.4, -1, -0.5], dlan: [0, 0, 1], osa: X, rame: [2, -16] }
/** šestougaoni ram oko tela: [x, z] uglova, levo pa desno */
const RAM: [number, number][] = [[0.54, 0], [0.2, 0.34], [-0.2, 0.34], [-0.54, 0], [-0.2, -0.34], [0.2, -0.34]]

export const NOGE: Record<string, () => g.Izvedba> = {
  'Barbell Squat': () => {
    const drzi = drziNaLedjima
    return {
      f: g.faze([g.stoj({ sir: 0.17, prsti: 20, spust: 0.01, nagib: 4 }), g.stoj({ sir: 0.17, prsti: 20, spust: 0.42, nagib: 37, z: -0.215, gl: [-22, 0, 0] })], drzi, drzi), spust: true,
      o: [{ t: 'sipka', na: naKosti('grudi', NA_LEDJIMA), d: 1.9, teg: 0.21 }], nacin: { teret: { kg: 30 }, tempo: [0.65, 1.95, 0.16, 1.5], zastoj: 0.4, red: { kuk: 0.9, trup: 0.7 }, napor: { trup: 4 } }, ugao: 48,
    }
  },
  'Smith Machine Squat': () => {
    // šipka klizi po šinama, pa je dubina na kojoj stoji ista sve vreme
    const z = -0.1
    const t = (y: number, nagib: number, gl: number) => ({ ...g.stoj({ sir: 0.16, prsti: 16, gl: [gl, 0, 0] }), kuk: g.osloni(nagib, [NA_LEDJIMA[1], NA_LEDJIMA[2]], [y, z]), trup: [nagib, 0, 0] as V3 })
    return {
      f: g.faze([t(1.45, 3, 0), t(1.03, 24, -14)], drziNaLedjima, drziNaLedjima), spust: true, nacin: { tempo: [0.65, 1.95, 0.16, 1.5], zastoj: 0.4, oslonac: true }, ugao: 48,
      o: [{ t: 'sipka', na: naKosti('grudi', NA_LEDJIMA), d: 1.9, teg: 0.21 }, ...g.smit(z, (x) => naKosti('grudi', [x, NA_LEDJIMA[1], NA_LEDJIMA[2]]))],
    }
  },
  'Front Barbell Squat': () => {
    const drzi: Ruka = { prema: 'grudi', s: [0.22, 1.475, 0.115], lakat: [0.25, -0.5, 1], dlan: [0, 1, 0.3], prst: [-0.2, 0.25, -1], prsti: 0.35, rame: [4, 8] }
    return {
      f: g.faze([g.stoj({ sir: 0.18, prsti: 22, spust: 0.01, nagib: 1 }), g.stoj({ sir: 0.18, prsti: 22, spust: 0.44, nagib: 22, z: -0.17, gl: [-12, 0, 0] })], drzi, drzi), spust: true,
      o: [{ t: 'sipka', na: naKosti('grudi', [0, 1.455, 0.105]), d: 1.9, teg: 0.2 }], nacin: { teret: { kg: 24 }, tempo: [0.65, 1.95, 0.16, 1.5], zastoj: 0.4, red: { kuk: 0.9, trup: 0.7 }, napor: { trup: 4 } }, ugao: 48,
    }
  },
  'Bodyweight Squat': () => {
    const ruka = (dole: number): Ruka => ({ n: dole ? [-0.02, 0.02, 1] : [0.1, -0.9, 0.5], p: dole ? [-0.1, 0.04, 1] : [-0.1, -0.5, 1], dlan: [-0.5, -1, 0], lakat: [1, -1, 0], prsti: -0.2 })
    return {
      f: g.faze([g.stoj({ sir: 0.18, prsti: 22, spust: 0.01, nagib: 2 }), g.stoj({ sir: 0.18, prsti: 22, spust: 0.44, nagib: 32, z: -0.2, gl: [-18, 0, 0] })], ruka(0), ruka(1)), spust: true, o: [],
      nacin: { tempo: [0.5, 1.7, 0.16, 1.3], red: { kuk: 0.9, trup: 0.7 }, napor: { trup: 3 } }, ugao: 48,
    }
  },
  'Dumbbell Squat': () => ({
    f: g.faze([g.stoj({ sir: 0.16, prsti: 18, spust: 0.01, nagib: 2 }), g.stoj({ sir: 0.16, prsti: 18, spust: 0.4, nagib: 34, z: -0.2, gl: [-20, 0, 0] })], g.NOSI, { ...g.NOSI, n: [0.2, -1, 0], p: [0.1, -1, 0.02] }), spust: true, o: g.bucice(),
    nacin: { teret: { kg: 14 }, tempo: [0.6, 1.9, 0.16, 1.45], zastoj: 0.35, red: { kuk: 0.9, trup: 0.7 }, napor: { trup: 3 } }, ugao: 48,
  }),
  'Dumbbell Lunges': () => {
    // leva noga iskorači, pa se telo spusti između stopala; u povratku se odgurne nazad
    const t = (y: number, z: number, nagib: number, L: V3, peta: number): g.Telo => ({ kuk: [0, y, z], trup: [nagib, 0, 0], kicma: [0, 0, 0], glava: [-0.4 * nagib, 0, 0], noge: { L: { s: L, okret: 5, kol: [0.12, 0, 1] }, D: { s: [0.1, 0.018, 0.085], okret: 5, peta, kol: [0.08, -0.3, 1] } } })
    return {
      f: g.faze([t(0.888, 0.01, 1, [0.1, 0.018, 0.085], 4), t(0.5, 0.33, 7, [0.1, 0.018, 0.8], 52)], g.NOSI, g.NOSI), spust: true, o: g.bucice(),
      nacin: { korak: 0.09, tempo: [0.5, 1.9, 0.2, 1.6], zastoj: 0.2 }, ugao: 62,
    }
  },
  'Sumo Deadlift': () => {
    // široko stopala, šake između kolena; šipka ide pravo uz potkolenice
    const hvat = { dlan: NAZAD, osa: X, lakat: [1, 0, -0.3] as V3 }
    const t = (spust: number, nagib: number, z: number, gl: number) => ({ ...g.stoj({ sir: 0.4, prsti: 40, spust, nagib, z, gl: [gl, 0, 0] }), noge: g.oba<Noga>({ s: [0.4, 0.018, 0.085], okret: 40, kol: [1.1, 0, 1] }) })
    return {
      f: g.faze([t(0.415, 50, -0.27, -22), t(0.07, -1, 0.02, 0)], { ...hvat, s: [0.16, 0.232, 0.1], rame: [-2, 6] }, { ...hvat, s: [0.17, 0.725, 0.12] }), o: [sipka(0.21)], put: 'pravo',
      nacin: { teret: { kg: 34 }, tempo: [0.45, 1.5, 0.45, 1.8], zastoj: 0.4, red: { trup: -0.9, kuk: -0.2 } }, ugao: 38,
    }
  },
  'Trap Bar Deadlift': () => {
    const t = (spust: number, nagib: number, z: number, gl: number) => g.stoj({ sir: 0.13, prsti: 10, spust, nagib, z, gl: [gl, 0, 0] })
    const hvat = { dlan: [-1, 0, 0] as V3, osa: [0, 0, 1] as V3, lakat: [1, 0, -0.4] as V3 }
    const uRamu = (x: number, z: number): Mesto => ({ ruke: true, pom: [x, 0, z] })
    return {
      f: g.faze([t(0.435, 48, -0.3, -20), t(0, -1, 0.012, 0)], { ...hvat, s: [0.32, 0.232, 0.03], rame: [-2, 4] }, { ...hvat, s: [0.32, 0.805, 0.02] }), put: 'pravo',
      nacin: { teret: { kg: 34 }, tempo: [0.45, 1.45, 0.45, 1.8], zastoj: 0.4, red: { trup: -0.8, kuk: -0.2 } }, ugao: 46,
      o: [
        ...RAM.map(([x, z], i): Predmet => ({ t: 'linija', od: uRamu(x, z), do: uRamu(...RAM[(i + 1) % 6]), r: 0.016 })),
        ...STRANE.flatMap(([s, k]): Predmet[] => [
          g.rucka(s, 0.16), { t: 'linija', od: uRamu(k * 0.32, 0.23), do: uRamu(k * 0.32, -0.23), r: 0.013 }, { t: 'linija', od: uRamu(k * 0.54, 0), do: uRamu(k * 0.84, 0), r: 0.022 },
          ...[0.66, 0.71].map((x): Predmet => ({ t: 'ploca', na: { ...uRamu(k * x, 0), o: X }, r: 0.225 })),
        ]),
      ],
    }
  },
  'Good Morning': () => ({
    f: g.faze([g.stoj({ sir: 0.15, prsti: 12, spust: 0.01, nagib: 2 }), g.stoj({ sir: 0.15, prsti: 12, spust: 0.09, nagib: 72, z: -0.25, gl: [-24, 0, 0] })], drziNaLedjima, drziNaLedjima), spust: true,
    o: [{ t: 'sipka', na: naKosti('grudi', NA_LEDJIMA), d: 1.9, teg: 0.17 }], nacin: { teret: { kg: 14 }, tempo: [0.5, 2, 0.2, 1.5], zastoj: 0.3, red: { kuk: 0.4 } }, ugao: 62,
  }),
  'Romanian Deadlift': () => {
    const hvat = { dlan: NAZAD, osa: X }
    return {
      f: g.faze([g.stoj({ sir: 0.11, prsti: 8, nagib: -1 }), g.stoj({ sir: 0.11, prsti: 8, spust: 0.07, nagib: 74, z: -0.27, gl: [-22, 0, 0] })], { ...hvat, n: [0.12, -1, 0.1], p: [0.06, -1, 0.2] }, { ...hvat, n: [0.12, -1, -0.16], p: [0.06, -1, -0.1], rame: [-2, 4] }),
      spust: true, o: [sipka(0.21)], nacin: { teret: { kg: 30 }, tempo: [0.5, 2, 0.2, 1.5], zastoj: 0.3, red: { kuk: 0.4 } }, ugao: 62,
    }
  },
  'Stiff-Legged Dumbbell Deadlift': () => ({
    f: g.faze([g.stoj({ sir: 0.11, prsti: 8, nagib: -1 }), g.stoj({ sir: 0.11, prsti: 8, spust: 0.035, nagib: 80, z: -0.24, gl: [-20, 0, 0] })], { n: [0.06, -1, 0.12], p: [-0.06, -1, 0.24], dlan: NAZAD, osa: X }, { n: [0.05, -1, -0.1], p: [0, -1, -0.06], dlan: NAZAD, osa: X }),
    spust: true, o: g.bucice(), nacin: { teret: { kg: 16 }, tempo: [0.5, 2, 0.2, 1.5], zastoj: 0.3, red: { kuk: 0.4 } }, ugao: 62,
  }),
  'Bulgarian Split Squat': () => {
    // zadnje stopalo leži na klupi, sva težina je na prednjoj nozi
    const t = (y: number, z: number, nagib: number): g.Telo => ({
      kuk: [0, y, z], trup: [nagib, 0, 0], kicma: [0, 0, 0], glava: [-0.4 * nagib, 0, 0],
      noge: { L: { s: [0.1, 0.018, 0.3], okret: 5, kol: [0.12, 0, 1] }, D: { s: [0.1, 0.485, -0.58], okret: 0, peta: 168, kol: [0.05, -0.6, 1] } },
    })
    return { f: g.faze([t(0.83, -0.02, 8), t(0.53, -0.07, 20)], g.NOSI, g.NOSI), spust: true, o: [...g.bucice(), ...g.ravnaKlupa([0, -0.6], 0.3, 0.95, 0.44)], nacin: { tempo: [0.55, 1.9, 0.16, 1.5], zastoj: 0.35, red: { trup: 0.5 } }, ugao: 66 }
  },
  'Barbell Hip Thrust': () => {
    // lopatice na ivici klupe, trup se okreće oko njih
    const t = (nagib: number, gl: number): g.Telo => ({ kuk: g.osloni(nagib, [1.3, -0.12], [0.46, -0.4]), trup: [nagib, 0, 0], kicma: [0, 0, 0], glava: [gl, 0, 0], noge: g.oba<Noga>({ s: [0.17, 0.018, 0.5], okret: 14, kol: [0.35, 1, 0.3] }) })
    const drzi: Ruka = { prema: 'karlica', s: [0.3, 0.95, 0.14], lakat: [1, 0, -0.4], dlan: NAZAD, osa: X }
    return {
      f: g.faze([t(-50, 14), t(-90, 30)], drzi, drzi), nacin: { oslonac: true, tempo: [0.4, 1.1, 0.5, 1.6], zastoj: 0.3 }, ugao: 42,
      o: [{ t: 'sipka', na: naKosti('karlica', [0, 0.95, 0.14]), d: 1.9, teg: 0.17 }, { t: 'valjak', na: naKosti('karlica', [0, 0.95, 0.14]), r: 0.045, d: 0.36, mat: 'jastuk' }, ...g.ravnaKlupa([0, -0.53], 0.32, 1.1, 0.44)],
    }
  },
  'Lying Leg Curl': () => {
    const h = 0.62
    const t = (gg: V3, sk: number): g.Telo => ({ kuk: [0, h + 0.115, 0], trup: [88, 0, 0], kicma: [0, 0, 0], glava: [-24, 0, 0], noge: g.oba<Noga>({ b: [0.03, -0.04, -1], g: gg, kol: [0.02, -1, 0], sk }) })
    const drzi: Ruka = { s: [0.24, h - 0.13, 0.66], lakat: [1, -0.36, -0.18], dlan: [-1, 0, 0], osa: [0, 0, 1] }
    return {
      f: g.faze([t([0, 0.04, -1], 14), t([0, 1, 0.22], 4)], drzi, drzi), nacin: { oslonac: true, tempo: [0.35, 1.15, 0.4, 1.9] }, ugao: 66,
      o: [
        g.kutija([0, h - 0.04, 0.2], [0.36, 0.08, 1.14], 'jastuk', undefined, 0.03), g.kutija([0, h - 0.1, 0.2], [0.1, 0.05, 1.1]), g.kutija([0, h / 2 - 0.05, -0.2], [0.08, h - 0.1, 0.08]), g.kutija([0, h / 2 - 0.05, 0.6], [0.08, h - 0.1, 0.08]),
        g.kutija([0, 0.03, 0.35], [0.08, 0.06, 1.3]), g.kutija([0, 0.03, -0.3], [0.62, 0.06, 0.08]), ...g.toranj(1.12), ...g.rucke(), g.cev([0.24, h - 0.13, 0.66], [-0.24, h - 0.13, 0.66], 0.014),
        { t: 'valjak', na: naKosti('cevanica', [0, 0.14, -0.13]), r: 0.05, d: 0.36, mat: 'jastuk' }, g.cev([0.26, h + 0.115, -0.445], [-0.26, h + 0.115, -0.445], 0.016),
        ...STRANE.flatMap(([s, x]): Predmet[] => [{ t: 'linija', od: { p: [x * 0.24, h + 0.115, -0.445] }, do: naKosti('cevanica', [0.17, 0.14, -0.13], s), r: 0.018 }, g.cev([x * 0.24, h + 0.115, -0.445], [x * 0.24, 0.05, -0.3], 0.024)]),
      ],
    }
  },

  // ------------------------------------------------ zadnjica
  'Hip Abduction Machine': () => rasiriNoge(false),
  'Hip Adduction Machine': () => rasiriNoge(true),
  'One-Legged Cable Kickback': () => {
    const kotur: V3 = [0.09, 0.13, 0.86]
    const t = (nazad: number): g.Telo => ({
      ...g.stoj({ nagib: nazad ? 34 : 27, spust: 0.03, gl: [-10, 0, 0] }), kuk: [-0.02, 0.868, -0.1],
      noge: { D: { s: [0.1, 0.018, 0.0], okret: 6, kol: [0.15, 0, 1] }, L: nazad ? { b: [0.07, -0.86, -0.5], g: [0.06, -0.8, -0.66], kol: [0.1, 0, 1], sk: -4 } : { b: [0.05, -0.93, 0.34], g: [0.03, -1, 0.06], kol: [0.1, 0, 1], sk: -6 } },
    })
    const drzi: Ruka = { s: [0.2, 1.12, 0.6], lakat: [0.7, -1, -0.3], dlan: [0, -1, 0.2], osa: X }
    return {
      f: g.faze([t(0), t(1)], drzi, drzi), jedna: true, put: 'pravo', nacin: { oslonac: true, tempo: [0.35, 1.15, 0.45, 1.8] }, ugao: 76,
      o: [
        ...g.sajla(kotur, naKosti('cevanica', [0.087, 0.12, 0.0])), { t: 'valjak', na: naKosti('cevanica', [0.087, 0.125, -0.045], 'L', [0, 1, 0]), r: 0.054, d: 0.06, mat: 'jastuk' },
        g.cev([0.34, 1.12, 0.6], [-0.34, 1.12, 0.6], 0.016), ...STRANE.map(([, x]) => g.cev([x * 0.34, 1.12, 0.6], [x * 0.06, 1.12, 0.96], 0.016)),
      ],
    }
  },
  'Pull Through': () => {
    const kotur: V3 = [0, 0.16, -1.35]
    return {
      f: g.faze([g.stoj({ sir: 0.27, prsti: 16, spust: 0.12, nagib: 70, z: -0.25, gl: [-16, 0, 0] }), g.stoj({ sir: 0.27, prsti: 16, spust: 0.03, nagib: -3, z: 0.05 })], { n: [-0.14, -0.84, -0.54], p: [-0.26, -0.8, -0.56], dlan: [-1, 0, 0] }, { n: [0.02, -1, 0.14], p: [-0.28, -1, 0.34], dlan: [-1, 0, 0] }),
      o: g.konopac(kotur), nacin: { tempo: [0.4, 1.3, 0.45, 1.9], red: { kuk: 0.3 } }, ugao: 74,
    }
  },

  // ------------------------------------------------ listovi
  'Standing Dumbbell Calf Raise': () => ({
    f: g.faze([naStepeniku(PETA.dole, 0.1), naStepeniku(PETA.gore, 0.1)], g.NOSI, g.NOSI), o: [g.kutija([0, 0.05, 0.17], [0.5, 0.1, 0.26]), ...g.bucice()], nacin: { tempo: [0.45, 0.95, 0.55, 1.5], zastoj: 0.1 }, ugao: 124,
  }),
  'Standing Calf Raise Machine': () => {
    const H = 0.12
    const drzi: Ruka = { prema: 'grudi', s: [0.2, 1.44, 0.2], lakat: [0.8, -1, 0.1], dlan: [0, 0, 1], osa: X }
    return {
      f: g.faze([naStepeniku(PETA.dole, H), naStepeniku(PETA.gore, H)], drzi, drzi), nacin: { oslonac: true, tempo: [0.45, 0.95, 0.55, 1.5], zastoj: 0.1 }, ugao: 124,
      o: [
        g.kutija([0, H / 2, 0.17], [0.56, H, 0.26]), g.kutija([0, 0.03, 0.5], [0.08, 0.06, 0.6]), ...g.toranj(0.86, 1.72), ...g.rucke(),
        ...STRANE.flatMap(([s, x]): Predmet[] => [
          { t: 'kutija', na: { kost: 'grudi', strana: s, p: [0.14, 1.515, -0.01], o: [0, 0, 1], g: [0.12, 1, 0] }, m: [0.26, 0.07, 0.11], mat: 'jastuk', obla: 0.03 },
          { t: 'linija', od: naKosti('grudi', [0.14, 1.55, -0.1], s), do: naKosti('grudi', [0.14, 1.55, 0.24], s), r: 0.02 }, { t: 'linija', od: naKosti('grudi', [0.14, 1.55, 0.24], s), do: { p: [x * 0.14, 1.52, 0.8] }, r: 0.02 }, { t: 'linija', od: naKosti('grudi', [0.14, 1.55, 0.2], s), do: { ruka: s }, r: 0.014 },
        ]),
      ],
    }
  },
  'Standing Calf Raises': () => NOGE['Standing Calf Raise Machine'](),
  'Seated Calf Raise': () => NOGE['Technogym Pure Strength Seated Calf'](),
  'Technogym Pure Strength Seated Calf': () => {
    const t = (peta: number) => g.sed({ h: 0.5, nagib: 4, noge: { s: [0.11, 0.13, 0.43], okret: 3, peta, kol: [0.1, 1, 0.4] } })
    const drzi: Ruka = { prema: 'butina', s: [0.1, 0.56, 0.15], lakat: [0.36, -0.12, -1], dlan: [0, -0.3, -1], osa: X }
    const [y, z] = [0.42, 0.86]
    return {
      f: g.faze([t(-16), t(30)], drzi, drzi), put: 'pravo', nacin: { oslonac: true, tempo: [0.45, 0.95, 0.55, 1.5], zastoj: 0.1 }, ugao: 58,
      o: [
        ...g.sediste(t(0), { d: 0.34, napred: 0.0 }), g.kutija([0, 0.055, 0.46], [0.5, 0.11, 0.18]), g.kutija([0, 0.03, 0.4], [0.08, 0.06, 1.1]), g.kutija([0, 0.03, z], [0.62, 0.06, 0.08]), g.kutija([0, y / 2, z], [0.08, y, 0.08]), g.cev([0.2, y, z], [-0.2, y, z], 0.03), ...g.rucke(),
        ...STRANE.flatMap(([s, x]): Predmet[] => [
          { t: 'valjak', na: naKosti('butina', [0.09, 0.535, 0.115], s), r: 0.055, d: 0.19, mat: 'jastuk' },
          { t: 'linija', od: { p: [x * 0.2, y, z] }, do: naKosti('butina', [0.2, 0.535, 0.115], s), r: 0.022 },
          { t: 'linija', od: naKosti('butina', [0.0, 0.535, 0.115], s), do: naKosti('butina', [0.34, 0.535, 0.115], s), r: 0.018 }, { t: 'ploca', na: naKosti('butina', [0.3, 0.535, 0.115], s), r: 0.16 },
        ]),
      ],
    }
  },
}
