// Obrasci pokreta: jačina rada po mišiću (0-1). >= 0.75 primarni, 0.35-0.74 sekundarni, ispod toga stabilizatori.
// Vrednosti su stručna procena iz funkcionalne anatomije, ne EMG merenja.

const G = {
  PEC: ['pec_klavikularni', 'pec_sternalni', 'pec_abdominalni'],
  TRI: ['triceps_duga', 'triceps_spoljasnja', 'triceps_unutrasnja'],
  BIC: ['biceps_duga', 'biceps_kratka'],
  PREG_SAKE: ['flexor_carpi_radialis', 'flexor_carpi_ulnaris', 'palmaris_longus', 'flexor_digitorum_superficialis'],
  OPR_SAKE: ['extensor_carpi_radialis_longus', 'extensor_carpi_radialis_brevis', 'extensor_carpi_ulnaris', 'extensor_digitorum'],
  STISAK: ['flexor_digitorum_superficialis', 'flexor_digitorum_profundus', 'flexor_pollicis_longus'],
  VASTI: ['vastus_lateralis', 'vastus_medialis', 'vastus_intermedius'],
  LOZA: ['biceps_femoris_duga', 'semitendinosus', 'semimembranosus'],
  PRIV: ['adductor_longus', 'adductor_brevis', 'adductor_magnus', 'gracilis', 'pectineus'],
  LIST: ['gastroknemius_unutrasnji', 'gastroknemius_spoljasnji'],
  OPRUZACI: ['iliocostalis', 'longissimus', 'spinalis', 'multifidus'],
  KOSI: ['kosi_spoljasnji', 'kosi_unutrasnji'],
  ROMB: ['rhomboid_major', 'rhomboid_minor'],
  ILIOPSOAS: ['psoas', 'iliacus'],
  MANZETNA: ['supraspinatus', 'infraspinatus', 'teres_minor', 'subscapularis'],
}

/** 'PEC:1 deltoid_prednji:.6' -> { pec_...: 1, ... }; kasniji unos ima prednost */
const o = (s, ...osnove) => {
  const r = Object.assign({}, ...osnove)
  for (const par of s.trim().split(/\s+/)) {
    const [k, v] = par.split(':')
    for (const id of G[k] ?? [k]) r[id] = +v
  }
  for (const k in r) if (!r[k]) delete r[k]
  return r
}

const stoji = o('rectus_abdominis:.2 KOSI:.2 transversus_abdominis:.25 OPRUZACI:.25 gluteus_maximus:.2')
const potisak = o('PEC:.75 pec_sternalni:1 deltoid_prednji:.65 TRI:.58 triceps_duga:.42 anconeus:.35 serratus:.35 coracobrachialis:.3 infraspinatus:.2 subscapularis:.2 biceps_kratka:.15')
const zgib = o('latissimus:1 teres_major:.8 trapez_donji:.6 trapez_srednji:.45 ROMB:.55 deltoid_zadnji:.42 infraspinatus:.35 BIC:.55 brachialis:.6 brachioradialis:.5 STISAK:.45 pec_minor:.25')
const veslanje = o('ROMB:1 trapez_srednji:.95 latissimus:.85 trapez_donji:.62 deltoid_zadnji:.65 teres_major:.62 infraspinatus:.48 teres_minor:.42 BIC:.48 brachialis:.55 brachioradialis:.45 STISAK:.4')
const iznad = o('deltoid_prednji:1 deltoid_srednji:.8 pec_klavikularni:.4 TRI:.62 serratus:.55 trapez_gornji:.5 trapez_donji:.4 supraspinatus:.42 anconeus:.3')
const pregib = o('BIC:1 brachialis:.72 brachioradialis:.5 PREG_SAKE:.32 deltoid_prednji:.2')
const cucanj = o('VASTI:1 rectus_femoris:.68 gluteus_maximus:.85 adductor_magnus:.62 LOZA:.35 gluteus_medius:.38 soleus:.42 LIST:.22 OPRUZACI:.5 rectus_abdominis:.25 KOSI:.25 transversus_abdominis:.3')
const legPres = o('VASTI:1 rectus_femoris:.62 gluteus_maximus:.7 adductor_magnus:.5 LOZA:.3 soleus:.3 LIST:.2')
const iskorak = o('VASTI:.95 rectus_femoris:.6 gluteus_maximus:.95 gluteus_medius:.6 gluteus_minimus:.42 adductor_magnus:.58 LOZA:.48 soleus:.4 LIST:.3 OPRUZACI:.3 KOSI:.28 transversus_abdominis:.28')
const pregibKuka = o('LOZA:1 gluteus_maximus:.85 adductor_magnus:.62 OPRUZACI:.75 latissimus:.3 trapez_srednji:.3 trapez_gornji:.3 STISAK:.4 biceps_femoris_kratka:.2')
const trbusnjak = o('rectus_abdominis:1 KOSI:.48 transversus_abdominis:.38 pyramidalis:.4')

export const OBRASCI = {
  // ---------------------------------------------------------------- grudi
  potisak_ravni: { naziv: 'Potisak sa ravne klupe', m: potisak },
  potisak_kosi: { naziv: 'Potisak sa kose klupe', m: o('pec_klavikularni:1 pec_sternalni:.72 pec_abdominalni:.25 deltoid_prednji:.8 serratus:.42', potisak) },
  potisak_obrnuti_nagib: { naziv: 'Potisak sa negativnog nagiba', m: o('pec_abdominalni:1 pec_sternalni:.95 pec_klavikularni:.35 deltoid_prednji:.42 latissimus:.25', potisak) },
  potisak_vrat: { naziv: 'Potisak ka vratu', m: o('pec_klavikularni:.95 pec_sternalni:1 deltoid_prednji:.6 TRI:.4', potisak) },
  letenje: { naziv: 'Razvlačenje za grudi', m: o('pec_sternalni:1 pec_klavikularni:.75 pec_abdominalni:.7 deltoid_prednji:.45 coracobrachialis:.42 biceps_kratka:.32 serratus:.32 subscapularis:.25') },
  letenje_koso: { naziv: 'Razvlačenje na kosoj klupi', m: o('pec_klavikularni:1 pec_sternalni:.72 pec_abdominalni:.25 deltoid_prednji:.6 coracobrachialis:.45 biceps_kratka:.35 serratus:.35') },
  letenje_odozgo: { naziv: 'Ukrštanje sajli odozgo', m: o('pec_abdominalni:1 pec_sternalni:.95 pec_klavikularni:.4 deltoid_prednji:.35 coracobrachialis:.4 biceps_kratka:.25 serratus:.35 latissimus:.25 rectus_abdominis:.25') },
  letenje_odozdo: { naziv: 'Ukrštanje sajli odozdo', m: o('pec_klavikularni:1 pec_sternalni:.6 deltoid_prednji:.65 coracobrachialis:.5 biceps_kratka:.4 serratus:.4') },
  pulover_grudi: { naziv: 'Pulover', m: o('pec_sternalni:.95 pec_abdominalni:.85 pec_klavikularni:.45 latissimus:.78 teres_major:.65 triceps_duga:.5 serratus:.6 ROMB:.35 pec_minor:.45') },
  sklek: { naziv: 'Sklek', m: o('serratus:.6 rectus_abdominis:.4 KOSI:.3 transversus_abdominis:.4 rectus_femoris:.25 gluteus_maximus:.22', potisak) },
  sklek_noge_gore: { naziv: 'Sklek sa podignutim nogama', m: o('pec_klavikularni:1 pec_sternalni:.8 pec_abdominalni:.3 deltoid_prednji:.78 serratus:.65 rectus_abdominis:.42 KOSI:.32 transversus_abdominis:.42 rectus_femoris:.25', potisak) },
  sklek_ruke_gore: { naziv: 'Sklek sa podignutim rukama', m: o('pec_abdominalni:.95 pec_sternalni:1 pec_klavikularni:.45 deltoid_prednji:.5 serratus:.5 rectus_abdominis:.3 transversus_abdominis:.32', potisak) },
  sklek_rotacija: { naziv: 'Sklek sa rotacijom', m: o('KOSI:.72 serratus:.65 rectus_abdominis:.45 transversus_abdominis:.5 deltoid_srednji:.4 quadratus_lumborum:.4 gluteus_medius:.35', potisak) },
  propadanje_grudi: { naziv: 'Propadanje za grudi', m: o('pec_abdominalni:1 pec_sternalni:.95 pec_klavikularni:.4 TRI:.78 anconeus:.45 deltoid_prednji:.6 pec_minor:.45 ROMB:.3 latissimus:.3 trapez_donji:.35') },
  stisak_grudi: { naziv: 'Potisak uz stiskanje', m: o('pec_sternalni:1 pec_klavikularni:.85 pec_abdominalni:.55 deltoid_prednji:.6 coracobrachialis:.4 TRI:.35 serratus:.4') },

  // ---------------------------------------------------------------- leđa
  zgib_siroki: { naziv: 'Vertikalno vučenje, širok hvat', m: o('latissimus:1 teres_major:.85 BIC:.45', zgib) },
  zgib_podhvat: { naziv: 'Vertikalno vučenje, podhvat', m: o('BIC:.78 brachialis:.62 pec_abdominalni:.3', zgib) },
  zgib_neutralni: { naziv: 'Vertikalno vučenje, neutralan hvat', m: o('brachialis:.7 brachioradialis:.62 BIC:.6 pec_abdominalni:.3', zgib) },
  zgib_grudi: { naziv: 'Zgib do grudne kosti', m: o('ROMB:.75 trapez_srednji:.7 trapez_donji:.7 deltoid_zadnji:.55 OPRUZACI:.35', zgib) },
  zgib_iza_vrata: { naziv: 'Vučenje iza vrata', m: o('teres_major:.85 trapez_donji:.68 ROMB:.62 infraspinatus:.42 teres_minor:.4', zgib) },
  masl_ap: { naziv: 'Masl ap', m: o('latissimus:1 pec_sternalni:.72 pec_abdominalni:.78 TRI:.78 deltoid_prednji:.6 rectus_abdominis:.55 KOSI:.4', zgib) },
  uz_konopac: { naziv: 'Penjanje uz konopac', m: o('BIC:.75 brachialis:.72 brachioradialis:.7 STISAK:.85 rectus_abdominis:.4', zgib) },
  pulover_lat: { naziv: 'Povlačenje opruženim rukama', m: o('latissimus:1 teres_major:.85 triceps_duga:.52 pec_abdominalni:.45 deltoid_zadnji:.45 serratus:.35 ROMB:.35 rectus_abdominis:.38 KOSI:.25 STISAK:.3') },
  veslanje_pretklon: { naziv: 'Veslanje u pretklonu', m: o('OPRUZACI:.55 LOZA:.32 gluteus_maximus:.32 rectus_abdominis:.2 KOSI:.25', veslanje) },
  veslanje_jednoruko: { naziv: 'Jednoručno veslanje', m: o('latissimus:.95 KOSI:.32 OPRUZACI:.32 transversus_abdominis:.3', veslanje) },
  veslanje_oslonjeno: { naziv: 'Veslanje sa osloncem', m: o('OPRUZACI:.2', veslanje) },
  veslanje_sajla: { naziv: 'Veslanje bez oslonca za grudi', m: o('OPRUZACI:.42 LOZA:.2 gluteus_maximus:.2', veslanje) },
  veslanje_fleksija: { naziv: 'Veslanje sa savijanjem kičme', m: o('OPRUZACI:.62 LOZA:.2 gluteus_maximus:.2', veslanje) },
  veslanje_podhvat: { naziv: 'Veslanje podhvatom', m: o('latissimus:.95 BIC:.65 OPRUZACI:.5 LOZA:.3 gluteus_maximus:.3', veslanje) },
  veslanje_sopstveno: { naziv: 'Horizontalni zgib', m: o('rectus_abdominis:.3 gluteus_maximus:.35 OPRUZACI:.35 LOZA:.25', veslanje) },
  veslanje_lat: { naziv: 'Veslanje za široki leđni', m: o('latissimus:1 teres_major:.78 ROMB:.72 trapez_srednji:.68 trapez_donji:.6 OPRUZACI:.25', veslanje) },
  sleganje: { naziv: 'Sleganje ramenima', m: o('trapez_gornji:1 levator_scapulae:.85 trapez_srednji:.5 ROMB:.35 STISAK:.5 PREG_SAKE:.3') },
  sleganje_lopatice: { naziv: 'Skupljanje lopatica', m: o('trapez_srednji:1 ROMB:1 trapez_donji:.6 deltoid_zadnji:.35 STISAK:.3') },
  lopaticni_zgib: { naziv: 'Spuštanje lopatica u visu', m: o('trapez_donji:1 latissimus:.6 pec_minor:.5 ROMB:.42 trapez_srednji:.4 STISAK:.55 serratus:.35') },
  uspravno_veslanje: { naziv: 'Uspravno veslanje', m: o('trapez_gornji:.92 deltoid_srednji:.95 deltoid_prednji:.6 supraspinatus:.6 levator_scapulae:.5 serratus:.4 BIC:.38 brachialis:.42 brachioradialis:.42 STISAK:.35') },

  // ---------------------------------------------------------------- ramena
  iznad_stojeci: { naziv: 'Potisak iznad glave, stojeći', m: { ...stoji, ...iznad } },
  iznad_sedeci: { naziv: 'Potisak iznad glave, sedeći', m: iznad },
  iznad_iza_vrata: { naziv: 'Potisak iza vrata', m: o('deltoid_srednji:.92 trapez_gornji:.58 ROMB:.3', iznad) },
  potisak_ukoso_gore: { naziv: 'Potisak ukoso naviše', m: o('deltoid_prednji:1 pec_klavikularni:.72 pec_sternalni:.35 TRI:.6 serratus:.62 KOSI:.42 transversus_abdominis:.35 VASTI:.3 gluteus_maximus:.35') },
  stoj_na_rukama: { naziv: 'Sklek u stoju na rukama', m: o('TRI:.75 trapez_gornji:.68 rectus_abdominis:.35 transversus_abdominis:.4 OPRUZACI:.35', iznad) },
  protrakcija: { naziv: 'Guranje lopatica napred', m: o('serratus:1 pec_minor:.78 pec_sternalni:.42 pec_klavikularni:.45 deltoid_prednji:.48 trapez_donji:.3 TRI:.25 infraspinatus:.2 subscapularis:.2') },
  prednje_podizanje: { naziv: 'Podizanje ispred tela', m: o('deltoid_prednji:1 deltoid_srednji:.42 pec_klavikularni:.55 coracobrachialis:.4 serratus:.45 trapez_gornji:.35 trapez_donji:.32 supraspinatus:.35') },
  podizanje_ukoso: { naziv: 'Podizanje u ravni lopatice', m: o('deltoid_prednji:.9 deltoid_srednji:.88 supraspinatus:.85 serratus:.5 trapez_donji:.42 trapez_gornji:.4 infraspinatus:.35') },
  bocno_podizanje: { naziv: 'Bočno podizanje', m: o('deltoid_srednji:1 supraspinatus:.72 deltoid_prednji:.38 deltoid_zadnji:.35 trapez_gornji:.42 trapez_srednji:.3 serratus:.35') },
  bocno_pa_napred: { naziv: 'Bočno pa prednje podizanje', m: o('deltoid_srednji:.95 deltoid_prednji:.95 supraspinatus:.65 pec_klavikularni:.35 serratus:.45 trapez_gornji:.42') },
  zadnje_rame: { naziv: 'Razvlačenje za zadnje rame', m: o('deltoid_zadnji:1 trapez_srednji:.68 ROMB:.65 infraspinatus:.58 teres_minor:.52 deltoid_srednji:.35 trapez_donji:.42 teres_major:.25 triceps_duga:.2') },
  zadnje_rame_veslanje: { naziv: 'Veslanje za zadnje rame', m: o('deltoid_zadnji:1 trapez_srednji:.75 ROMB:.72 infraspinatus:.6 teres_minor:.52 deltoid_srednji:.4 trapez_donji:.42 BIC:.4 brachialis:.45 brachioradialis:.35 OPRUZACI:.3') },
  povlacenje_licu: { naziv: 'Povlačenje ka licu', m: o('deltoid_zadnji:1 trapez_srednji:.82 infraspinatus:.78 teres_minor:.72 ROMB:.7 trapez_donji:.55 deltoid_srednji:.4 BIC:.32 brachialis:.35') },
  spoljna_rotacija: { naziv: 'Spoljna rotacija ramena', m: o('infraspinatus:1 teres_minor:.95 deltoid_zadnji:.42 supraspinatus:.35 trapez_srednji:.3 ROMB:.3') },
  unutrasnja_rotacija: { naziv: 'Unutrašnja rotacija ramena', m: o('subscapularis:1 pec_sternalni:.55 pec_klavikularni:.5 latissimus:.42 teres_major:.55 deltoid_prednji:.35') },
  kubanski: { naziv: 'Kubanski potisak', m: o('deltoid_srednji:.9 deltoid_prednji:.78 infraspinatus:.85 teres_minor:.8 supraspinatus:.65 trapez_gornji:.6 trapez_donji:.45 TRI:.4 serratus:.4') },
  volan: { naziv: 'Okretanje volana', m: o('deltoid_prednji:1 deltoid_srednji:.72 pec_klavikularni:.42 trapez_gornji:.45 infraspinatus:.4 subscapularis:.4 OPR_SAKE:.4 serratus:.35 KOSI:.25') },
  gvozdeni_krst: { naziv: 'Gvozdeni krst uz čučanj', m: o('deltoid_prednji:.92 deltoid_srednji:.9 pec_sternalni:.45 supraspinatus:.5 trapez_srednji:.45 ROMB:.35 VASTI:.5 gluteus_maximus:.5 LOZA:.35 OPRUZACI:.35') },
  konopci: { naziv: 'Borbeni konopci', m: o('deltoid_prednji:1 deltoid_srednji:.78 latissimus:.5 serratus:.45 BIC:.42 brachialis:.42 TRI:.42 STISAK:.62 rectus_abdominis:.55 KOSI:.55 transversus_abdominis:.5 OPRUZACI:.45 VASTI:.42 gluteus_maximus:.4 trapez_gornji:.45') },
  sanke_iznad_glave: { naziv: 'Hod unazad sa rukama iznad glave', m: o('deltoid_prednji:.9 deltoid_srednji:.78 trapez_gornji:.6 trapez_donji:.52 serratus:.5 TRI:.35 STISAK:.4 VASTI:.72 rectus_femoris:.5 LIST:.4 soleus:.45 rectus_abdominis:.4 OPRUZACI:.35') },

  // ---------------------------------------------------------------- biceps
  pregib: { naziv: 'Pregib podhvatom', m: pregib },
  pregib_uski: { naziv: 'Pregib uskim hvatom', m: o('biceps_duga:1 biceps_kratka:.85', pregib) },
  pregib_siroki: { naziv: 'Pregib širokim hvatom', m: o('biceps_kratka:1 biceps_duga:.82', pregib) },
  pregib_kosa_klupa: { naziv: 'Pregib na kosoj klupi', m: o('biceps_duga:1 biceps_kratka:.85 brachialis:.65', pregib) },
  pregib_skot: { naziv: 'Pregib na Skotovoj klupi', m: o('biceps_kratka:1 biceps_duga:.78 brachialis:.88 brachioradialis:.52 deltoid_prednji:0', pregib) },
  pregib_iznad: { naziv: 'Pregib sa visoke sajle', m: o('biceps_kratka:1 biceps_duga:.85 brachialis:.7 deltoid_srednji:.35 deltoid_prednji:.2', pregib) },
  pregib_uz_telo: { naziv: 'Pregib uz telo', m: o('biceps_duga:1 biceps_kratka:.85 deltoid_zadnji:.35 trapez_srednji:.25 deltoid_prednji:0', pregib) },
  pregib_cekic: { naziv: 'Čekić pregib', m: o('brachialis:1 brachioradialis:.95 biceps_duga:.82 biceps_kratka:.68 pronator_teres:.4 extensor_carpi_radialis_longus:.35 STISAK:.3') },
  pregib_nadhvat: { naziv: 'Pregib nadhvatom', m: o('brachioradialis:1 brachialis:.95 BIC:.55 pronator_teres:.45 OPR_SAKE:.62') },
  pregib_zotman: { naziv: 'Zotmanov pregib', m: o('BIC:.92 brachialis:.92 brachioradialis:.88 supinator:.5 pronator_teres:.5 OPR_SAKE:.48 PREG_SAKE:.3') },

  // ---------------------------------------------------------------- triceps
  opruzanje_dole: { naziv: 'Opružanje na sajli naniže', m: o('triceps_spoljasnja:1 triceps_unutrasnja:.95 triceps_duga:.72 anconeus:.52 latissimus:.2 OPR_SAKE:.22 rectus_abdominis:.2') },
  opruzanje_iznad: { naziv: 'Opružanje iznad glave', m: o('triceps_duga:1 triceps_spoljasnja:.82 triceps_unutrasnja:.86 anconeus:.42 deltoid_prednji:.25 rectus_abdominis:.22') },
  opruzanje_lezeci: { naziv: 'Opružanje u ležećem položaju', m: o('triceps_duga:.95 triceps_spoljasnja:.92 triceps_unutrasnja:.92 anconeus:.48 deltoid_prednji:.2') },
  opruzanje_unazad: { naziv: 'Opružanje unazad', m: o('triceps_spoljasnja:1 triceps_duga:.92 triceps_unutrasnja:.92 anconeus:.5 deltoid_zadnji:.4 ROMB:.25 OPRUZACI:.25') },
  opruzanje_masina: { naziv: 'Opružanje na mašini', m: o('triceps_spoljasnja:.98 triceps_unutrasnja:.95 triceps_duga:.85 anconeus:.5') },
  potisak_uski: { naziv: 'Potisak uskim hvatom', m: o('triceps_spoljasnja:1 triceps_unutrasnja:1 triceps_duga:.78 anconeus:.52 pec_sternalni:.62 pec_klavikularni:.62 pec_abdominalni:.4 deltoid_prednji:.62 serratus:.3') },
  potisak_triceps_sila: { naziv: 'Potisak u završnoj fazi', m: o('triceps_spoljasnja:.98 triceps_unutrasnja:.98 triceps_duga:.76 anconeus:.48 pec_sternalni:.72 pec_klavikularni:.55 pec_abdominalni:.55 deltoid_prednji:.62 latissimus:.25 serratus:.3') },
  bench_sila: { naziv: 'Potisak sa klupe, takmičarski', m: o('pec_sternalni:.95 pec_abdominalni:.78 pec_klavikularni:.62 TRI:.82 triceps_duga:.6 anconeus:.42 deltoid_prednji:.68 latissimus:.35 serratus:.32 VASTI:.22 gluteus_maximus:.25') },
  sklek_uski: { naziv: 'Sklek uskim hvatom', m: o('triceps_spoljasnja:1 triceps_unutrasnja:.98 triceps_duga:.78 anconeus:.5 pec_sternalni:.7 pec_klavikularni:.55 pec_abdominalni:.45 deltoid_prednji:.6 serratus:.5 rectus_abdominis:.38 transversus_abdominis:.38') },
  sklek_podlaktice: { naziv: 'Potisak sopstvenom težinom za triceps', m: o('TRI:1 triceps_duga:.88 anconeus:.5 pec_sternalni:.35 deltoid_prednji:.42 serratus:.42 rectus_abdominis:.55 transversus_abdominis:.5 KOSI:.35') },
  propadanje_triceps: { naziv: 'Propadanje za triceps', m: o('triceps_spoljasnja:1 triceps_unutrasnja:1 triceps_duga:.82 anconeus:.52 pec_abdominalni:.62 pec_sternalni:.52 deltoid_prednji:.6 pec_minor:.38 trapez_donji:.35 ROMB:.25') },

  // ---------------------------------------------------------------- podlaktica
  pregib_sake: { naziv: 'Pregib šake', m: o('PREG_SAKE:1 flexor_digitorum_profundus:.72 flexor_pollicis_longus:.45') },
  opruzanje_sake: { naziv: 'Opružanje šake', m: o('OPR_SAKE:1 extensor_digiti_minimi:.6 extensor_indicis:.5 brachioradialis:.3') },
  pregib_prstiju: { naziv: 'Pregib prstiju', m: o('flexor_digitorum_superficialis:1 flexor_digitorum_profundus:1 flexor_pollicis_longus:.55 PREG_SAKE:.72 flexor_digitorum_superficialis:1 lumbrikalni_sake:.5 interossei_sake:.4') },
  stisak: { naziv: 'Stisak', m: o('STISAK:1 tenar:.8 adductor_pollicis:.88 interossei_sake:.65 lumbrikalni_sake:.6 hipotenar:.5 flexor_carpi_ulnaris:.42 OPR_SAKE:.42') },
  pronacija: { naziv: 'Uvrtanje podlaktice', m: o('pronator_teres:1 pronator_quadratus:.95 flexor_carpi_radialis:.45 brachioradialis:.4') },
  supinacija: { naziv: 'Izvrtanje podlaktice', m: o('supinator:1 biceps_duga:.6 biceps_kratka:.6 brachioradialis:.4 extensor_pollicis_longus:.35') },
  valjak_sake: { naziv: 'Namotavanje tega', m: o('OPR_SAKE:1 PREG_SAKE:.85 STISAK:.8 brachioradialis:.52 deltoid_prednji:.42') },
  rotacija_sake: { naziv: 'Kruženje šake sa šipkom', m: o('OPR_SAKE:.88 PREG_SAKE:.88 brachioradialis:.5 STISAK:.55 pronator_teres:.4 supinator:.4') },

  // ---------------------------------------------------------------- noge
  cucanj: { naziv: 'Čučanj', m: cucanj },
  cucanj_prednji: { naziv: 'Prednji čučanj', m: o('rectus_femoris:.75 gluteus_maximus:.75 LOZA:.35 OPRUZACI:.55 trapez_srednji:.32 deltoid_prednji:.28 rectus_abdominis:.35', cucanj) },
  cucanj_siroki: { naziv: 'Čučanj širokog stava', m: o('gluteus_maximus:.92 PRIV:.72 adductor_magnus:.8 gracilis:.45 gluteus_medius:.45', cucanj) },
  cucanj_kutija: { naziv: 'Čučanj na kutiju', m: o('VASTI:.9 rectus_femoris:.5 gluteus_maximus:.95 LOZA:.52 adductor_magnus:.7', cucanj) },
  cucanj_jednonozni: { naziv: 'Jednonožni čučanj', m: o('gluteus_maximus:.92 gluteus_medius:.7 gluteus_minimus:.5 KOSI:.35 soleus:.5 tibialis_anterior:.3', cucanj) },
  cucanj_vodjeni: { naziv: 'Vođeni čučanj', m: o('gluteus_maximus:.75 OPRUZACI:.25 LOZA:.3', cucanj) },
  cucanj_sisi: { naziv: 'Sisi čučanj', m: o('VASTI:1 rectus_femoris:.95 rectus_abdominis:.35 transversus_abdominis:.3 ILIOPSOAS:.3 soleus:.35 tibialis_anterior:.3') },
  leg_pres: { naziv: 'Potisak nogama', m: legPres },
  leg_pres_uski: { naziv: 'Potisak nogama, uzak stav', m: o('VASTI:1 vastus_lateralis:1 rectus_femoris:.68 gluteus_maximus:.6 adductor_magnus:.4', legPres) },
  hak_cucanj: { naziv: 'Hak čučanj', m: o('rectus_femoris:.72 gluteus_maximus:.65 LOZA:.35 soleus:.35', legPres) },
  iskorak: { naziv: 'Iskorak', m: iskorak },
  penjanje_klupa: { naziv: 'Penjanje na klupu', m: o('gluteus_maximus:.98 VASTI:.92 LIST:.4', iskorak) },
  iskorak_bocni: { naziv: 'Bočni iskorak', m: o('PRIV:.68 adductor_magnus:.72 gluteus_medius:.68', iskorak) },
  opruzanje_kolena: { naziv: 'Opružanje kolena', m: o('VASTI:1 rectus_femoris:1 tensor_fasciae_latae:.25 tibialis_anterior:.2') },
  pregib_kolena: { naziv: 'Pregib kolena', m: o('LOZA:1 biceps_femoris_kratka:.95 LIST:.5 gracilis:.4 sartorius:.4 popliteus:.4 plantaris:.3') },
  nordijski: { naziv: 'Pregib kolena sopstvenom težinom', m: o('LOZA:1 biceps_femoris_kratka:.9 LIST:.55 gluteus_maximus:.52 OPRUZACI:.45 rectus_abdominis:.35 gracilis:.35 popliteus:.35') },
  rumunsko: { naziv: 'Rumunsko mrtvo dizanje', m: pregibKuka },
  dobro_jutro: { naziv: 'Dobro jutro', m: o('LOZA:1 gluteus_maximus:.8 OPRUZACI:.92 latissimus:0 STISAK:0 rectus_abdominis:.3 transversus_abdominis:.35', pregibKuka) },
  mrtvo: { naziv: 'Mrtvo dizanje', m: o('gluteus_maximus:1 LOZA:.78 OPRUZACI:.92 VASTI:.7 rectus_femoris:.45 adductor_magnus:.65 trapez_gornji:.5 trapez_srednji:.52 latissimus:.48 ROMB:.42 STISAK:.65 quadratus_lumborum:.5 KOSI:.35 transversus_abdominis:.4 soleus:.3') },
  mrtvo_kvadriceps: { naziv: 'Mrtvo dizanje sa uspravnim trupom', m: o('VASTI:.92 rectus_femoris:.55 gluteus_maximus:.92 LOZA:.55 OPRUZACI:.7 adductor_magnus:.62 trapez_gornji:.48 trapez_srednji:.42 latissimus:.35 STISAK:.6 KOSI:.3 transversus_abdominis:.35 soleus:.35') },
  sumo: { naziv: 'Sumo mrtvo dizanje', m: o('gluteus_maximus:1 LOZA:.75 PRIV:.78 adductor_magnus:.88 gracilis:.55 VASTI:.75 rectus_femoris:.42 OPRUZACI:.75 trapez_gornji:.45 trapez_srednji:.45 latissimus:.4 STISAK:.62 gluteus_medius:.45 KOSI:.3 transversus_abdominis:.35') },
  mrtvo_bocno: { naziv: 'Jednoručno bočno mrtvo dizanje', m: o('KOSI:.75 quadratus_lumborum:.78 gluteus_medius:.55', o('VASTI:.85 rectus_femoris:.5 gluteus_maximus:.88 LOZA:.6 OPRUZACI:.72 adductor_magnus:.55 trapez_gornji:.5 latissimus:.35 STISAK:.7')) },
  podizanje_trupa: { naziv: 'Podizanje trupa', m: o('LOZA:.88 gluteus_maximus:.88 OPRUZACI:.92 adductor_magnus:.55 quadratus_lumborum:.42 LIST:.25') },
  obrnuta_hiper: { naziv: 'Obrnuta hiperekstenzija', m: o('gluteus_maximus:.95 LOZA:.88 OPRUZACI:.75 adductor_magnus:.5 quadratus_lumborum:.35') },
  most: { naziv: 'Podizanje karlice', m: o('gluteus_maximus:1 LOZA:.55 adductor_magnus:.45 gluteus_medius:.42 VASTI:.32 OPRUZACI:.35 transversus_abdominis:.25') },
  most_jednonozni: { naziv: 'Jednonožno podizanje karlice', m: o('gluteus_maximus:1 LOZA:.62 gluteus_medius:.68 gluteus_minimus:.5 adductor_magnus:.45 VASTI:.3 OPRUZACI:.35 KOSI:.4 transversus_abdominis:.35') },
  provlacenje: { naziv: 'Provlačenje sajle', m: o('gluteus_maximus:1 LOZA:.75 OPRUZACI:.52 adductor_magnus:.5 STISAK:.25 transversus_abdominis:.25') },
  zanozenje: { naziv: 'Zanoženje', m: o('gluteus_maximus:1 LOZA:.58 gluteus_medius:.42 adductor_magnus:.38 OPRUZACI:.32 transversus_abdominis:.25') },
  odvodjenje: { naziv: 'Odvođenje noge', m: o('gluteus_medius:1 gluteus_minimus:.95 tensor_fasciae_latae:.78 gluteus_maximus:.5 piriformis:.5 rotatori_kuka:.35') },
  bocni_hod_traka: { naziv: 'Bočni hod sa trakom', m: o('gluteus_medius:1 gluteus_minimus:.92 gluteus_maximus:.78 tensor_fasciae_latae:.62 VASTI:.52 piriformis:.45 PRIV:.3 soleus:.3') },
  privodjenje: { naziv: 'Privođenje noge', m: o('PRIV:1 gracilis:.95 pectineus:.88 rotatori_kuka:.3') },
  vise_kuk: { naziv: 'Pokreti kuka na mašini', m: o('gluteus_maximus:.95 gluteus_medius:.88 gluteus_minimus:.72 tensor_fasciae_latae:.55 LOZA:.45 adductor_magnus:.45 adductor_longus:.4 ILIOPSOAS:.4') },
  pregib_kuka_napred: { naziv: 'Podizanje kolena uz otpor', m: o('ILIOPSOAS:1 rectus_femoris:.78 sartorius:.62 tensor_fasciae_latae:.6 pectineus:.5 adductor_longus:.4 rectus_abdominis:.35') },
  makazice: { naziv: 'Naizmenično podizanje nogu na stomaku', m: o('gluteus_maximus:1 LOZA:.75 OPRUZACI:.6 gluteus_medius:.4 adductor_magnus:.4') },
  klececi_cucanj: { naziv: 'Čučanj iz klečećeg položaja', m: o('gluteus_maximus:1 LOZA:.5 adductor_magnus:.5 OPRUZACI:.6 VASTI:.42 gluteus_medius:.35 rectus_abdominis:.3') },

  // ---------------------------------------------------------------- listovi
  list_stojeci: { naziv: 'Podizanje na prste, opružena kolena', m: o('LIST:1 soleus:.8 plantaris:.4 fibularis_longus:.42 fibularis_brevis:.35 tibialis_posterior:.42 flexor_hallucis_longus:.35 flexor_digitorum_longus:.35') },
  list_sedeci: { naziv: 'Podizanje na prste, savijena kolena', m: o('soleus:1 LIST:.45 fibularis_longus:.4 fibularis_brevis:.35 tibialis_posterior:.42 flexor_hallucis_longus:.35') },
  podizanje_stopala: { naziv: 'Podizanje prednjeg dela stopala', m: o('tibialis_anterior:1 extensor_digitorum_longus:.78 extensor_hallucis_longus:.72 fibularis_tertius:.6 LIST:.2 soleus:.2') },
  balans: { naziv: 'Ravnoteža na dasci', m: o('soleus:.82 LIST:.78 fibularis_longus:.82 fibularis_brevis:.78 tibialis_anterior:.78 tibialis_posterior:.72 abductor_hallucis:.5 tabanski_duboki:.55 gluteus_medius:.45 VASTI:.32 transversus_abdominis:.35') },

  // ---------------------------------------------------------------- trbuh
  trbusnjak: { naziv: 'Savijanje trupa', m: trbusnjak },
  podizanje_trupa_sed: { naziv: 'Podizanje do seda', m: o('KOSI:.52 ILIOPSOAS:.72 rectus_femoris:.5 tensor_fasciae_latae:.32', trbusnjak) },
  sed_sa_potiskom: { naziv: 'Podizanje do seda sa potiskom', m: o('ILIOPSOAS:.68 rectus_femoris:.45 pec_sternalni:.42 deltoid_prednji:.55 TRI:.48', trbusnjak) },
  trbusnjak_kosi: { naziv: 'Kosi trbušnjak', m: o('KOSI:1 rectus_abdominis:.78 transversus_abdominis:.42 serratus:.3 ILIOPSOAS:.3') },
  bicikl: { naziv: 'Bicikl', m: o('KOSI:.98 rectus_abdominis:.95 transversus_abdominis:.5 ILIOPSOAS:.6 rectus_femoris:.42') },
  obrnuti_trbusnjak: { naziv: 'Podizanje karlice ka grudima', m: o('rectus_abdominis:1 pyramidalis:.6 KOSI:.6 transversus_abdominis:.5 ILIOPSOAS:.5 rectus_femoris:.25') },
  podizanje_nogu: { naziv: 'Podizanje nogu', m: o('rectus_abdominis:.92 pyramidalis:.55 KOSI:.52 transversus_abdominis:.48 ILIOPSOAS:.95 rectus_femoris:.62 tensor_fasciae_latae:.45 sartorius:.4') },
  podizanje_nogu_vis: { naziv: 'Podizanje nogu u visu', m: o('rectus_abdominis:1 pyramidalis:.6 KOSI:.62 transversus_abdominis:.5 ILIOPSOAS:.88 rectus_femoris:.58 tensor_fasciae_latae:.4 STISAK:.5 latissimus:.35 serratus:.3') },
  sklopka: { naziv: 'Sklopka', m: o('rectus_abdominis:1 pyramidalis:.5 KOSI:.52 transversus_abdominis:.45 ILIOPSOAS:.8 rectus_femoris:.55 tensor_fasciae_latae:.35') },
  sklopka_bocna: { naziv: 'Bočna sklopka', m: o('KOSI:1 rectus_abdominis:.6 quadratus_lumborum:.72 gluteus_medius:.45 tensor_fasciae_latae:.42 transversus_abdominis:.45') },
  rotacija_trupa: { naziv: 'Rotacija trupa', m: o('KOSI:1 rectus_abdominis:.55 transversus_abdominis:.58 multifidus:.45 rotatores:.5 quadratus_lumborum:.35 iliocostalis:.35') },
  ruska_rotacija: { naziv: 'Ruska rotacija', m: o('KOSI:1 rectus_abdominis:.78 transversus_abdominis:.6 ILIOPSOAS:.5 multifidus:.35 rotatores:.42 rectus_femoris:.3') },
  drvoseca: { naziv: 'Drvoseča', m: o('KOSI:1 rectus_abdominis:.55 transversus_abdominis:.6 rotatores:.42 multifidus:.35 deltoid_prednji:.42 latissimus:.42 serratus:.4 gluteus_maximus:.35 VASTI:.3') },
  bocni_pregib: { naziv: 'Bočni pregib trupa', m: o('KOSI:1 quadratus_lumborum:.88 iliocostalis:.55 longissimus:.42 rectus_abdominis:.38 STISAK:.35 trapez_gornji:.25') },
  plank: { naziv: 'Izdržaj na podlakticama', m: o('transversus_abdominis:1 rectus_abdominis:.95 KOSI:.72 serratus:.52 gluteus_maximus:.38 rectus_femoris:.38 VASTI:.3 deltoid_prednji:.35 OPRUZACI:.3') },
  bocni_plank: { naziv: 'Bočni izdržaj', m: o('KOSI:1 quadratus_lumborum:.85 transversus_abdominis:.75 gluteus_medius:.68 gluteus_minimus:.5 rectus_abdominis:.42 deltoid_srednji:.42 serratus:.4') },
  tocak: { naziv: 'Točak za stomak', m: o('rectus_abdominis:1 KOSI:.65 transversus_abdominis:.78 serratus:.55 latissimus:.6 teres_major:.42 triceps_duga:.42 pec_abdominalni:.35 ILIOPSOAS:.4 deltoid_zadnji:.25') },
  palof: { naziv: 'Palof potisak', m: o('transversus_abdominis:1 KOSI:.98 rectus_abdominis:.55 multifidus:.45 rotatores:.42 deltoid_prednji:.35 pec_sternalni:.3 TRI:.28 gluteus_medius:.35') },
  mrtva_buba: { naziv: 'Mrtva buba', m: o('transversus_abdominis:1 rectus_abdominis:.85 KOSI:.65 ILIOPSOAS:.55 rectus_femoris:.35 deltoid_prednji:.25 multifidus:.35') },
  puzanje: { naziv: 'Puzanje u skleku', m: o('rectus_abdominis:.92 KOSI:.95 transversus_abdominis:.75 ILIOPSOAS:.65 serratus:.55 pec_sternalni:.45 deltoid_prednji:.5 TRI:.42 VASTI:.4') },
  dzudo: { naziv: 'Džudo bacanje na sajli', m: o('KOSI:1 rectus_abdominis:.72 transversus_abdominis:.55 latissimus:.42 deltoid_prednji:.38 gluteus_maximus:.42 VASTI:.35 rotatores:.42') },
  carolija: { naziv: 'Rotacija sa bučicama', m: o('KOSI:1 rectus_abdominis:.6 transversus_abdominis:.55 deltoid_prednji:.62 deltoid_srednji:.52 trapez_gornji:.35 gluteus_medius:.35 rotatores:.42') },
  gorila: { naziv: 'Zgib sa sklopkom', m: o('rectus_abdominis:.98 KOSI:.6 ILIOPSOAS:.62 latissimus:.88 teres_major:.6 BIC:.78 brachialis:.62 brachioradialis:.45 STISAK:.55 ROMB:.4') },
}
