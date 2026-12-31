import { useEffect, type RefObject } from 'react'

/** izabrani red je uvek u vidokrugu liste */
export function useUVidu(lista: RefObject<HTMLDivElement | null>, kljuc: string | undefined, aktivan: boolean) {
  useEffect(() => {
    const l = lista.current
    const e = aktivan && kljuc && l?.querySelector<HTMLElement>(`[data-kljuc="${kljuc}"]`)
    if (!l || !e) return
    const a = e.getBoundingClientRect()
    const b = l.getBoundingClientRect()
    if (a.top < b.top + 34) l.scrollTop += a.top - b.top - 60
    else if (a.bottom > b.bottom) l.scrollTop += a.bottom - b.bottom + 40
  }, [lista, kljuc, aktivan])
}

/** strelice gore i dole listaju spisak, kosa crta vodi u pretragu */
export function useTastere<T>(nadjeni: T[], izabran: T | null, izaberi: (x: T) => void, polje: RefObject<HTMLInputElement | null>, aktivan: boolean) {
  useEffect(() => {
    if (!aktivan) return
    const tipka = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        polje.current?.focus()
      }
      if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.target instanceof HTMLSelectElement || !nadjeni.length || e.metaKey || e.altKey) return
      e.preventDefault()
      const i = izabran ? nadjeni.indexOf(izabran) : -1
      const n = i < 0 ? 0 : Math.min(nadjeni.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))
      if (nadjeni[n] !== izabran) izaberi(nadjeni[n])
    }
    addEventListener('keydown', tipka)
    return () => removeEventListener('keydown', tipka)
  }, [nadjeni, izabran, izaberi, polje, aktivan])
}
