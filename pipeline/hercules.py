"""Glatko polje deformacije: prosečna građa -> građa Herkula Farnese.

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
    return {
        "ua": (SHO, ELB, SHO + d(0.040, 0.004, 0.004), ELB + d(0.074, 0.006, 0.0), 0.050,
               up([(-0.2, 1.42), (0.0, 1.46), (0.2, 1.46), (0.45, 1.50), (0.7, 1.44), (0.95, 1.26), (1.1, 1.24)])),
        "fa": (ELB, WRI, ELB + d(0.074, 0.006, 0.0), WRI + d(0.103, 0.0, 0.002), 0.042,
               up([(-0.1, 1.24), (0.0, 1.26), (0.22, 1.40), (0.45, 1.36), (0.75, 1.20), (1.0, 1.12)])),
        "ha": (WRI, TIP, WRI + d(0.103, 0.0, 0.002), TIP + d(0.124, -0.002, -0.004), 0.040,
               up([(0.0, 1.12), (0.4, 1.10), (1.0, 1.08)])),
        "th": (HIP, KNE, HIP + d(0.016, 0.0, 0.0), KNE + d(0.036, 0.002, 0.0), 0.082,
               up([(-0.1, 1.18), (0.1, 1.24), (0.35, 1.32), (0.6, 1.32), (0.82, 1.20), (1.0, 1.13)])),
        "sh": (KNE, ANK, KNE + d(0.036, 0.002, 0.0), ANK + d(0.048, 0.0, 0.0), 0.052,
               up([(0.0, 1.13), (0.12, 1.24), (0.3, 1.40), (0.5, 1.32), (0.75, 1.14), (1.0, 1.08)])),
        "fo": (ANK, TOE, ANK + d(0.048, 0.0, 0.0), TOE + d(0.056, -0.006, 0.0), 0.045,
               up([(0.0, 1.08), (1.0, 1.08)])),
        "ne": (NEC, ATL, NEC + d(0, 0.002, 0.004), ATL + d(0, 0.0, 0.004), 0.058,
               up([(-0.2, 1.30), (0.0, 1.42), (0.5, 1.40), (0.85, 1.22), (1.15, 1.0)])),
    }


TORSO_X = [(0.76, 1.10), (0.86, 1.13), (0.95, 1.18), (1.04, 1.22), (1.12, 1.25), (1.22, 1.29), (1.31, 1.31),
           (1.39, 1.25), (1.45, 1.20)]
TORSO_Y = [(0.76, 1.08), (0.90, 1.11), (1.02, 1.17), (1.14, 1.20), (1.26, 1.26), (1.34, 1.25), (1.42, 1.16),
           (1.46, 1.14)]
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

    # visoki trapez: pun prelaz od vrata ka ramenu
    trap = smooth(1.36, 1.43, z) * (1 - smooth(1.47, 1.56, z)) * smooth(0.01, 0.05, p[:, 0]) * (
        1 - smooth(0.09, 0.17, p[:, 0])) * smooth(-0.02, 0.03, p[:, 1])
    d[:, 2] += 0.014 * level * trap
    # grudi: izbačene i punije
    pec = np.exp(-(((p[:, 0] - 0.075) / 0.055) ** 2 + ((z - 1.300) / 0.050) ** 2)) * smooth(-0.02, -0.07, p[:, 1])
    d[:, 1] -= 0.012 * level * pec
    # donji deo spoljašnjeg kosog („Apolonov pojas")
    belt = np.exp(-(((p[:, 0] - 0.125) / 0.045) ** 2 + ((z - 1.045) / 0.032) ** 2)) * smooth(0.06, 0.02, p[:, 1])
    d[:, 0] += 0.012 * level * belt
    d[:, 1] -= 0.004 * level * belt

    q = p + d
    q[:, 0] *= side
    return q
