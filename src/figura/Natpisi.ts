/** Natpisi kao na anatomskoj tabli: crvena tačka na mišiću, tanka linija, naziv sa strane. */
import type { Figura, Sidro } from './Figura'

export interface Natpis {
  kljuc: string
  ids: string[]
  naslov: string
  dodatak?: string
  /** 0-1; jači imaju prednost kad nema mesta */
  jacina: number
}

type Strana = 'leva' | 'desna'

interface Red {
  n: Natpis
  dugme: HTMLButtonElement
  linija: SVGPathElement
  tacka: SVGCircleElement
  strana: Strana | null
  sidro: Sidro | null
  y: number
  ciljY: number
  /** visina tačke pri poslednjem crtanju */
  pY: number
  visina: number
}

const NS = 'http://www.w3.org/2000/svg'

export class Natpisi {
  private svg = document.createElementNS(NS, 'svg')
  private redovi = new Map<string, Red>()
  private raf = 0
  sirina = 150
  /** najširi natpis u svakoj koloni */
  private siroke = { leva: 150, desna: 150 }
  najvise = 16

  constructor(
    private f: Figura,
    private el: HTMLElement,
    private naKlik: (n: Natpis) => void,
  ) {
    this.svg.setAttribute('aria-hidden', 'true')
    el.append(this.svg)
  }

  postavi(lista: Natpis[]) {
    const novi = new Set(lista.map((n) => n.kljuc))
    for (const [k, r] of this.redovi)
      if (!novi.has(k)) {
        r.dugme.remove()
        r.linija.remove()
        r.tacka.remove()
        this.redovi.delete(k)
      }
    for (const n of lista) {
      const postojeci = this.redovi.get(n.kljuc)
      if (postojeci) {
        postojeci.n = n
        this.tekst(postojeci)
        continue
      }
      const dugme = document.createElement('button')
      dugme.type = 'button'
      dugme.className = 'natpis'
      const linija = document.createElementNS(NS, 'path')
      const tacka = document.createElementNS(NS, 'circle')
      tacka.setAttribute('r', '3.4')
      const r: Red = { n, dugme, linija, tacka, strana: null, sidro: null, y: 0, ciljY: 0, pY: 0, visina: 16 }
      dugme.addEventListener('click', () => this.naKlik(r.n))
      this.tekst(r)
      this.el.append(dugme)
      this.svg.append(linija, tacka)
      this.redovi.set(n.kljuc, r)
      this.vidljiv(r, false)
    }
    this.osvezi(true)
  }

  private tekst(r: Red) {
    // najduža reč u atlasu, na uskom ekranu mora da se prelomi
    r.dugme.replaceChildren(r.n.naslov.replace(/(kleido)(mast)/i, '$1\u00AD$2'))
    if (r.n.dodatak) {
      const s = document.createElement('span')
      s.textContent = r.n.dodatak
      r.dugme.append(s)
    }
    r.dugme.dataset.jacina = r.n.jacina >= 0.75 ? 'glavni' : 'ostali'
    r.visina = 0
  }

  private vidljiv(r: Red, da: boolean) {
    for (const e of [r.dugme, r.linija, r.tacka]) e.classList.toggle('skriven', !da)
    r.dugme.tabIndex = da ? 0 : -1
  }

  /** sveze = proverena vidljivost, pa se natpisi ponovo raspoređuju; inače samo prate kameru */
  osvezi(sveze: boolean) {
    if (sveze) this.rasporedi()
    this.crtaj()
  }

  private rasporedi() {
    const s = this.f.slobodno
    const kandidati: { r: Red; leva: Sidro | null; desna: Sidro | null; y: number }[] = []
    for (const r of this.redovi.values()) {
      const { leva, desna } = this.f.sidra(r.n.ids)
      if (!leva && !desna) {
        r.strana = null
        r.sidro = null
        this.vidljiv(r, false)
        continue
      }
      if (!r.visina) r.visina = r.dugme.offsetHeight || 16
      kandidati.push({ r, leva, desna, y: this.f.projektuj((leva ?? desna)!).y })
    }
    kandidati.sort((a, b) => b.r.n.jacina - a.r.n.jacina)
    const mesta = s.b - s.t
    const kolone: Record<Strana, Red[]> = { leva: [], desna: [] }
    const zauzeto: Record<Strana, number> = { leva: 0, desna: 0 }
    let broj = 0
    for (const { r, leva, desna } of kandidati) {
      let strana: Strana = leva && desna ? (zauzeto.leva <= zauzeto.desna ? 'leva' : 'desna') : leva ? 'leva' : 'desna'
      // zadrži stranu ako raspored time ne postaje neravan
      if (leva && desna && r.strana && zauzeto[r.strana] - zauzeto[r.strana === 'leva' ? 'desna' : 'leva'] < 40) strana = r.strana
      if (broj >= this.najvise || zauzeto[strana] + r.visina + 8 > mesta) {
        this.vidljiv(r, false)
        r.strana = null
        r.sidro = null
        continue
      }
      broj++
      const novi = r.strana === null
      r.strana = strana
      r.sidro = strana === 'leva' ? leva : desna
      zauzeto[strana] += r.visina + 8
      kolone[strana].push(r)
      r.dugme.dataset.strana = strana
      r.ciljY = r.pY = this.f.projektuj(r.sidro!).y
      if (novi || r.y < s.t || r.y > s.b) r.y = r.ciljY
      this.vidljiv(r, true)
    }
    for (const s of ['leva', 'desna'] as const) this.siroke[s] = Math.min(this.sirina, Math.max(0, ...kolone[s].map((r) => r.dugme.offsetWidth)))
    for (const k of [kolone.leva, kolone.desna]) {
      k.sort((a, b) => a.ciljY - b.ciljY)
      // razmakni preklopljene, pa vrati u okvir
      for (let i = 0; i < k.length; i++) {
        const gore = i ? k[i - 1].ciljY + k[i - 1].visina / 2 + 8 : s.t
        k[i].ciljY = Math.max(k[i].ciljY - 10, gore + k[i].visina / 2)
      }
      for (let i = k.length - 1; i >= 0; i--) {
        const dole = i < k.length - 1 ? k[i + 1].ciljY - k[i + 1].visina / 2 - 8 : s.b
        k[i].ciljY = Math.min(k[i].ciljY, dole - k[i].visina / 2)
      }
    }
    this.pokreni()
  }

  private pokreni() {
    if (this.raf) return
    const korak = () => {
      this.raf = 0
      let jos = false
      for (const r of this.redovi.values()) {
        const d = r.ciljY - r.y
        if (Math.abs(d) > 0.4) {
          r.y += d * 0.22
          jos = true
        } else r.y = r.ciljY
      }
      this.crtaj()
      if (jos) this.raf = requestAnimationFrame(korak)
    }
    this.raf = requestAnimationFrame(korak)
  }

  private crtaj() {
    const s = this.f.slobodno
    const [l, d] = this.f.ivice()
    const xL = Math.max(l - 14, s.l + this.siroke.leva + 6)
    const xD = Math.min(d + 14, s.r - this.siroke.desna - 6)
    for (const r of this.redovi.values()) {
      if (!r.sidro || !r.strana) continue
      const p = this.f.projektuj(r.sidro)
      if (this.f.kameraIde) {
        // dok se pogled pomera, naziv ide sa svojom tačkom; kad stane, sve se ponovo rasporedi
        r.y += p.y - r.pY
        r.ciljY += p.y - r.pY
      }
      r.pY = p.y
      this.vidljiv(r, p.f > 0.02 && p.x > s.l && p.x < s.r && Math.min(p.y, r.y) > s.t - 4 && Math.max(p.y, r.y) < s.b + 4)
      const levo = r.strana === 'leva'
      const x = levo ? xL : xD
      r.dugme.style.transform = `translate(${x.toFixed(1)}px, ${r.y.toFixed(1)}px) translate(${levo ? '-100%' : '0'}, -50%)`
      const x1 = x + (levo ? 5 : -5)
      const x2 = x + (levo ? 16 : -16)
      r.linija.setAttribute('d', `M${x1.toFixed(1)} ${r.y.toFixed(1)}H${x2.toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      r.tacka.setAttribute('cx', p.x.toFixed(1))
      r.tacka.setAttribute('cy', p.y.toFixed(1))
    }
  }

  unisti() {
    cancelAnimationFrame(this.raf)
    this.svg.remove()
    for (const r of this.redovi.values()) r.dugme.remove()
    this.redovi.clear()
  }
}
