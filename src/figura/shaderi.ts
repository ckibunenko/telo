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
out vec3 vPos; out vec3 vObj; out vec3 vN;
out vec4 vBoja; out vec2 vVlakno;
flat out int vDeo; flat out int vStrana;
void main(){
  int deo = int(aDeo + .5);
  vStrana = deo >> 8; deo &= 255;
  vec4 st = texelFetch(uStanje, ivec2(deo, 0), 0);
  vec4 w = modelMatrix * vec4(position, 1.);
  vec3 n = normalize(mat3(transpose(inverse(modelMatrix))) * normal);
  // stezanje: trbuh aktivnog mišića zadeblja, krajevi (tetive) miruju
  float trbuh = (1. - aBoja.r) * (1. - aBoja.b) * sin(3.14159 * clamp(aVlakno.y, 0., 1.));
  w.xyz += n * trbuh * st.r * (.0022 + .0016 * uPuls);
  vPos = w.xyz; vObj = w.xyz; vN = n;
  vBoja = aBoja; vVlakno = vec2(aVlakno.x * uFazaMax, aVlakno.y); vDeo = deo;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

export const FRAG_ID = /* glsl */ `
precision highp float;
uniform sampler2D uStanje;
in vec3 vPos; in vec3 vN; in vec4 vBoja; in vec2 vVlakno; in vec3 vObj;
flat in int vDeo; flat in int vStrana;
layout(location=0) out vec4 oId;
void main(){
  vec4 st = texelFetch(uStanje, ivec2(vDeo, 0), 0);
  if (st.b < .5) discard;
  vec3 n = normalize(mat3(viewMatrix) * vN);
  // R: broj dela (0-255), G: dubina kao kosina, BA: normala
  oId = vec4(float(vDeo) / 255., vStrana == 1 ? 1. : 0., n.xy * .5 + .5);
}`

export const FRAG = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D uStanje;
uniform float uOgoljeno;     // 0 = cela figura, 1 = skinuti slojevi (koristi senku svog sloja)
uniform vec3 uSvetlo;        // u prostoru kamere
uniform float uMermerSve;
in vec3 vPos; in vec3 vObj; in vec3 vN;
in vec4 vBoja; in vec2 vVlakno;
flat in int vDeo;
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
  if (st.b < .02) discard;
  if (st.b < .98 && hash1(floor(gl_FragCoord.xyx * .5)) > st.b) discard;
  int vrsta = int(vr.r + .5);

  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vPos);
  if (dot(N, V) < 0.) N = -N;
  float ao = mix(vBoja.g, vBoja.a, uOgoljeno);
  ao = pow(clamp(ao, 0., 1.), 1.15);

  // ---- vlakna
  float n1 = fbm(vObj * 22.), n2 = vnoise(vObj * 150.);
  float faza = vVlakno.x + (n1 - .5) * 1.5 + (n2 - .5) * .28;
  float fw = fwidth(vVlakno.x);
  float vidi = 1. - smoothstep(1.1, 2.6, fw);          // iz daljine se potezi stapaju
  float vidiF = 1. - smoothstep(.45, 1.2, fw);
  float greben = .5 + .5 * cos(faza);
  float fino = .5 + .5 * cos(faza * 3. + n1 * 5.);
  float fino2 = .5 + .5 * cos(faza * 7. + n1 * 9.);

  // reljef snopova: normala se povija ka žlebu
  vec3 dpx = dFdx(vPos), dpy = dFdy(vPos);
  float H = (sqrt(greben) * .85 + fino * .15 * vidiF) * vidi;
  float hx = dFdx(H), hy = dFdy(H);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (hx * r1 + hy * r2);
  bool vlaknast = vrsta <= 2;
  float jacina = vlaknast ? .00075 * mix(1., .45, vBoja.r) : 0.;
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

  // ---- potezi: u senci deblji i gušći, na svetlu tanki
  float prekid = smoothstep(.18, .62, fbm(vObj * 38. + 3.1));
  float sir = mix(.40, .085, smoothstep(.16, .88, ton)) * mix(.60, 1.15, prekid);
  float aa = max(fwidth(greben), .02);
  if (vrsta == 1) sir *= mix(.62, 1., st.r);           // ovojnica: tanke niti, oblik nose pločice
  float zleb = (1. - smoothstep(sir - aa, sir + aa + .10, greben)) * vidi;
  float finL = (1. - smoothstep(.10, .10 + max(fwidth(fino), .12) + .22, fino)) * vidiF * mix(.55, .18, ton);
  float finS = (1. - smoothstep(.05, .45, fino2)) * vidiF * .22;
  float sjaj = pow(clamp(greben, 0., 1.), 3.) * vidi;

  // ---- tetiva ulazi u mišić u resicama, prateći snopove
  float resa = (greben - .5) * .34 + (fino - .5) * .22 + (vnoise(vObj * 95.) - .5) * .42 + (n1 - .5) * .35;
  float tet = smoothstep(.40, .60, vBoja.r + resa * (1. - abs(vBoja.r * 2. - 1.)));

  vec3 boja;
  float mermer = max(st.a, uMermerSve);
  if (vrsta <= 2) {
    float t = clamp(ton * .92 + sjaj * mix(.05, .24, smoothstep(.25, .8, ton)) - .06, 0., 1.);
    // crveno: tamna senka, topla sredina, ružičasto svetlo
    vec3 cr = ramp(S(vec3(38,13,18)), S(vec3(112,37,37)), S(vec3(184,82,70)), S(vec3(246,212,194)), t);
    // jača aktivacija -> zasićenije; slabija uloga -> bleđe
    float uloga = vr.g;
    vec3 slabo = ramp(S(vec3(70,44,42)), S(vec3(158,106,96)), S(vec3(214,162,146)), S(vec3(248,226,214)), t);
    vec3 jako  = ramp(S(vec3(52,8,12)), S(vec3(146,28,28)), S(vec3(212,72,58)), S(vec3(252,204,184)), t);
    cr = mix(slabo, cr, smoothstep(0., .5, uloga));
    cr = mix(cr, jako, smoothstep(.55, 1., uloga) * st.r);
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
  } else {
    boja = vec3(0.); mermer = 1.;
  }

  if (mermer > .001) {
    // mermer crtan olovkom: bela površina, plavičasto senčenje, ukoso šrafiranje
    float mt = mix(forma, snop, vrsta == 6 ? 1. : .30) * mix(.42, 1., ao) * (1. - .45 * rub);
    if (vlaknast) mt *= 1. - .30 * vBoja.b;
    float zrno = fbm(vObj * vec3(230., 90., 230.));
    mt += (zrno - .5) * .10;
    vec3 M = ramp(S(vec3(88,104,114)), S(vec3(158,174,182)), S(vec3(216,224,227)), S(vec3(252,252,250)), mt * 1.10 - .035);
    vec2 sc = gl_FragCoord.xy;
    float hs = .5 + .5 * sin((sc.x * .62 + sc.y * .78) * .95 + zrno * 5.);
    M *= 1. - .16 * (1. - smoothstep(.30, .72, mt)) * smoothstep(.45, .95, hs);
    if (vlaknast) M = mix(M, S(vec3(128,148,158)), (zleb * .34 + finL * .22));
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
  vec2 o[4] = vec2[4](vec2(1,0), vec2(-1,0), vec2(0,1), vec2(0,-1));
  for (int k = 0; k < 4; k++) {
    vec4 i1 = texture(tId, vUv + o[k] * p);
    float d1 = lin(texture(tDubina, vUv + o[k] * p).r);
    eId += step(.0025, abs(i1.r - i0.r) + abs(i1.g - i0.g) * step(.004, i0.r));
    eD = max(eD, smoothstep(.010, .030, abs(d1 - d0)));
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
