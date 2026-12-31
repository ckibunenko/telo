/** Šta mišić radi, odakle polazi, gde se pripaja i koji ga živac pokreće. Uobičajena građa, skraćeno. */
export interface Anatomija {
  radi: string
  polazi: string
  pripoj: string
  zivac?: string
}

const ZIVCI: Record<string, string> = {
  ax: 'Pazušni živac (n. axillaris)',
  mc: 'Mišićno-kožni živac (n. musculocutaneus)',
  rad: 'Žbični živac (n. radialis)',
  med: 'Središnji živac (n. medianus)',
  uln: 'Lakatni živac (n. ulnaris)',
  medUln: 'Središnji i lakatni živac (n. medianus, n. ulnaris)',
  pecL: 'Spoljašnji grudni živac (n. pectoralis lateralis)',
  pecM: 'Unutrašnji grudni živac (n. pectoralis medialis)',
  pecLM: 'Spoljašnji i unutrašnji grudni živac (nn. pectorales)',
  ds: 'Zadnji živac lopatice (n. dorsalis scapulae)',
  nadl: 'Nadlopatični živac (n. suprascapularis)',
  podl: 'Podlopatični živci (nn. subscapulares)',
  pom: 'Pomoćni živac (n. accessorius)',
  mr: 'Međurebarni živci (nn. intercostales)',
  trb: 'Donji međurebarni i podrebarni živac (nn. intercostales, n. subcostalis)',
  zg: 'Zadnje grane kičmenih živaca (rr. posteriores)',
  vr: 'Prednje grane vratnih živaca (nn. cervicales)',
  petlja: 'Vratna petlja (ansa cervicalis)',
  c1: 'Prvi vratni živac, uz podjezični živac',
  gs: 'Gornji sedalni živac (n. gluteus superior)',
  gi: 'Donji sedalni živac (n. gluteus inferior)',
  but: 'Butni živac (n. femoralis)',
  zap: 'Zaptivni živac (n. obturatorius)',
  gol: 'Golenjačni živac (n. tibialis)',
  liD: 'Duboki lišnjačni živac (n. fibularis profundus)',
  liP: 'Površinski lišnjačni živac (n. fibularis superficialis)',
  tabU: 'Unutrašnji tabanski živac (n. plantaris medialis)',
  tabS: 'Spoljašnji tabanski živac (n. plantaris lateralis)',
  lic: 'Lični živac (n. facialis)',
  tro: 'Trograni živac, donjovilična grana (n. mandibularis)',
  lut: 'Živac lutalac (n. vagus)',
}

// id | radi | polazi | pripaja se | živac (oznaka iz ZIVCI ili tekst)
const TEKST = `
pec_klavikularni | Podiže ruku napred i primiče je ispred grudi. Najviše radi kad se gura ukoso naviše. | Unutrašnja polovina ključne kosti | Greben velike kvržice ramene kosti | pecL
pec_sternalni | Primiče ruku telu i ispred grudi i okreće je unutra. Glavni je u potisku sa ravne klupe. | Grudna kost i hrskavice gornjih šest rebara | Greben velike kvržice ramene kosti | pecLM
pec_abdominalni | Vuče podignutu ruku nadole i ka telu. | Prednji list ovojnice pravog trbušnog mišića | Greben velike kvržice ramene kosti | pecLM
pec_minor | Vuče lopaticu napred i nadole. Kad lopatica miruje, podiže rebra pri dubokom udahu. | Treće, četvrto i peto rebro | Kljunasti nastavak lopatice | pecM
subclavius | Spušta ključnu kost i drži je uz grudnu kost. | Prvo rebro i njegova hrskavica | Donja strana ključne kosti | Živac potključnog mišića (n. subclavius)
serratus | Vuče lopaticu napred oko grudnog koša i drži je uz rebra. Okreće je naviše kad se ruka diže iznad glave. | Gornjih osam ili devet rebara | Unutrašnja ivica lopatice, sa strane okrenute rebrima | Dugi grudni živac (n. thoracicus longus)
interkostalni_spolj | Podižu rebra pri udahu. | Donja ivica rebra | Gornja ivica rebra ispod | mr
interkostalni_unut | Spuštaju rebra pri jakom izdahu. | Donja ivica rebra, iznutra | Gornja ivica rebra ispod | mr
interkostalni_naj | Pomažu izdah, zajedno sa unutrašnjim međurebarnim mišićima. | Unutrašnja strana rebra | Gornja ivica rebra ispod | mr
transversus_thoracis | Spušta rebarne hrskavice pri jakom izdahu. | Zadnja strana donjeg dela grudne kosti | Hrskavice drugog do šestog rebra, iznutra | mr
dijafragma | Glavni mišić udaha. Kad se spusti, grudni koš se širi i pluća se pune vazduhom. | Donja rebra, vrh grudne kosti i slabinski pršljenovi | Tetivno središte na sredini same prečage | Prečažni živac (n. phrenicus)
rectus_abdominis | Savija trup napred, približava grudni koš i karlicu i ne da slabinama da se izviju. | Stidna kost | Vrh grudne kosti i hrskavice petog, šestog i sedmog rebra | trb
pyramidalis | Zateže belu liniju. Kod nekih ljudi ne postoji. | Stidna kost | Bela linija, ispod pupka | Podrebarni živac (n. subcostalis)
kosi_spoljasnji | Savija trup napred i u stranu i okreće ga ka suprotnoj strani. | Spoljašnja strana donjih osam rebara | Greben karlične kosti i bela linija | trb
kosi_unutrasnji | Savija trup napred i u stranu i okreće ga ka svojoj strani. | Greben karlične kosti, slabinska fascija i preponska veza | Donja rebra, bela linija i stidna kost | Donji međurebarni živci i bedreno-podtrbušni živac (n. iliohypogastricus)
transversus_abdominis | Steže trbuh kao pojas, povećava pritisak u njemu i tako učvršćuje kičmu. | Hrskavice donjih šest rebara, slabinska fascija i greben karlične kosti | Bela linija i stidna kost | Donji međurebarni živci i bedreno-podtrbušni živac (n. iliohypogastricus)
quadratus_lumborum | Savija slabine u stranu i učvršćuje poslednje rebro i kičmu. | Greben karlične kosti | Dvanaesto rebro i poprečni nastavci slabinskih pršljenova | Podrebarni živac i grane slabinskog spleta
trapez_gornji | Podiže lopaticu i okreće je naviše. Pomaže opružanje i naginjanje glave. | Potiljačna kost i potiljačna veza | Spoljašnja trećina ključne kosti | pom
trapez_srednji | Skuplja lopatice ka kičmi. | Trnasti nastavci donjih vratnih i gornjih grudnih pršljenova | Natplećak i greben lopatice | pom
trapez_donji | Spušta lopaticu i okreće je naviše kad se ruka diže iznad glave. | Trnasti nastavci grudnih pršljenova, od četvrtog nadole | Unutrašnji kraj grebena lopatice | pom
latissimus | Vuče ruku nadole, nazad i ka telu i okreće je unutra. Kod zgiba podiže telo ka rukama. | Donji grudni i slabinski pršljenovi, krsna kost, greben karlične kosti i donja rebra | Žleb između kvržica ramene kosti | Grudno-leđni živac (n. thoracodorsalis)
rhomboid_major | Skuplja lopatice i okreće ih nadole. | Trnasti nastavci drugog do petog grudnog pršljena | Unutrašnja ivica lopatice, ispod grebena | ds
rhomboid_minor | Skuplja lopatice, zajedno sa velikim rombastim mišićem. | Trnasti nastavci sedmog vratnog i prvog grudnog pršljena | Unutrašnja ivica lopatice, u visini grebena | ds
levator_scapulae | Podiže lopaticu i naginje vrat u stranu. | Poprečni nastavci gornja četiri vratna pršljena | Gornji ugao lopatice | Zadnji živac lopatice i vratni živci (n. dorsalis scapulae)
serratus_post_sup | Podiže gornja rebra i pomaže udah. | Trnasti nastavci sedmog vratnog i prva tri grudna pršljena | Drugo do peto rebro | mr
serratus_post_inf | Spušta donja rebra i pomaže izdah. | Trnasti nastavci poslednja dva grudna i prva dva slabinska pršljena | Poslednja četiri rebra | mr
iliocostalis | Opruža kičmu i savija je u stranu. | Krsna kost, greben karlične kosti i rebra | Rebra i poprečni nastavci donjih vratnih pršljenova | zg
longissimus | Opruža kičmu i glavu i drži trup uspravno. | Krsna kost, slabinski i grudni pršljenovi | Rebra, poprečni nastavci pršljenova i slepoočna kost iza uha | zg
spinalis | Opruža kičmu. | Trnasti nastavci donjih grudnih i gornjih slabinskih pršljenova | Trnasti nastavci gornjih grudnih pršljenova | zg
semispinalis | Opruža glavu i gornji deo kičme i okreće ih ka suprotnoj strani. | Poprečni nastavci grudnih i donjih vratnih pršljenova | Trnasti nastavci viših pršljenova i potiljačna kost | zg
multifidus | Učvršćuje susedne pršljenove i opruža kičmu. | Krsna kost i poprečni nastavci pršljenova | Trnasti nastavci dva do četiri pršljena više | zg
rotatores | Okreću i učvršćuju susedne pršljenove. | Poprečni nastavci pršljenova | Osnova trnastog nastavka jedan ili dva pršljena više | zg
interspinales | Pomažu opružanje kičme. | Trnasti nastavak pršljena | Trnasti nastavak susednog pršljena | zg
intertransversarii | Pomažu naginjanje kičme u stranu. | Poprečni nastavak pršljena | Poprečni nastavak susednog pršljena | Grane kičmenih živaca (nn. spinales)
levatores_costarum | Podižu rebra i pomažu udah. | Poprečni nastavci sedmog vratnog i gornjih jedanaest grudnih pršljenova | Rebro ispod | zg
splenius | Opruža glavu i vrat i okreće glavu ka svojoj strani. | Potiljačna veza i trnasti nastavci sedmog vratnog i gornjih grudnih pršljenova | Slepoočna kost iza uha, potiljačna kost i gornji vratni pršljenovi | zg
sternokleidomastoid | Okreće glavu ka suprotnoj strani i naginje je ka svojoj. Oba zajedno savijaju vrat napred. | Grudna kost i unutrašnji deo ključne kosti | Bradavičasti nastavak slepoočne kosti, iza uha | pom
platizma | Zateže kožu vrata i povlači uglove usana nadole. | Potkožno tkivo gornjeg dela grudi i ramena | Donja vilica i koža donjeg dela lica | lic
skalenski | Naginju vrat u stranu i podižu prva dva rebra pri udahu. | Poprečni nastavci vratnih pršljenova | Prvo i drugo rebro | vr
longus_colli | Savijaju glavu i vrat napred i drže vrat pravim. | Vratni i gornji grudni pršljenovi, sa prednje strane | Gornji vratni pršljenovi i potiljačna kost | vr
suboccipitalni | Fino pokreću glavu: opružaju je, naginju i okreću. | Prva dva vratna pršljena | Potiljačna kost i prvi vratni pršljen | Grane prvog vratnog živca (n. suboccipitalis)
omohyoideus | Spušta podjezičnu kost. | Gornja ivica lopatice | Podjezična kost | petlja
sternohyoideus | Spušta podjezičnu kost posle gutanja. | Gornji deo grudne kosti i unutrašnji kraj ključne kosti | Podjezična kost | petlja
sternothyroideus | Spušta grkljan. | Zadnja strana gornjeg dela grudne kosti | Štitasta hrskavica grkljana | petlja
thyrohyoideus | Spušta podjezičnu kost ili podiže grkljan. | Štitasta hrskavica grkljana | Podjezična kost | c1
digastricus | Otvara usta i podiže podjezičnu kost. | Donja vilica kod brade i slepoočna kost iza uha | Tetiva između dva trbuha, vezana za podjezičnu kost | Prednji trbuh trograni živac, zadnji lični živac
mylohyoideus | Čini dno usta i podiže jezik pri gutanju. | Unutrašnja strana donje vilice | Podjezična kost i tetivni šav na sredini | tro
geniohyoideus | Vuče podjezičnu kost napred i naviše. | Unutrašnja strana donje vilice, kod brade | Podjezična kost | c1
stylohyoideus | Vuče podjezičnu kost nazad i naviše pri gutanju. | Stilasti nastavak slepoočne kosti | Podjezična kost | lic
deltoid_prednji | Podiže ruku napred i okreće je unutra. | Spoljašnja trećina ključne kosti | Deltasta hrapavost, spolja na sredini ramene kosti | ax
deltoid_srednji | Podiže ruku u stranu. | Natplećak lopatice | Deltasta hrapavost, spolja na sredini ramene kosti | ax
deltoid_zadnji | Vuče ruku nazad i okreće je upolje. | Greben lopatice | Deltasta hrapavost, spolja na sredini ramene kosti | ax
supraspinatus | Pomaže podizanje ruke u stranu, naročito na početku, i drži glavu ramene kosti u zglobu. | Jama iznad grebena lopatice | Velika kvržica ramene kosti | nadl
infraspinatus | Okreće ruku upolje i drži glavu ramene kosti u zglobu. | Jama ispod grebena lopatice | Velika kvržica ramene kosti | nadl
teres_minor | Okreće ruku upolje i učvršćuje rame. | Spoljašnja ivica lopatice | Velika kvržica ramene kosti | ax
teres_major | Vuče ruku nadole i nazad i okreće je unutra. | Donji ugao lopatice | Greben male kvržice ramene kosti | Donji podlopatični živac (n. subscapularis inferior)
subscapularis | Okreće ruku unutra i čuva rame sa prednje strane. | Strana lopatice okrenuta rebrima | Mala kvržica ramene kosti | podl
biceps_duga | Savija lakat i okreće dlan nagore. Pomaže podizanje ruke napred. | Lopatica, iznad čašice ramenog zgloba | Hrapavost žbice i fascija podlaktice | mc
biceps_kratka | Savija lakat i okreće dlan nagore. Pomaže primicanje ruke ispred tela. | Kljunasti nastavak lopatice | Hrapavost žbice i fascija podlaktice | mc
brachialis | Najjači pregibač lakta. Radi podjednako kako god da je okrenut dlan. | Donja polovina prednje strane ramene kosti | Gornji kraj lakatne kosti, spreda | mc
coracobrachialis | Podiže ruku napred i primiče je telu. | Kljunasti nastavak lopatice | Unutrašnja strana ramene kosti, oko sredine | mc
triceps_duga | Opruža lakat i vuče ruku nazad i ka telu. Jedina glava koja prelazi i rame. | Lopatica, ispod čašice ramenog zgloba | Vrh lakta, na lakatnoj kosti | rad
triceps_spoljasnja | Opruža lakat, najviše kad je otpor veliki. | Zadnja strana ramene kosti, gornji deo | Vrh lakta, na lakatnoj kosti | rad
triceps_unutrasnja | Opruža lakat i radi i pri najlakšem otporu. | Zadnja strana ramene kosti, donji deo | Vrh lakta, na lakatnoj kosti | rad
anconeus | Pomaže opružanje lakta i učvršćuje zglob. | Spoljašnja kvrga lakta, na ramenoj kosti | Gornji deo lakatne kosti, pozadi | rad
brachioradialis | Savija lakat, najviše kad je palac okrenut naviše. | Spoljašnja strana ramene kosti, iznad lakta | Donji kraj žbice, sa strane palca | rad
pronator_teres | Okreće dlan nadole i pomaže savijanje lakta. | Unutrašnja kvrga lakta, na ramenoj kosti, i lakatna kost | Sredina spoljašnje strane žbice | med
flexor_carpi_radialis | Savija šaku i naginje je ka palcu. | Unutrašnja kvrga lakta, na ramenoj kosti | Osnova druge i treće kosti došlanice | med
palmaris_longus | Zateže dlan i pomaže savijanje šake. Kod nekih ljudi ne postoji. | Unutrašnja kvrga lakta, na ramenoj kosti | Tetivna ploča dlana | med
flexor_carpi_ulnaris | Savija šaku i naginje je ka malom prstu. | Unutrašnja kvrga lakta, na ramenoj kosti, i lakatna kost | Graškasta kost u korenu šake i peta kost došlanice | uln
flexor_digitorum_superficialis | Savija srednje članke prstiju i šaku. | Unutrašnja kvrga lakta, na ramenoj kosti, lakatna kost i žbica | Srednji članci od kažiprsta do malog prsta | med
flexor_digitorum_profundus | Savija vrhove prstiju. Jedini mišić koji to može. | Prednja strana lakatne kosti i međukoštana opna | Krajnji članci od kažiprsta do malog prsta | medUln
flexor_pollicis_longus | Savija vrh palca. | Prednja strana žbice i međukoštana opna | Krajnji članak palca | med
pronator_quadratus | Okreće dlan nadole. | Prednja strana lakatne kosti, iznad ručja | Prednja strana žbice, iznad ručja | med
extensor_carpi_radialis_longus | Opruža šaku i naginje je ka palcu. | Spoljašnja strana ramene kosti, iznad lakta | Osnova druge kosti došlanice | rad
extensor_carpi_radialis_brevis | Opruža šaku i drži je mirnom dok stežeš. | Spoljašnja kvrga lakta, na ramenoj kosti | Osnova treće kosti došlanice | rad
extensor_digitorum | Opruža prste i šaku. | Spoljašnja kvrga lakta, na ramenoj kosti | Srednji i krajnji članci od kažiprsta do malog prsta | rad
extensor_digiti_minimi | Opruža mali prst. | Spoljašnja kvrga lakta, na ramenoj kosti | Članci malog prsta, sa zadnje strane | rad
extensor_carpi_ulnaris | Opruža šaku i naginje je ka malom prstu. | Spoljašnja kvrga lakta, na ramenoj kosti, i lakatna kost | Osnova pete kosti došlanice | rad
supinator | Okreće dlan nagore. | Spoljašnja kvrga lakta, na ramenoj kosti, i gornji deo lakatne kosti | Gornja trećina žbice | rad
abductor_pollicis_longus | Odvodi palac od šake. | Zadnja strana lakatne kosti i žbice | Osnova prve kosti došlanice | rad
extensor_pollicis_brevis | Opruža osnovni članak palca. | Zadnja strana žbice i međukoštana opna | Osnovni članak palca | rad
extensor_pollicis_longus | Opruža vrh palca. | Zadnja strana lakatne kosti i međukoštana opna | Krajnji članak palca | rad
extensor_indicis | Opruža kažiprst nezavisno od ostalih prstiju. | Donji deo zadnje strane lakatne kosti | Članci kažiprsta, sa zadnje strane | rad
tenar | Odvode i savijaju palac i okreću ga ka ostalim prstima. | Kosti korena šake i držač tetiva | Osnovni članak palca i prva kost došlanice | medUln
adductor_pollicis | Primiče palac dlanu, pa je važan za jak stisak. | Druga i treća kost došlanice i koren šake | Osnovni članak palca | uln
hipotenar | Odvode i savijaju mali prst i primiču ga dlanu. | Kosti korena šake i držač tetiva | Osnovni članak malog prsta i peta kost došlanice | uln
lumbrikalni_sake | Savijaju prste u korenu, a opružaju im vrhove. | Tetive dubokog pregibača prstiju | Tetive opružača, sa zadnje strane prstiju | medUln
interossei_sake | Šire i skupljaju prste. | Kosti došlanice | Osnovni članci prstiju i tetive opružača | uln
gluteus_maximus | Opruža kuk i okreće nogu upolje. Najviše radi pri ustajanju, penjanju i trčanju. | Karlična kost pozadi, krsna i trtična kost | Bedreno-golenjačni snop i gornji deo butne kosti, pozadi | gi
gluteus_medius | Odvodi nogu u stranu i drži karlicu ravno dok stojiš na jednoj nozi. | Spoljašnja strana karlične kosti | Veliki trohanter butne kosti | gs
gluteus_minimus | Odvodi nogu i okreće je unutra. Pomaže da karlica ostane ravna. | Spoljašnja strana karlične kosti, ispod srednjeg sedalnog mišića | Veliki trohanter butne kosti, spreda | gs
tensor_fasciae_latae | Zateže butnu fasciju i pomaže savijanje i odvođenje noge u kuku. | Greben karlične kosti, prednji deo | Bedreno-golenjačni snop | gs
piriformis | Okreće nogu upolje. Kad je kuk savijen, odvodi je u stranu. | Prednja strana krsne kosti | Veliki trohanter butne kosti | Grana krsnog spleta (n. musculi piriformis)
quadratus_femoris | Okreće nogu upolje i pomaže njeno primicanje. | Sedalna kvrga karlične kosti | Zadnja strana butne kosti, između velikog i malog trohantera | Grana krsnog spleta (n. musculi quadrati femoris)
rotatori_kuka | Okreću nogu upolje i drže glavu butne kosti u zglobu. | Donji deo karlične kosti i opna koja zatvara njen otvor | Butna kost, uz veliki trohanter | Grane krsnog spleta i zaptivni živac (n. obturatorius)
iliacus | Savija kuk: podiže nogu ili, kad noge miruju, trup. | Unutrašnja strana karlične kosti | Mali trohanter butne kosti | but
psoas | Savija kuk, zajedno sa bedrenim mišićem, i učvršćuje slabine. | Poslednji grudni i slabinski pršljenovi | Mali trohanter butne kosti | Grane slabinskog spleta (plexus lumbalis)
rectus_femoris | Opruža koleno i savija kuk. Jedina glava četvoroglavog mišića koja prelazi oba zgloba. | Prednji donji trn karlične kosti | Čašica kolena i, preko njene veze, golenjača | but
vastus_lateralis | Opruža koleno. | Spoljašnja i zadnja strana butne kosti | Čašica kolena i, preko njene veze, golenjača | but
vastus_medialis | Opruža koleno i ne da čašici da skrene upolje. | Unutrašnja i zadnja strana butne kosti | Čašica kolena i, preko njene veze, golenjača | but
vastus_intermedius | Opruža koleno. Leži ispod pravog butnog mišića. | Prednja strana butne kosti | Čašica kolena i, preko njene veze, golenjača | but
sartorius | Savija kuk i koleno i okreće nogu upolje, kao kad sediš prekrštenih nogu. Najduži mišić u telu. | Prednji gornji trn karlične kosti | Unutrašnja strana golenjače, ispod kolena | but
adductor_longus | Primiče nogu i pomaže savijanje kuka. | Stidna kost | Zadnja strana butne kosti, srednja trećina | zap
adductor_brevis | Primiče nogu. | Stidna kost | Zadnja strana butne kosti, gornji deo | zap
adductor_magnus | Primiče nogu, a njegov zadnji deo snažno opruža kuk. | Stidna i sedalna kost | Zadnja strana butne kosti, celom dužinom do iznad kolena | Zaptivni živac i golenjačni deo sedalnog živca
pectineus | Savija kuk i primiče nogu. | Stidna kost | Zadnja strana butne kosti, ispod malog trohantera | but
gracilis | Primiče nogu i pomaže savijanje kolena. | Stidna kost | Unutrašnja strana golenjače, ispod kolena | zap
biceps_femoris_duga | Savija koleno i opruža kuk. Savijenu potkolenicu okreće upolje. | Sedalna kvrga karlične kosti | Glava lišnjače | gol
biceps_femoris_kratka | Savija koleno i okreće savijenu potkolenicu upolje. Ne prelazi kuk. | Zadnja strana butne kosti | Glava lišnjače | Zajednički lišnjačni živac (n. fibularis communis)
semitendinosus | Savija koleno i opruža kuk. Savijenu potkolenicu okreće unutra. | Sedalna kvrga karlične kosti | Unutrašnja strana golenjače, ispod kolena | gol
semimembranosus | Savija koleno i opruža kuk. Savijenu potkolenicu okreće unutra. | Sedalna kvrga karlične kosti | Gornji kraj golenjače, unutra i pozadi | gol
iliotibijalni_trakt | Nije mišić, već čvrsta traka butne fascije. Prenosi vuču sedalnih mišića i drži koleno sa spoljašnje strane. | Greben karlične kosti | Gornji kraj golenjače, spolja |
gastroknemius_unutrasnji | Podiže petu i pomaže savijanje kolena. Najviše radi kad je koleno opruženo. | Butna kost, iznad unutrašnje strane kolena, pozadi | Petna kost, preko Ahilove tetive | gol
gastroknemius_spoljasnji | Podiže petu i pomaže savijanje kolena. Najviše radi kad je koleno opruženo. | Butna kost, iznad spoljašnje strane kolena, pozadi | Petna kost, preko Ahilove tetive | gol
soleus | Podiže petu, a kad je koleno savijeno nosi najveći deo posla. Drži telo uspravno dok stojiš. | Zadnja strana golenjače i lišnjače | Petna kost, preko Ahilove tetive | gol
ahilova_tetiva | Nije mišić, već najjača tetiva u telu. Prenosi snagu lista na petu. | Dvoglavi mišić lista i lisni mišić | Petna kost |
plantaris | Slabo pomaže podizanje pete. Kod nekih ljudi ne postoji. | Butna kost, iznad spoljašnje strane kolena, pozadi | Petna kost, uz Ahilovu tetivu | gol
popliteus | Otključava opruženo koleno i okreće potkolenicu unutra. | Butna kost, sa spoljašnje strane kolena | Zadnja strana golenjače, ispod kolena | gol
tibialis_anterior | Podiže stopalo i okreće taban unutra. | Spoljašnja strana golenjače | Unutrašnja ivica stopala: prva klinasta kost i prva kost donožja | liD
extensor_digitorum_longus | Opruža prste i podiže stopalo. | Gornji deo golenjače i prednja strana lišnjače | Srednji i krajnji članci drugog do petog prsta | liD
extensor_hallucis_longus | Opruža palac i podiže stopalo. | Prednja strana lišnjače, oko sredine, i međukoštana opna | Krajnji članak palca | liD
fibularis_longus | Okreće taban upolje, spušta stopalo i drži njegov poprečni svod. | Glava i gornji deo lišnjače | Ispod stopala: prva kost donožja i prva klinasta kost | liP
fibularis_brevis | Okreće taban upolje i pomaže spuštanje stopala. | Donji deo lišnjače, spolja | Osnova pete kosti donožja | liP
fibularis_tertius | Podiže stopalo i okreće taban upolje. Kod nekih ljudi ne postoji. | Donji deo lišnjače, spreda | Peta kost donožja | liD
tibialis_posterior | Okreće taban unutra i drži uzdužni svod stopala. | Zadnja strana golenjače i lišnjače | Ispod stopala: čunasta kost i klinaste kosti | gol
flexor_digitorum_longus | Savija prste i pomaže podizanje pete. | Zadnja strana golenjače | Krajnji članci drugog do petog prsta | gol
flexor_hallucis_longus | Savija palac i odguruje telo od podloge pri hodu. | Zadnja strana lišnjače | Krajnji članak palca | gol
abductor_hallucis | Odvodi palac i drži uzdužni svod stopala. | Petna kost | Osnovni članak palca | tabU
abductor_digiti_minimi_stopala | Odvodi mali prst i podupire spoljašnju ivicu stopala. | Petna kost | Osnovni članak malog prsta | tabS
extensor_digitorum_brevis | Pomaže opružanje prstiju. | Gornja strana petne kosti | Palac i tetive opružača drugog do četvrtog prsta | liD
flexor_digitorum_brevis | Savija srednje članke prstiju. | Petna kost | Srednji članci drugog do petog prsta | tabU
tabanski_duboki | Savijaju prste, primiču palac i podupiru svodove stopala. | Petna kost i ostale kosti korena stopala, kosti donožja | Članci prstiju i tetive dugog pregibača | Unutrašnji i spoljašnji tabanski živac (nn. plantares)
interossei_stopala | Šire i skupljaju prste i učvršćuju prednji deo stopala. | Kosti donožja | Osnovni članci prstiju | tabS
frontalis | Podiže obrve i bora čelo. | Tetivna kapa lobanje | Koža obrva | lic
occipitalis | Vuče kožu glave unazad. | Potiljačna kost | Tetivna kapa lobanje | lic
temporoparietalis | Zateže kožu slepoočnice. | Fascija iznad uva | Tetivna kapa lobanje | lic
temporalis | Zatvara vilicu i vuče je unazad. | Slepoočna jama, sa strane lobanje | Prednji nastavak grane donje vilice | tro
masseter | Zatvara vilicu. Najsnažniji mišić žvakanja. | Jagodični luk | Ugao i grana donje vilice | tro
pterygoidei | Pomeraju vilicu napred i u stranu pri žvakanju. | Krilasti nastavak klinaste kosti lobanje | Unutrašnja strana ugla donje vilice i njen zglobni nastavak | tro
orbicularis_oculi | Zatvara oko. | Unutrašnji ugao očne duplje | Koža kapaka i oko očne duplje | lic
orbicularis_oris | Zatvara i skuplja usne. | Gornja i donja vilica | Koža i sluzokoža usana | lic
nasalis | Sužava i širi nozdrve. | Gornja vilica | Hrskavice i hrbat nosa | lic
procerus | Spušta kožu između obrva. | Nosna kost | Koža između obrva | lic
corrugator | Skuplja obrve i pravi uspravne bore između njih. | Čeona kost, uz unutrašnji kraj obrve | Koža obrva | lic
zygomaticus_major | Vuče ugao usana naviše i upolje, u osmeh. | Jagodična kost | Ugao usana | lic
zygomaticus_minor | Podiže gornju usnu. | Jagodična kost | Gornja usna | lic
levator_labii | Podiže gornju usnu. | Gornja vilica, ispod očne duplje | Gornja usna | lic
levator_anguli_oris | Podiže ugao usana. | Gornja vilica, ispod očne duplje | Ugao usana | lic
depressor_anguli_oris | Spušta ugao usana. | Donja vilica | Ugao usana | lic
depressor_labii | Spušta donju usnu. | Donja vilica | Donja usna | lic
mentalis | Podiže kožu brade i gura donju usnu naviše. | Donja vilica | Koža brade | lic
risorius | Vuče ugao usana u stranu. | Fascija preko žvakaćeg mišića | Ugao usana | lic
buccinator | Priljubljuje obraz uz zube pri žvakanju i duvanju. | Gornja i donja vilica, kod kutnjaka | Ugao usana | lic
misici_oka | Okreću oko u svim pravcima. | Uglavnom tetivni prsten na dnu očne duplje | Beonjača | Treći, četvrti i šesti moždani živac
misici_jezika | Pomeraju jezik i menjaju mu oblik pri govoru, žvakanju i gutanju. | Donja vilica i podjezična kost | Telo jezika | Podjezični živac (n. hypoglossus)
misici_zdrela | Potiskuju zalogaj ka jednjaku. | Lobanja, donja vilica, podjezična kost i hrskavice grkljana | Šav na zadnjem zidu ždrela | lut
misici_grkljana | Zatežu i razmiču glasne žice i zatvaraju grkljan pri gutanju. | Hrskavice grkljana | Hrskavice grkljana i glasne žice | lut
karlicno_dno | Nose organe karlice i zatvaraju njen izlaz. | Unutrašnja strana karlične kosti | Trtična kost i sredina karličnog dna | Grane krsnog spleta i stidni živac (n. pudendus)
`

export const ANATOMIJA = new Map<string, Anatomija>(
  TEKST.trim().split('\n').map((red) => {
    const [id, radi, polazi, pripoj, zivac] = red.split('|').map((x) => x.trim())
    return [id, { radi, polazi, pripoj, zivac: ZIVCI[zivac] ?? (zivac || undefined) }]
  }),
)
