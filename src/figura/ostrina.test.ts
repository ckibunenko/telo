import { describe, expect, it } from 'vitest'
import { Ostrina } from './Ostrina'

/** uređaj koji crta brzinom zavisnom od broja tačaka, a ekran prima sliku na svakih 16,7 ms */
const pusti = (o: Ostrina, cena: (dpr: number) => number, slika = 400) => {
  for (let i = 0; i < slika; i++) o.slika(Math.ceil(cena(o.dpr) / 16.7) * 16.7)
  return o.dpr
}

describe('oštrina prema uređaju', () => {
  it('brz uređaj zadržava punu oštrinu', () => {
    expect(pusti(new Ostrina(2.5, 1.25), () => 9)).toBe(2.5)
  })
  it('uređaj koji stiže samo svaku drugu sliku dobija manje tačaka i ostaje na tome', () => {
    const o = new Ostrina(2.5, 1.25)
    expect(pusti(o, (d) => 28 * (d / 2.5) ** 2)).toBeCloseTo(1.75)
    expect(o.smanjena).toBe(true)
  })
  it('vrlo spor uređaj ne ide ispod najmanje oštrine', () => {
    expect(pusti(new Ostrina(2.5, 1.25), (d) => 120 * (d / 2.5) ** 2)).toBe(1.25)
  })
  it('štednja baterije (30 slika u sekundi) ne kvari sliku', () => {
    expect(pusti(new Ostrina(2.5, 1.25), () => 33)).toBe(2.5)
  })
  it('pojedinačan zastoj ne menja ništa', () => {
    const o = new Ostrina(2, 1)
    for (let i = 0; i < 200; i++) o.slika(i % 9 ? 16.7 : 120)
    expect(o.dpr).toBe(2)
  })
})
