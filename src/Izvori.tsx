import { useEffect, useRef } from 'react'
import { IZVODIVE } from './vezbe'

export function Izvori({ zatvori }: { zatvori: () => void }) {
  const d = useRef<HTMLDialogElement>(null)
  const dugme = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    d.current?.showModal()
    dugme.current?.focus({ preventScroll: true })
  }, [])
  return (
    <dialog ref={d} onClose={zatvori} onClick={(e) => e.target === d.current && d.current?.close()}>
      <div>
        <h2>O podacima i modelu</h2>
        <p>Koliko koji mišić radi je stručna procena po obrascu pokreta, iz funkcionalne anatomije. Nije EMG merenje, i zavisi od izvođenja, hvata i težine.</p>
        <p>Opisi mišića su skraćeni i odnose se na uobičajenu građu. Pripoji i živci se od čoveka do čoveka pomalo razlikuju.</p>
        <p>Pokret i kratko uputstvo ima {IZVODIVE.length} vežbi. Pokazuju uobičajenu tehniku, a sprave su pojednostavljene.</p>
        <p>
          Mišići i kosti: <a href="https://www.z-anatomy.com" target="_blank" rel="noreferrer">Z-Anatomy</a>, licenca <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.sr" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>, na osnovu BodyParts3D, © The Database Center for Life Science, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Oblik je izmenjen u atletsku građu, telo je postavljeno u stav, a površine su ponovo izrađene; izmenjeni model je pod istom licencom, CC BY-SA 4.0.
        </p>
        <p>Glava: <a href="https://commons.wikimedia.org/wiki/File:Ubekendt,_Herakles_fra_statue_af_Herakles_Farnese_typen,_,_KAS701,_Statens_Museum_for_Kunst,_3D_model.stl" target="_blank" rel="noreferrer">sken odlivka Herkula Farnese</a> (KAS701), Statens Museum for Kunst, javno vlasništvo.</p>
        <p>
          Kod i izmenjeni model: <a href="https://github.com/ckibunenko/telo" target="_blank" rel="noreferrer">github.com/ckibunenko/telo</a>, CC BY-SA 4.0.
        </p>
        <button ref={dugme} type="button" onClick={() => d.current?.close()}>Zatvori</button>
      </div>
    </dialog>
  )
}
