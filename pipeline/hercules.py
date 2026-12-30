"""Glatko polje deformacije: prosečna građa -> atletska građa renesansnog kipa.

Polje zavisi samo od položaja tačke, pa se isto primenjuje na mišiće, kosti, zglobove i kožu:
sve ostaje na svom mestu i ništa ne probija kroz ništa. Kosti (blizu ose uda) zadebljaju malo,
mišići (dalje od ose) mnogo.
"""
import numpy as np

# zglobovi leve strane u izvornom modelu (metri; x bočno, -y napred, z gore)
SHO = np.array([0.166, 0.028, 1.383])
ELB = np.array([0.229, 0.030, 1.100])
WRI = np.array([0.259, -0.006, 0.862])
TIP = np.array([0.285, -0.080, 0.705])
HIP = np.array([0.084, 0.012, 0.868])
KNE = np.array([0.080, 0.024, 0.440])
ANK = np.array([0.078, 0.046, 0.075])
TOE = np.array([0.105, -0.120, 0.012])
NEC = np.array([0.0, 0.030, 1.425])
ATL = np.array([0.0, 0.012, 1.540])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def table(z, pts):
    """Glatka (kubna, monotona) interpolacija tabele [(z, vrednost), ...]."""
    from scipy.interpolate import PchipInterpolator

    pts = sorted(pts)
    zs = np.array([p[0] for p in pts], float)
    vs = np.array([p[1] for p in pts], float)
    return PchipInterpolator(zs, vs)(np.clip(z, zs[0], zs[-1]))


# udovi: (početak, kraj, novi početak, novi kraj, R, [(t, uvećanje poprečno)])
def limbs(level=1.0):
    def up(profile):
        return [(t, 1 + (s - 1) * level) for t, s in profile]

    d = lambda x, y, z: np.array([x, y, z]) * level
    # ključne kosti su šire nego u izvoru, a deltasti mišić se ne uvećava: rame je kapa, ne kugla
    ram, lak, saka, prst = d(0.016, 0.002, -0.004), d(0.016, 0.004, 0.0), d(0.019, 0.0, -0.002), d(0.022, -0.006, -0.012)
    return {
        "ua": (SHO, ELB, SHO + ram, ELB + lak, 0.050,
               up([(-0.2, 1.00), (0.0, 1.00), (0.2, 1.03), (0.45, 1.16), (0.7, 1.16), (0.95, 1.12), (1.1, 1.13)])),
        "fa": (ELB, WRI, ELB + lak, WRI + saka, 0.042,
               up([(-0.1, 1.13), (0.0, 1.14), (0.22, 1.175), (0.45, 1.16), (0.75, 1.17), (1.0, 1.24)])),
        "ha": (WRI, TIP, WRI + saka, TIP + prst, 0.040,
               up([(0.0, 1.22), (0.4, 1.17), (1.0, 1.15)])),
        "th": (HIP, KNE, HIP + d(0.005, 0.0, 0.0), KNE + d(0.007, 0.002, 0.0), 0.082,
               up([(-0.1, 1.12), (0.1, 1.16), (0.35, 1.17), (0.6, 1.16), (0.82, 1.15), (1.0, 1.12)])),
        "sh": (KNE, ANK, KNE + d(0.007, 0.002, 0.0), ANK + d(0.008, 0.0, 0.0), 0.052,
               up([(0.0, 1.06), (0.10, 1.03), (0.2, 1.05), (0.33, 1.07), (0.5, 1.07), (0.75, 1.07), (1.0, 1.10)])),
        "fo": (ANK, TOE, ANK + d(0.008, 0.0, 0.0), TOE + d(0.010, -0.008, 0.0), 0.045,
               up([(0.0, 1.08), (1.0, 1.08)])),
        "ne": (NEC, ATL, NEC + d(0, 0.002, 0.004), ATL + d(0, 0.0, 0.004), 0.058,
               up([(-0.2, 1.14), (0.0, 1.24), (0.5, 1.31), (0.85, 1.24), (1.15, 1.06)])),
    }


# antički kanon: potkolenica duža (koleno na nešto više od četvrtine visine) i stopalo oko 1/6,5 visine.
# Noga se produžava nadole, pa je tlo na TLO; pri izvozu se sve podigne nazad da postolje ostane gde je bilo.
NOGA_DUZE, STOPALO_DUZE = 0.035, 0.13
TLO = -NOGA_DUZE

TORSO_X = [(0.76, 1.08), (0.86, 1.10), (0.95, 1.13), (1.02, 1.16), (1.10, 1.11), (1.18, 1.13), (1.26, 1.16), (1.32, 1.15),
           (1.39, 1.09), (1.45, 1.06)]
TORSO_Y = [(0.76, 1.06), (0.90, 1.06), (1.00, 1.03), (1.08, 0.97), (1.16, 0.97), (1.24, 1.02), (1.32, 1.04), (1.40, 1.06),
           (1.46, 1.08)]
TORSO_YC = [(0.76, 0.02), (0.95, 0.02), (1.10, 0.015), (1.25, 0.005), (1.40, 0.03), (1.46, 0.035)]
TORSO_RX = [(0.76, 0.130), (0.90, 0.145), (1.02, 0.135), (1.15, 0.140), (1.28, 0.150), (1.38, 0.120), (1.46, 0.07)]
TORSO_RY = [(0.76, 0.100), (1.02, 0.095), (1.15, 0.105), (1.28, 0.120), (1.40, 0.085), (1.46, 0.06)]


def deform(P, level=1.0):
    P = np.asarray(P, float)
    side = np.where(P[:, 0] < 0, -1.0, 1.0)
    p = P.copy()
    p[:, 0] = np.abs(p[:, 0])
    z = p[:, 2]

    disp, wsum = np.zeros_like(p), np.zeros(len(p))

    # trup: eliptičan presek oko ose kičme
    yc = table(z, TORSO_YC)
    rx, ry = table(z, TORSO_RX), table(z, TORSO_RY)
    zz = np.maximum(np.maximum(0.88 - z, z - 1.42), 0) / 0.07
    rho = np.sqrt((p[:, 0] / rx) ** 2 + ((p[:, 1] - yc) / ry) ** 2 + zz**2)
    w = np.maximum(rho, 0.05) ** -7.0
    dt = np.zeros_like(p)
    dt[:, 0] = p[:, 0] * (table(z, TORSO_X) - 1) * level
    dt[:, 1] = (p[:, 1] - yc) * (table(z, TORSO_Y) - 1) * level
    disp += w[:, None] * dt
    wsum += w

    damp = smooth(0.0, 0.035, p[:, 0])  # na srednjoj ravni nema bočnog pomeranja
    for name, (a, b, a2, b2, R, prof) in limbs(level).items():
        ax, L = b - a, np.linalg.norm(b - a)
        t = (p - a) @ ax / L**2
        tc = np.clip(t, 0, 1)
        foot = a + tc[:, None] * ax
        rel = p - foot
        dist = np.linalg.norm(rel, axis=1)
        rho = dist / R
        w = np.maximum(rho, 0.05) ** -7.0
        if name == "ne":  # glava (iznad vrata) ostaje svoje veličine
            w = w * (1 + 30 * smooth(1.53, 1.60, z))
        # poprečno uvećanje: jako na površini, slabo uz kost
        s = table(t, prof)
        s = 1 + (s - 1) * (0.35 + 0.65 * smooth(0.15, 0.75, rho))
        along = (rel @ (ax / L))[:, None] * (ax / L)
        new = a2 + tc[:, None] * (b2 - a2) + along + (rel - along) * s[:, None]
        d = new - p
        if name != "ne":
            d[:, 0] *= damp
        else:
            d *= (1 - smooth(1.52, 1.60, z))[:, None]
        disp += w[:, None] * d
        wsum += w

    d = disp / wsum[:, None]

    # trapez: blag prelaz od vrata ka ramenu, da ramena ostanu ravna
    trap = smooth(1.36, 1.43, z) * (1 - smooth(1.47, 1.56, z)) * smooth(0.01, 0.05, p[:, 0]) * (
        1 - smooth(0.09, 0.17, p[:, 0])) * smooth(-0.02, 0.03, p[:, 1])
    d[:, 2] += 0.004 * level * trap
    # grudi: izbačene i punije
    pec = np.exp(-(((p[:, 0] - 0.075) / 0.055) ** 2 + ((z - 1.300) / 0.050) ** 2)) * smooth(-0.02, -0.07, p[:, 1])
    d[:, 1] -= 0.003 * level * pec
    # donji deo spoljašnjeg kosog („Apolonov pojas")
    belt = np.exp(-(((p[:, 0] - 0.125) / 0.050) ** 2 + ((z - 1.040) / 0.034) ** 2)) * smooth(0.075, 0.03, p[:, 1])
    d[:, 0] += 0.007 * level * belt
    d[:, 1] -= 0.004 * level * belt

    # rame se spušta od akromiona, bez kugle iznad njega
    d[:, 2] -= 0.007 * level * smooth(1.380, 1.415, z) * smooth(0.150, 0.180, p[:, 0])
    # čašica u izvoru stoji 12 mm upolje od sredine zgloba; vraća se zajedno sa svojom tetivom
    cap = np.exp(-(((z - 0.465) / 0.055) ** 2) - ((p[:, 0] - 0.086) / 0.045) ** 2) * smooth(0.014, -0.004, p[:, 1])
    d[:, 0] -= 0.011 * level * cap

    q = p + d
    q[:, 1] = ANK[1] + (q[:, 1] - ANK[1]) * (1 + STOPALO_DUZE * level * smooth(0.150, 0.095, z))
    t = np.clip((z - 0.09) / (0.42 - 0.09), 0, 1)
    q[:, 2] -= NOGA_DUZE * level * (1 - (0.7 * t + 0.3 * t * t * (3 - 2 * t)))
    q[:, 0] *= side
    return q
