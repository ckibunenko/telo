const PROZOR = 40
/** ispod ~42 slike u sekundi pokret se vidno trza; 33 ms je tačno pola od 60 */
const SPORO = 24

/**
 * Oštrina slike prema snazi uređaja. Kad uređaj ne stiže, broj tačaka se prepolovi.
 * Ako to ne pomogne, koči nešto drugo (štednja baterije, na primer), pa se oštrina vraća i više ne dira.
 */
export class Ostrina {
  dpr: number
  private vremena: number[] = []
  private pre: { dpr: number; ms: number } | null = null
  private gotovo = false

  constructor(readonly puna: number, private najmanje = 1) {
    this.dpr = puna
  }

  get smanjena() {
    return this.dpr < this.puna
  }

  /** trajanje jedne slike u neprekidnom crtanju; true = oštrina je promenjena */
  slika(ms: number): boolean {
    if (this.gotovo || ms > 250) return false
    this.vremena.push(ms)
    if (this.vremena.length < PROZOR) return false
    const m = this.vremena.sort((a, b) => a - b)[PROZOR / 2]
    this.vremena = []
    if (this.pre && m > this.pre.ms * 0.9) {
      this.dpr = this.pre.dpr
      this.gotovo = true
      return true
    }
    this.pre = null
    if (m <= SPORO || this.dpr <= this.najmanje) return false
    this.pre = { dpr: this.dpr, ms: m }
    this.dpr = Math.max(this.najmanje, this.dpr * 0.7)
    return true
  }
}
