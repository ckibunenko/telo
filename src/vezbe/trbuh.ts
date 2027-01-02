/** Trbušnjaci. */
import type { Noga, Ruka, V3 } from '../figura/Kostur'
import * as g from './gradja'
import { prostirka } from './gradja'
import { naVratilu, visi, vratilo } from './vucenja'

/** ruke uz telo, dlanovi na podu */
const NA_PODU: Ruka = { s: [0.3, 0.05, -0.03], lakat: [1, 0.2, 0], dlan: [0, -1, 0], prst: [0, 0, 1], prsti: -0.3 }
const saSkrstenim = (a: g.Telo, b: g.Telo) => g.faze([a, b], g.SKRSTENE.L, g.SKRSTENE.L).map((p) => ({ ...p, ruke: g.SKRSTENE })) as g.Izvedba['f']
const uzPod: Noga = { s: [0.13, 0.04, 0.44], okret: 8, kol: [0.15, 1, 0.3] }

export const TRBUH: Record<string, () => g.Izvedba> = {
  Crunches: () => {
    // karlica i donja leđa ostaju na podu, rolaju se samo grudi
    const t = (kic: number, gl: number): g.Telo => ({ kuk: [0, 0.135, 0], trup: [-90, 0, 0], kicma: [kic, 0, 0], glava: [gl, 0, 0], noge: g.oba(uzPod) })
    return { f: saSkrstenim(t(2, 6), t(40, 16)), o: [prostirka(-0.2)], nacin: { oslonac: true, tempo: [0.35, 1.05, 0.45, 1.5], zastoj: 0.2 }, ugao: 62 }
  },
  'Hanging Leg Raise': () => {
    const r = naVratilu(0.3, [1, 0, -0.2], [6, 0])
    return {
      f: g.faze([visi(1.13, 0.01, 0, { b: [0.01, -1, 0.05], g: [-0.02, -1, -0.06] }), visi(1.17, -0.05, -26, { kic: [34, 0, 0], gl: [6, 0, 0], b: [0.03, 0.12, 1], g: [-0.02, 0.0, 1] })], r, r),
      o: vratilo(), put: 'pravo', nacin: { oslonac: true, tempo: [0.45, 1.35, 0.3, 2], zastoj: 0.25, red: { trup: -0.8, kicma: -0.8 } }, ugao: 52,
    }
  },
  'Cable Crunch': () => {
    // na kolenima; kukovi miruju, savija se samo kičma
    const t = (nagib: number, kic: number, gl: number): g.Telo => ({ kuk: [0, 0.46, -0.16], trup: [nagib, 0, 0], kicma: [kic, 0, 0], glava: [gl, 0, 0], noge: g.oba<Noga>({ b: [0.1, -0.94, 0.33], g: [-0.02, -0.02, -1], kol: [0.1, 0, 1], sk: 62 }) })
    const r: Ruka = { prema: 'glava', s: [0.1, 1.6, 0.155], lakat: [1, -1, 0.5], dlan: [-1, 0, 0] as V3, osa: [0.45, 1.1, 0.5] as V3 }
    return { f: g.faze([t(14, 2, 4), t(34, 58, 14)], r, r), o: [prostirka(-0.15, 1.1), ...g.konopac([0, 2.06, 0.66])], nacin: { tempo: [0.4, 1.3, 0.45, 1.9], red: { kicma: 0.5 }, oslonac: true }, ugao: 70 }
  },
  'Sit-Up': () => {
    // prvo se savije kičma, pa se trup diže oko kukova; stopala miruju
    const t = (trup: number, kic: number, gl: number, y: number): g.Telo => ({ kuk: [0, y, 0], trup: [trup, 0, 0], kicma: [kic, 0, 0], glava: [gl, 0, 0], noge: g.oba(uzPod) })
    return { f: saSkrstenim(t(-90, 2, 6, 0.135), t(-26, 26, 4, 0.118)), o: [prostirka(-0.2)], nacin: { tempo: [0.35, 1.45, 0.3, 1.9], red: { kicma: 1, trup: -0.3 } }, ugao: 66 }
  },
  'Reverse Crunch': () => {
    // leđa ostaju na podu, karlica se odvaja i kolena idu ka grudima
    const t = (trup: number, kic: number, kuk: V3, b: V3, gg: V3): g.Telo => ({ kuk, trup: [trup, 0, 0], kicma: [kic, 0, 0], glava: [6, 0, 0], noge: g.oba<Noga>({ b, g: gg, kol: [0.1, 1, 0.3], sk: 22 }) })
    return { f: g.faze([t(-90, 0, [0, 0.135, 0], [0.04, 1, 0.12], [0, -0.04, 1]), t(-132, 42, [0, 0.215, -0.06], [0.06, 0.5, -0.86], [0, 0.5, 0.86])], NA_PODU, NA_PODU), put: 'pravo', o: [prostirka(-0.25)], nacin: { oslonac: true, tempo: [0.35, 1.15, 0.35, 1.8], zastoj: 0.2, red: { kicma: 0 } }, ugao: 70 }
  },
  'Russian Twist': () => {
    // sedi zavaljeno, stopala u vazduhu; okreću se grudi, a ruke idu sa njima
    const t = (okret: number): g.Telo => ({ kuk: [0, 0.125, 0], trup: [-44, 0, 0.12 * okret], kicma: [14, 0, okret], glava: [4, 0, -0.3 * okret], noge: g.oba<Noga>({ b: [0.06, 0.66, 0.78], g: [0, -0.3, 1], kol: [0.1, 1, 0.2], sk: 14 }) })
    const r: Ruka = { prema: 'grudi', s: [0.022, 1.13, 0.33], lakat: [1, -0.5, -0.2], dlan: [-1, 0, 0], prst: [-0.05, -0.3, 1], prsti: 0.2 }
    return { f: g.faze([t(-44), t(44)], r, r), o: [prostirka(0, 1.1)], nacin: { tempo: [0.12, 1, 0.12, 1], zastoj: 0 }, ugao: 34 }
  },
  Plank: () => {
    // lakat je ispod ramena i miruje; telo se od poda digne u jednu pravu i tako se drži
    const stopala = g.oba<Noga>({ s: [0.08, 0.018, -0.9], okret: 0, peta: 66, kol: [0, -1, 0.3] })
    const t = (kuk: V3, trup: number, gl: number): g.Telo => ({ kuk, trup: [trup, 0, 0], kicma: [0, 0, 0], glava: [gl, 0, 0], noge: stopala })
    const r: Ruka = { s: [0.13, 0.03, 0.72], lakat: [0.3, -1, 0], dlan: [0, -1, 0], prst: [-0.25, 0, 1], prsti: -0.3 }
    return { f: g.faze([t([0, 0.15, -0.058], 70, -10), t([0, 0.264, -0.087], 82.5, -6)], r, r), o: [prostirka(-0.1, 1.9)], put: 'pravo', nacin: { oslonac: true, tempo: [0.5, 1.1, 4, 1.3] }, ugao: 40 }
  },
  'Butt Lift (Bridge)': () => {
    // ramena i stopala ostaju na podu, trup se diže oko ramena
    const t = (trup: number, gl: number): g.Telo => ({ kuk: g.osloni(trup, [1.42, -0.1], [0.035, -0.52]), trup: [trup, 0, 0], kicma: [0, 0, 0], glava: [gl, 0, 0], noge: g.oba<Noga>({ s: [0.13, 0.04, 0.42], okret: 8, kol: [0.15, 1, 0.3] }) })
    return { f: g.faze([t(-90, 6), t(-119, 33)], NA_PODU, NA_PODU), put: 'pravo', o: [prostirka(-0.25)], nacin: { oslonac: true, tempo: [0.35, 1, 0.6, 1.5], zastoj: 0.15 }, ugao: 70 }
  },
}
