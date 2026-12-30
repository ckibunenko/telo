# Telo

**[ckibunenko.github.io/telo](https://ckibunenko.github.io/telo/)**

3D atlas mišića i skeleta sa 648 vežbi. Izabereš vežbu i vidiš koji mišići rade, ili klikneš mišić i vidiš sve vežbe koje ga rade.

## Pokretanje

```bash
npm install
npm run dev        # http://localhost:5187
npm run build      # gotova stranica u dist/, može na bilo koji statički server
npm run preview    # pregled gotove stranice
npm test
npm run objavi     # proveri, izgradi i pošalji na granu gh-pages
```

## Izmena vežbi

- `data/vezbe-izvor.txt`: spisak vežbi po grupi i opremi.
- `data/obrasci.mjs`: 146 obrazaca pokreta sa jačinom rada po mišiću (0 do 1). Od 0,75 je glavni, od 0,35 pomoćni, ispod toga stabilizator.
- `data/mapiranje.mjs`: koja vežba pripada kom obrascu. `IZUZECI` je mesto za ručnu ispravku jedne vežbe.
- `npm run podaci` upisuje izmene u aplikaciju. Staje sa greškom ako neka vežba ostane bez obrasca ili obrazac pominje nepostojeći mišić.
- `data/neslaganja.md`: pravi je `npm run podaci`, vežbe čija grupa u spisku ne odgovara mišiću koji najviše radi. Ostaje samo lokalno.

Jačine su stručna procena iz funkcionalne anatomije, nisu EMG merenja.

## Prikaz u drugoj aplikaciji

`src/figura/` ne zavisi od React-a:

```ts
const f = new Figura(canvas)
await f.ucitaj('/model/telo.glb', '/model/telo.json')
f.postaviAktivnost({ pec_sternalni: 1, triceps_duga: 0.6 })
```

## Izmena 3D modela

`scripts/model.sh` pravi oba modela iz `izvor/`. Prvi put preuzima izvorni atlas i sken glave (106 MB). Potrebni su Blender i Python, vidi početak skripte. Građa tela je u `pipeline/hercules.py`, punoća mišića u `pipeline/masa.py`, stav u `pipeline/poza.py`, trbušni zid u `pipeline/trbuh.py`, naleganje ruku na telo u `pipeline/dodir.py`, a nazivi, slojevi i pravci vlakana u `data/misici.txt`.

## Poreklo i licence

- Mišići i kosti: [Z-Anatomy](https://www.z-anatomy.com), CC BY-SA 4.0, na osnovu BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Oblik je izmenjen u atletsku građu, telo je postavljeno u stav, a površine su ponovo izrađene.
- Glava: sken odlivka Herkula Farnese (KAS701), Statens Museum for Kunst, javno vlasništvo.
- Font: Archivo, SIL Open Font License 1.1.

Kod i izmenjeni 3D model su pod [CC BY-SA 4.0](LICENSE): slobodno ih koristi i menjaj, uz navođenje gore pomenutih izvora i istu licencu. Tekstovi svih licenci su u `izvor/licence/`.
