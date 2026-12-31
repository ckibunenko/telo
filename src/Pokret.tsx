import { useEffect, useRef } from 'react'
import { KRAJEVI } from './Detalj'
import type { Figura } from './figura/Figura'

interface Svojstva {
  figura: Figura
  ide: boolean
  spust?: boolean
  naIde: (ide: boolean) => void
  naMesto: (t: number) => void
}

export function Pokret({ figura, ide, spust, naIde, naMesto }: Svojstva) {
  const klizac = useRef<HTMLInputElement>(null)
  // šezdeset puta u sekundi: pravo u polje, mimo React-a
  useEffect(() => {
    figura.naFazu = (t) => {
      if (klizac.current) klizac.current.value = String(t)
    }
    return () => {
      figura.naFazu = undefined
    }
  }, [figura])
  const [a, b] = KRAJEVI(spust)
  return (
    <div className="pokret" role="group" aria-label="Pokret">
      <button type="button" className="pusti" aria-pressed={ide} onClick={() => naIde(!ide)}><i aria-hidden="true" />{ide ? 'Zaustavi' : 'Pusti'}</button>
      <button type="button" onClick={() => naMesto(0)}>{a}</button>
      <input ref={klizac} type="range" min="0" max="1" step="0.005" defaultValue="0" aria-label="Mesto u pokretu" onChange={(e) => naMesto(+e.target.value)} />
      <button type="button" onClick={() => naMesto(1)}>{b}</button>
    </div>
  )
}
