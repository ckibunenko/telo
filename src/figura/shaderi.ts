/** GLSL za crtački prikaz: vlakna kao potezi olovke, tetive, kost, mermer, papir. */

const NOISE = /* glsl */ `
float hash1(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash1(i), hash1(i+vec3(1,0,0)), f.x), mix(hash1(i+vec3(0,1,0)), hash1(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash1(i+vec3(0,0,1)), hash1(i+vec3(1,0,1)), f.x), mix(hash1(i+vec3(0,1,1)), hash1(i+vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ return vnoise(p)*.55 + vnoise(p*2.13+7.1)*.29 + vnoise(p*4.31+3.7)*.16; }
`

export const VERT = /* glsl */ `
in vec4 aBoja;      // tetiva, senka (sve), ivica, senka (svoj sloj)
in vec2 aVlakno;    // faza popreko vlakana, položaj duž vlakna
in float aDeo;      // broj dela tela; desna strana + 256
uniform sampler2D uStanje;
uniform float uPuls;
uniform float uFazaMax;
uniform int uMiruje;        // strana koja ne radi (1 = desna), -1 = rade obe
uniform float uDah;         // koliko je grudni koš širi (+) ili uži (-) nego u mirovanju
uniform float uStegnuto;    // u vežbi: 0 = mišići koji rade su istegnuti, 1 = zgrčeni
in vec4 aKosti; in vec4 aTezine;   // četvrta težina je ostatak do 1; na njenom mestu je senka za kretanje
uniform sampler2D uKosti;   // dualni kvaternioni: red 0 osnovni stav, red 1 trenutni položaj
uniform float uPokret;      // 0 = osnovni stav, bez računa
uniform vec4 uSaka;         // kosti palca (od-do) i prstiju sa šakom (od-do); x < 0 = crtaju se odvojene kosti i tetive šake
uniform vec4 uRucje;        // lakatna kost, žbica, visina na kojoj tetive prelaze u vajanu šaku, broj njenog dela
uniform float uOgoljeno;
uniform vec3 uKostiju;      // broj središnjih kostiju, kostiju jednog uda, desnih
out vec3 vPos; out vec3 vObj; out vec3 vN;
out vec4 vBoja; out vec2 vVlakno; out float vSaka;
flat out int vDeo; flat out int vStrana;
void stopi(int red, ivec4 k, vec4 t, out vec4 r, out vec4 d){
  r = vec4(0.); d = vec4(0.);
  for (int i = 0; i < 4; i++) {
    if (t[i] <= 0.) continue;
    r += t[i] * texelFetch(uKosti, ivec2(k[i] * 2, red), 0);
    d += t[i] * texelFetch(uKosti, ivec2(k[i] * 2 + 1, red), 0);
  }
  float n = 1. / length(r); r *= n; d *= n;
}
vec3 okreni(vec4 q, vec3 a){ return a + 2. * cross(q.xyz, cross(q.xyz, a) + q.w * a); }
vec3 pomak(vec4 r, vec4 d){ return 2. * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz)); }
void main(){
  int deo = int(aDeo + .5);
  vStrana = deo >> 8; deo &= 255;
  vec4 st = texelFetch(uStanje, ivec2(deo, 0), 0);
  if (vStrana == uMiruje) st.r = 0.;
  vec4 w = modelMatrix * vec4(position, 1.);
  vec3 n = normalize(mat3(transpose(inverse(modelMatrix))) * normal);
  vObj = w.xyz;
  vBoja = aBoja;
  vSaka = 0.;
  if (uPokret > .5) {
    vec4 tez = vec4(aTezine.xyz, max(0., 1. - aTezine.x - aTezine.y - aTezine.z));
    if (tez.w < .002) tez.w = 0.;
    // ruka više ne leži uz telo: senka iz raširenog stava
    vBoja.g = aTezine.w * min(1., aBoja.g / max(aBoja.a, .02));
    vBoja.a = aTezine.w;
    ivec4 k = ivec4(aKosti + .5);
    bool podSakom = uSaka.x >= 0. && deo != int(uRucje.w + .5);
    vec4 b = vec4(k);
    vec4 ruka = step(uSaka.x, b) * step(b, vec4(uSaka.y)) + step(uSaka.z, b) * step(b, vec4(uSaka.w)) + vec4(equal(b, uRucje.xxxx)) + vec4(equal(b, uRucje.yyyy));
    if (vStrana == 1) k += ivec4(greaterThanEqual(k, ivec4(int(uKostiju.x)))) * int(uKostiju.y);
    vec4 r0, d0, r1, d1;
    stopi(0, k, tez, r0, d0);
    stopi(1, k, tez, r1, d1);
    vec4 nazad = vec4(-r0.xyz, r0.w);
    vec3 izvor = okreni(nazad, w.xyz - pomak(r0, d0));   // mesto u izvornom položaju, gde ruka visi
    // udah: rebra se dižu, šire u stranu i napred, a leđa ostaju gde jesu
    float trup = dot(tez, vec4(lessThan(b, uKostiju.xxxx))) * uDah;
    float rebra = exp(-pow((izvor.y - 1.27) / .13, 2.)), stomak = exp(-pow((izvor.y - 1.06) / .085, 2.));
    izvor += trup * vec3(izvor.x * .05 * rebra, .007 * rebra, smoothstep(-.1, .08, izvor.z) * (.016 * rebra + .009 * stomak));
    if (podSakom && dot(tez, ruka) > .5) vSaka = .5 + (uRucje.z - izvor.y) * 100.;
    w.xyz = okreni(r1, izvor) + pomak(r1, d1);
    n = okreni(r1, okreni(nazad, n));
  }
  // stezanje: trbuh aktivnog mišića zadeblja, krajevi (tetive) miruju
  float trbuh = (1. - aBoja.r) * (1. - aBoja.b) * sin(3.14159 * clamp(aVlakno.y, 0., 1.));
  trbuh *= smoothstep(.08, .45, mix(aBoja.g, aBoja.a, uOgoljeno));   // ispod drugog mišića nema mesta, inače ga probije
  float zaobli = fract(texelFetch(uStanje, ivec2(deo, 1), 0).r) > .1 ? .0085 : .0036;
  w.xyz += n * trbuh * st.r * (uPokret > .5 ? mix(.0010, zaobli, uStegnuto) : .0022 + .0016 * uPuls);
  vPos = w.xyz; vN = n;
  vVlakno = vec2(aVlakno.x * uFazaMax, aVlakno.y); vDeo = deo;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

export const FRAG_ID = /* glsl */ `
precision highp float;
uniform sampler2D uStanje;
in vec3 vPos; in vec3 vN; in vec4 vBoja; in vec2 vVlakno; in vec3 vObj; in float vSaka;
flat in int vDeo; flat in int vStrana;
layout(location=0) out vec4 oId;
void main(){
  vec4 st = texelFetch(uStanje, ivec2(vDeo, 0), 0);
  if (st.b < .5 || vSaka > .5) discard;
  vec3 n = normalize(mat3(viewMatrix) * vN);
  // R: broj dela (0-255), G: dubina kao kosina, BA: normala
  oId = vec4(float(vDeo) / 255., vStrana == 1 ? 1. : 0., n.xy * .5 + .5);
}`

export const KUGLE = 24
export const FRAG = /* glsl */ `
#define KUGLE ${KUGLE}
precision highp float;
precision highp int;
uniform sampler2D uStanje;
uniform float uOgoljeno;     // 0 = cela figura, 1 = skinuti slojevi (koristi senku svog sloja)
uniform vec3 uSvetlo;        // u prostoru kamere
uniform float uMermerSve;
uniform vec4 uKugle[KUGLE];    // telo kao kugle: senka koju baca na opremu i postolje
uniform int uImaKugle;
uniform int uMiruje;
in vec3 vPos; in vec3 vObj; in vec3 vN;
in vec4 vBoja; in vec2 vVlakno; in float vSaka;
flat in int vDeo; flat in int vStrana;
layout(location=0) out vec4 oBoja;
${NOISE}
vec3 ramp(vec3 a, vec3 b, vec3 c, vec3 d, float t){
  t = clamp(t, 0., 1.);
  return t < .34 ? mix(a, b, t/.34) : t < .70 ? mix(b, c, (t-.34)/.36) : mix(c, d, (t-.70)/.30);
}
vec3 S(vec3 c){ return pow(c/255., vec3(2.2)); }

void main(){
  vec4 st = texelFetch(uStanje, ivec2(vDeo, 0), 0);   // aktivnost, istaknuto, vidljivo, mermer
  vec4 vr = texelFetch(uStanje, ivec2(vDeo, 1), 0);   // vrsta, uloga (0-1), -, -
  if (st.b < .02 || vSaka > .5) discard;
  if (st.b < .98 && hash1(floor(gl_FragCoord.xyx * .5)) > st.b) discard;
  int vrsta = int(vr.r + .5);
  if (vStrana == uMiruje && vrsta <= 1) { st.r = 0.; st.a = 1.; }

  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vPos);
  if (dot(N, V) < 0.) N = -N;
  float ao = mix(vBoja.g, vBoja.a, uOgoljeno);
  ao = pow(clamp(ao, 0., 1.), 1.15);
  if (uImaKugle == 1) {
    for (int i = 0; i < KUGLE; i++) {
      vec3 d = uKugle[i].xyz - vPos;
      float l = max(length(d), uKugle[i].w * .9);
      ao *= 1. - .80 * clamp(dot(N, d) / l * .75 + .25, 0., 1.) * min(1., pow(uKugle[i].w / l, 2.));
    }
    ao = max(ao, .10);
  }

  // ---- vlakna
  float n1 = fbm(vObj * 22.), n2 = vnoise(vObj * 150.);
  float faza = vVlakno.x + (n1 - .5) * 1.5 + (n2 - .5) * .28;
  float fw = fwidth(vVlakno.x);
  float vidi = 1. - smoothstep(1.1, 2.6, fw);          // iz daljine se potezi stapaju
  float vidiF = 1. - smoothstep(.45, 1.2, fw);
  float greben = .5 + .5 * cos(faza);
  float fino = .5 + .5 * cos(faza * 3. + n1 * 5.);
  float fino2 = .5 + .5 * cos(faza * 7. + n1 * 9.);
  // svaki snop ima svoj potez: kreće debeo i taman od pripoja, pa se istanji ka stomaku mišića
  float slucaj = hash1(vec3(floor(faza / 6.28318 + .5) + 40., float(vDeo), 1.7));
  float stomak = sin(3.14159 * clamp(vVlakno.y, 0., 1.));
  float kraj = 1. - smoothstep(.18, .92, stomak + (slucaj - .5) * .55 + (n1 - .5) * .3);
  float bok = (.5 - .5 * sin(faza)) * vidi;            // strana snopa okrenuta od svetla

  // reljef snopova: normala se povija ka žlebu
  vec3 dpx = dFdx(vPos), dpy = dFdy(vPos);
  float H = (sqrt(greben) * .85 + fino * .15 * vidiF) * vidi;
  float hx = dFdx(H), hy = dFdy(H);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (hx * r1 + hy * r2);
  bool vlaknast = vrsta <= 2;
  float jacina = vlaknast ? .00105 * mix(1., .55, vBoja.r) : 0.;
  vec3 Nb = normalize(abs(det) * N - grad * jacina * 1.);
  if (!vlaknast || any(isnan(Nb))) Nb = N;

  // ---- osvetljenje kao na crtežu: svetlo prati posmatrača, rubovi tamne
  vec3 L = normalize(mat3(transpose(mat3(viewMatrix))) * uSvetlo);
  float ndlF = dot(N, L), ndl = dot(Nb, L);
  float forma = clamp(ndlF * .62 + .40, 0., 1.);
  float snop = clamp(ndl * .62 + .40, 0., 1.);
  float nv = clamp(dot(N, V), 0., 1.);
  float rub = pow(1. - nv, 2.4);
  float ton = mix(forma, snop, .75) * mix(.34, 1., ao);
  ton *= 1. - .66 * rub;
  ton *= 1. - .50 * vBoja.b * (vlaknast ? 1. : .2);
  float mirno = vrsta == 1 ? mix(.35, 1., st.r) : 1.;   // ovojnica trbuha ostaje svetla dok mišić ne radi
  if (vlaknast) ton *= (1. - .24 * kraj * mirno) * (1. - .16 * bok * mirno);

  // ---- potezi: u senci deblji i gušći, na svetlu tanki
  float prekid = smoothstep(.18, .62, fbm(vObj * 38. + 3.1));
  float sir = mix(.40, .085, smoothstep(.16, .88, ton)) * mix(.60, 1.15, prekid);
  float aa = max(fwidth(greben), .02);
  if (vlaknast) sir = sir * mix(.62, 1., kraj * mirno) + .045 * kraj * mix(.4, 1.4, slucaj);
  if (vrsta == 1) sir *= mix(.62, 1., st.r);           // ovojnica: tanke niti, oblik nose pločice
  float zleb = (1. - smoothstep(sir - aa, sir + aa + .10, greben)) * vidi;
  float finL = (1. - smoothstep(.10, .10 + max(fwidth(fino), .12) + .22, fino)) * vidiF * mix(.66, .20, ton) * mix(.55, 1.5, kraj);
  float finS = (1. - smoothstep(.05, .45, fino2)) * vidiF * .26 * mix(.6, 1.5, kraj);
  float sjaj = pow(clamp(greben, 0., 1.), 3.) * vidi * mix(1.25, .45, kraj);
  float krem = pow(clamp(greben, 0., 1.), 5.) * vidi * (1. - kraj) * smoothstep(.30, .80, ton) * (1. - .5 * fino2 * vidiF);

  // ---- tetiva ulazi u mišić u resicama, prateći snopove
  float resa = (greben - .5) * .34 + (fino - .5) * .22 + (vnoise(vObj * 95.) - .5) * .42 + (n1 - .5) * .35;
  float tet = smoothstep(.40, .60, vBoja.r + resa * (1. - abs(vBoja.r * 2. - 1.)));

  vec3 boja;
  float mermer = max(st.a, uMermerSve);
  if (vrsta <= 2) {
    float t = clamp(ton * .92 + sjaj * mix(.05, .24, smoothstep(.25, .8, ton)) - .06, 0., 1.);
    // crveno: tamna senka, topla sredina, ružičasto svetlo
    vec3 cr = ramp(S(vec3(38,13,18)), S(vec3(112,37,37)), S(vec3(184,82,70)), S(vec3(250,222,204)), t);
    // jača aktivacija -> zasićenije; slabija uloga -> bleđe
    float uloga = vr.g;
    vec3 slabo = ramp(S(vec3(70,44,42)), S(vec3(158,106,96)), S(vec3(214,162,146)), S(vec3(248,226,214)), t);
    vec3 jako  = ramp(S(vec3(52,8,12)), S(vec3(146,28,28)), S(vec3(212,72,58)), S(vec3(252,204,184)), t);
    cr = mix(slabo, cr, smoothstep(0., .5, uloga));
    cr = mix(cr, jako, smoothstep(.55, 1., uloga) * st.r);
    cr = mix(cr, S(vec3(255,228,206)), krem * mix(.42, .30, smoothstep(.0, .5, uloga) * (1. - st.r)));   // svetli hrbat snopa
    // ovojnica trbušnjaka: maslinasto-siva kao aponeuroza, crveni se kad mišić radi
    vec3 siv = ramp(S(vec3(34,38,38)), S(vec3(98,103,97)), S(vec3(178,179,162)), S(vec3(247,245,234)), clamp((t - .46) * 1.26 + .47, 0., 1.));
    vec3 mis = vrsta == 1 ? mix(siv, cr, st.r) : cr;
    vec3 bel = ramp(S(vec3(66,78,88)), S(vec3(138,154,166)), S(vec3(200,212,220)), S(vec3(246,249,250)), t + .03);
    float jeTet = vrsta == 2 ? 1. : tet;
    boja = mix(mis, bel, jeTet);
    if (vrsta == 1 || vrsta == 2) boja *= 1. - .50 * vBoja.b * (1. - smoothstep(.03, .26, ao));   // pupak
    vec3 mast = mix(vrsta == 1 ? mix(S(vec3(44,43,36)), S(vec3(58,14,18)), st.r) : S(vec3(56,16,20)), S(vec3(96,112,124)), jeTet);
    float crta = max(zleb * mix(.92, .42, jeTet), max(finL, finS * .7) * mix(1., .9, jeTet));
    boja = mix(boja, mast, clamp(crta, 0., 1.) * (vrsta == 1 ? mix(.70, .93, st.r) : .93));
  } else if (vrsta <= 5) {
    float zr = fbm(vObj * vec3(160., 60., 160.));
    float t = clamp(ton * 1.12 + .06 + (zr - .5) * .10, 0., 1.);
    vec3 kost = ramp(S(vec3(64,52,34)), S(vec3(150,130,88)), S(vec3(222,206,160)), S(vec3(252,246,226)), t);
    vec3 hrs  = ramp(S(vec3(62,74,82)), S(vec3(134,152,160)), S(vec3(198,212,214)), S(vec3(244,248,247)), t);
    boja = vrsta == 3 ? mix(kost, hrs, vr.b * (1. - uOgoljeno)) : hrs;
    float kc = .5 + .5 * sin((vObj.y * 1.3 + vObj.x * .5 + vObj.z * .4) * 900. + zr * 9.);
    boja *= 1. - .20 * smoothstep(.6, .95, kc) * (1. - smoothstep(.35, .75, t)) * (1. - smoothstep(.6, 1.6, fwidth(vObj.y * 900.)));
  } else if (vrsta == 6) {
    boja = vec3(0.); mermer = 1.;
  } else {
    // oprema: gvožđe, koža, guma i drvo istom olovkom
    float zr = fbm(vObj * (vrsta == 10 ? vec3(18., 160., 160.) : vec3(90.)));
    float sj = pow(clamp(dot(reflect(-L, N), V), 0., 1.), vrsta == 7 ? 14. : 5.);
    float t = clamp(ton * .92 + (zr - .5) * .10 + sj * (vrsta == 7 ? .42 : .10), 0., 1.);
    boja = vrsta == 7 ? ramp(S(vec3(22,26,30)), S(vec3(58,66,72)), S(vec3(112,122,128)), S(vec3(226,232,234)), t)
         : vrsta == 8 ? ramp(S(vec3(46,34,26)), S(vec3(104,82,62)), S(vec3(158,132,104)), S(vec3(214,194,166)), t)
         : vrsta == 9 ? ramp(S(vec3(28,38,36)), S(vec3(72,92,86)), S(vec3(128,150,140)), S(vec3(204,218,208)), t)
         : ramp(S(vec3(58,42,26)), S(vec3(128,98,62)), S(vec3(188,156,112)), S(vec3(236,216,180)), t);
    float hs = .5 + .5 * sin((gl_FragCoord.x * .62 + gl_FragCoord.y * .78) * .95 + zr * 5.);
    boja *= 1. - .20 * (1. - smoothstep(.25, .70, t)) * smoothstep(.45, .95, hs);
    mermer = 0.;
  }

  if (mermer > .001) {
    // mermer crtan olovkom: bela površina, plavičasto senčenje, ukoso šrafiranje
    float mt = mix(forma, snop, vrsta == 6 ? 1. : .60) * mix(.42, 1., ao) * (1. - .45 * rub);
    if (vlaknast) mt *= (1. - .30 * vBoja.b) * (1. - .34 * kraj) * (1. - .20 * bok);
    float zrno = fbm(vObj * vec3(230., 90., 230.));
    mt += (zrno - .5) * .10;
    vec3 M = ramp(S(vec3(88,104,114)), S(vec3(158,174,182)), S(vec3(216,224,227)), S(vec3(252,252,250)), mt * 1.10 - .035);
    vec2 sc = gl_FragCoord.xy;
    float hs = .5 + .5 * sin((sc.x * .62 + sc.y * .78) * .95 + zrno * 5.);
    M *= 1. - .16 * (1. - smoothstep(.30, .72, mt)) * smoothstep(.45, .95, hs);
    if (vlaknast) {
      M = mix(M, S(vec3(253,253,250)), krem * .35);
      float grafit = zleb * mix(.44, .88, max(kraj, 1. - smoothstep(.35, .8, mt))) + finL * .55 + finS * .40;
      M = mix(M, S(vec3(50,61,76)), clamp(grafit, 0., .86) * (vrsta == 1 ? .72 : 1.));
    }
    boja = mix(boja, M, mermer);
  }

  // istaknuto (miš iznad / izabrano): svetliji ton i topla ivica
  boja = mix(boja, boja * 1.10 + S(vec3(255,214,160)) * .10, st.g * .75);
  boja += S(vec3(214,64,44)) * pow(1. - nv, 2.) * .55 * st.g;
  oBoja = vec4(boja, 1.);
}`

export const VERT_KVAD = /* glsl */ `
out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

export const FRAG_SLIKA = /* glsl */ `
precision highp float;
uniform sampler2D tBoja, tId, tDubina, uStanje;
uniform vec2 uPx; uniform float uBlizu, uDaleko, uDebljina;
uniform vec3 uPapir;
uniform vec4 uRucje;
in vec2 vUv;
layout(location=0) out vec4 oBoja;
${NOISE}
float lin(float d){ float z = d * 2. - 1.; return 2.*uBlizu*uDaleko / (uDaleko + uBlizu - z*(uDaleko - uBlizu)); }
void main(){
  vec4 c = texture(tBoja, vUv);
  float zr = vnoise(vec3(gl_FragCoord.xy * .55, 1.)) * .5 + vnoise(vec3(gl_FragCoord.xy * .13, 4.)) * .5;
  vec3 pap = uPapir;
  pap *= 1. - .030 * (zr - .5) ;
  pap *= 1. - .055 * smoothstep(.45, 1.05, length((vUv - .5) * vec2(1.05, 1.)));
  // konture: promena dela tela, dubine ili pravca površine
  vec2 p = uPx * uDebljina;
  vec4 i0 = texture(tId, vUv);
  float d0 = lin(texture(tDubina, vUv).r);
  float eId = 0., eD = 0., eN = 0.;
  bool ravno = i0.r * 255. > 239.5;   // oprema i postolje: ravna ploča gledana ukoso nije ivica
  float preth = 0.;
  vec2 o[4] = vec2[4](vec2(1,0), vec2(-1,0), vec2(0,1), vec2(0,-1));
  for (int k = 0; k < 4; k++) {
    vec4 i1 = texture(tId, vUv + o[k] * p);
    float d1 = lin(texture(tDubina, vUv + o[k] * p).r);
    // tetive se sa podlaktice nastavljaju na šaku, pa tu nema crte
    bool spoj = min(abs(i0.r * 255. - uRucje.w), abs(i1.r * 255. - uRucje.w)) < .5 && min(i0.r, i1.r) > .002;
    if (!spoj) eId += step(.0025, abs(i1.r - i0.r) + abs(i1.g - i0.g) * step(.004, i0.r));
    float korak = d1 - d0;
    if (!ravno) eD = max(eD, smoothstep(.010, .030, abs(korak)));
    else if ((k & 1) == 1) eD = max(eD, smoothstep(.010, .030, abs(korak + preth)));
    preth = korak;
    eN += smoothstep(.55, 1.2, length(i1.ba - i0.ba) * 2.);
  }
  float ima = step(.002, i0.r);
  float tus = clamp(eId * .30 + eN * .16, 0., 1.);
  tus = max(tus, eD);
  float neravno = .72 + .5 * vnoise(vec3(gl_FragCoord.xy * .045, 9.));
  tus *= neravno;
  float mer = texelFetch(uStanje, ivec2(int(i0.r * 255. + .5), 0), 0).a;
  vec3 masM = mix(pow(vec3(40., 20., 22.) / 255., vec3(2.2)), pow(vec3(104., 126., 138.) / 255., vec3(2.2)), mer);
  vec3 lik = mix(c.rgb / max(c.a, 1e-4), masM, clamp(tus, 0., 1.) * mix(.80, .62, mer) * ima);
  vec3 b = mix(pap, lik, c.a);
  b *= 1. - .020 * (zr - .5) ;
  oBoja = vec4(b, 1.);
  oBoja.rgb = pow(clamp(oBoja.rgb, 0., 1.), vec3(1. / 2.2));
}`
