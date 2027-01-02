# Telo

**[ckibunenko.github.io/telo](https://ckibunenko.github.io/telo/)**

3D atlas mišića i skeleta sa 648 vežbi, u dva taba:

- **Mišići**: šta svaki mišić radi, odakle polazi, gde se pripaja i koji ga živac pokreće, plus provera znanja u kojoj mišić pronalaziš na telu.
- **Vežbe**: koji mišići rade u vežbi i koje vežbe rade izabrani mišić. Za 124 vežbe telo i samo pokazuje pokret, sa spravom.

## Pokretanje

```bash
npm install
npm run dev        # http://localhost:5187
npm run build      # gotova stranica u dist/, može na bilo koji statički server
npm run preview    # pregled gotove stranice
npm test
npm run objavi     # proveri, izgradi i pošalji na granu gh-pages
```

## Izmena opisa mišića

`src/podaci/anatomija.ts` ima po jedan red za svaki mišić: šta radi, polazište, pripoj i živac. `npm test` prijavljuje mišić bez opisa.

## Izmena vežbi

- `data/vezbe-izvor.txt`: spisak vežbi po grupi i opremi.
- `data/obrasci.mjs`: 146 obrazaca pokreta sa jačinom rada po mišiću (0 do 1). Od 0,75 je glavni, od 0,35 pomoćni, ispod toga stabilizator.
- `data/mapiranje.mjs`: koja vežba pripada kom obrascu. `IZUZECI` je mesto za ručnu ispravku jedne vežbe.
- `npm run podaci` upisuje izmene u aplikaciju. Staje sa greškom ako neka vežba ostane bez obrasca ili obrazac pominje nepostojeći mišić.
- `data/neslaganja.md`: pravi je `npm run podaci`, vežbe čija grupa u spisku ne odgovara mišiću koji najviše radi. Ostaje samo lokalno.

Jačine su stručna procena iz funkcionalne anatomije, nisu EMG merenja.

## Pokret

- `src/vezbe/izvedbe.ts`: početni i krajnji položaj i sprava za svaku vežbu koju telo izvodi. Ključ je naziv vežbe iz spiska.
- `src/vezbe/gradja.ts`: stavovi, pokreti ruku i sprave od kojih se vežbe sklapaju.
- `src/vezbe/opisi.ts`: kratka uputstva.
- `src/figura/Kostur.ts`: iz zadatih položaja šaka, stopala i trupa računa položaj svake kosti.
- `src/figura/Tok.ts`: kako pokret teče: ritam, koji zglob kreće prvi, ravnoteža prema tegu i disanje. Po vežbi se podešava poljem `nacin` u `izvedbe.ts`.

Nova vežba se dodaje u `izvedbe.ts` i `opisi.ts`. `npm test` prijavljuje ako šake ne dohvataju spravu, ako se zglob previše uvrće ili ako pokret trzne.

## Prikaz u drugoj aplikaciji

`src/figura/` ne zavisi od React-a:

```ts
const f = new Figura(canvas)
await f.ucitaj('/model/telo.glb', '/model/telo.json')
f.postaviAktivnost({ pec_sternalni: 1, triceps_duga: 0.6 })
f.izvodi(izvedba('Dumbbell Bench Press'))   // iz src/vezbe
f.pusti(true)
```

## Izmena 3D modela

`scripts/model.sh` pravi oba modela iz `izvor/`. Prvi put preuzima izvorni atlas i sken glave (106 MB). Potrebni su Blender i Python, vidi početak skripte. Građa tela je u `pipeline/hercules.py`, punoća mišića u `pipeline/masa.py`, stav u `pipeline/poza.py`, trbušni zid u `pipeline/trbuh.py`, veza duž kičme u `pipeline/hrbat.py`, naleganje ruku na telo u `pipeline/dodir.py`, vajana šaka koja drži teg u `pipeline/saka.py`, a nazivi, slojevi i pravci vlakana u `data/misici.txt`.

## Poreklo i licence

- Mišići i kosti: [Z-Anatomy](https://www.z-anatomy.com), CC BY-SA 4.0, na osnovu BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Oblik je izmenjen u atletsku građu, telo je postavljeno u stav, a površine su ponovo izrađene.
- Glava: sken odlivka Herkula Farnese (KAS701), Statens Museum for Kunst, javno vlasništvo.
- Font: Archivo, SIL Open Font License 1.1.

Kod i izmenjeni 3D model su pod [CC BY-SA 4.0](LICENSE): slobodno ih koristi i menjaj, uz navođenje gore pomenutih izvora i istu licencu. Tekstovi svih licenci su u `izvor/licence/`.
