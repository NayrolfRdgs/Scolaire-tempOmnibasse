"""
sim_24pads_v2.py — Simulation Python miroir du modèle Simulink V2 (24 pads / 2 × MPR121)

Usage :
    python sim_24pads_v2.py

Génère les courbes de validation pour le dossier OSI 2027 :
1. Réponse des 24 pads (4 cordes × 6 sections) lors d'un glissement 2D (x(t), y(t))
2. Arbitrage de la corde dominante + interpolation barycentrique (pos) + fréquence f(t)
3. Immunité au bruit (doigt sec vs doigt humide) avec hystérésis (touch=12, release=6)
4. Modèle physique RC du pad capacitif + réponse du filtre passe-bas audio (200 Hz - 8 kHz)
"""

from __future__ import annotations

import numpy as np
import matplotlib.pyplot as plt
from scipy import signal

# ---------------------------------------------------------------------------
# Paramètres du système (identiques à config.py, mpr121.py et audio_engine.py)
# ---------------------------------------------------------------------------
TS = 0.01               # Pas de temps : 10 ms (boucle 100 Hz)
DUREE = 2.5             # Durée de la simulation (s)
t = np.arange(0, DUREE, TS)

# Géométrie 4 cordes × 6 sections
CENTRES_X = np.array([0, 64, 128, 192, 256, 320], dtype=float)   # mm (6 sections)
CENTRES_Y = np.array([6, 18, 30, 42], dtype=float)               # mm (4 cordes : G2, D2, A1, E1)
F0_CORDES = np.array([98.00, 73.42, 55.00, 41.203])              # Hz
NOMS_CORDES = ["G2 (corde 0)", "D2 (corde 1)", "A1 (corde 2)", "E1 (corde 3)"]

# Paramètres MPR121 & Doigt
SIGMA_X = 18.0          # mm
SIGMA_Y = 6.0           # mm
GAIN_C = 45.0           # counts max
TAU_MPR = 0.008         # s (constante de temps filtre MPR121)
SEUIL_TOUCH = 12.0      # config.py
SEUIL_RELEASE = 6.0     # config.py
BRUIT_STD = 1.5         # counts

rng = np.random.default_rng(42)

# ---------------------------------------------------------------------------
# 1. Trajectoire 2D du doigt : glissement sur E1 puis passage sur A1 (entre 1.2s et 1.5s)
# ---------------------------------------------------------------------------
x_t = np.linspace(0, 320, len(t))
y_t = np.where(t < 1.2, 42.0, np.where(t < 1.5, 36.0, 30.0))  # 36 mm = entre E1 et A1

# ---------------------------------------------------------------------------
# 2. Matrice capacitive 24 pads (4 × 6) + filtre MPR121 + bruit
# ---------------------------------------------------------------------------
delta_c = np.zeros((len(t), 4, 6))
for i in range(len(t)):
    dx2 = (x_t[i] - CENTRES_X) ** 2 / (2 * SIGMA_X ** 2)
    dy2 = (y_t[i] - CENTRES_Y) ** 2 / (2 * SIGMA_Y ** 2)
    # Produit extérieur -> matrice 4x6
    ideal = GAIN_C * np.exp(-dy2[:, None] - dx2[None, :])
    delta_c[i] = ideal + rng.normal(0, BRUIT_STD, size=(4, 6))

# Filtre passe-bas discret du MPR121 (1er ordre)
alpha = TS / (TAU_MPR + TS)
delta_c_filt = np.zeros_like(delta_c)
for i in range(1, len(t)):
    delta_c_filt[i] = delta_c_filt[i - 1] + alpha * (delta_c[i] - delta_c_filt[i - 1])

# Seuillage release
delta_c_filt = np.where(delta_c_filt >= SEUIL_RELEASE, delta_c_filt, 0.0)

# ---------------------------------------------------------------------------
# 3. Arbitrage corde dominante + Interpolation barycentrique
# ---------------------------------------------------------------------------
corde_active = np.full(len(t), -1, dtype=int)
pos_globale = np.zeros(len(t))
freq_libre = np.zeros(len(t))

for i in range(len(t)):
    somme_par_corde = delta_c_filt[i].sum(axis=1)
    best_corde = int(np.argmax(somme_par_corde))
    if delta_c_filt[i, best_corde].max() >= SEUIL_TOUCH:
        corde_active[i] = best_corde
        row = delta_c_filt[i, best_corde]
        if row.sum() > 0:
            pos_g = float(np.sum(np.arange(6) * row) / np.sum(row))
            pos_globale[i] = pos_g
            freq_libre[i] = F0_CORDES[best_corde] * (2.0 ** (pos_g / 5.0))

# ---------------------------------------------------------------------------
# 4. Simulation complémentaire A : Immunité au bruit (doigt sec vs humide)
# ---------------------------------------------------------------------------
c_sec = 18.0 + rng.normal(0, 2.0, len(t))
c_humide = 60.0 + rng.normal(0, 2.0, len(t))

def relay_hysteresis(sig: np.ndarray, on: float, off: float) -> np.ndarray:
    out = np.zeros_like(sig)
    state = 0.0
    for idx, val in enumerate(sig):
        if state == 0.0 and val >= on:
            state = 1.0
        elif state == 1.0 and val <= off:
            state = 0.0
        out[idx] = state
    return out

etat_sec = relay_hysteresis(c_sec, SEUIL_TOUCH, SEUIL_RELEASE)

# ---------------------------------------------------------------------------
# 5. Affichage des résultats
# ---------------------------------------------------------------------------
fig, axes = plt.subplots(3, 1, figsize=(10, 9), sharex=False)
fig.suptitle("Omnibasse — Simulation V2 (24 pads / 2 × MPR121)", fontsize=13, fontweight="bold")

# Graphique 1 : Arbitrage corde et fréquence
ax1 = axes[0]
ax1.plot(t, freq_libre, color="#2563eb", linewidth=2, label="Fréquence f(t) en Mode Libre (Hz)")
ax1.set_ylabel("Fréquence (Hz)")
ax1.set_title("1. Glissement 2D : passage de E1 (41,2 Hz) à A1 (55 Hz) avec arbitrage")
ax1.grid(True, alpha=0.3)
ax1.legend(loc="upper left")

# Graphique 2 : Signal ΔC sur la corde active vs voisine
ax2 = axes[1]
ax2.plot(t, delta_c_filt[:, 3, :].max(axis=1), label="Max ΔC Corde E1 (3)", color="#dc2626")
ax2.plot(t, delta_c_filt[:, 2, :].max(axis=1), label="Max ΔC Corde A1 (2)", color="#16a34a")
ax2.axhline(SEUIL_TOUCH, color="gray", linestyle="--", label="Seuil Touch (12)")
ax2.set_ylabel("ΔC (counts)")
ax2.set_title("2. Diaphonie entre cordes voisines (y = 36 mm entre 1.2s et 1.5s)")
ax2.grid(True, alpha=0.3)
ax2.legend(loc="upper right")

# Graphique 3 : Immunité au bruit (doigt sec)
ax3 = axes[2]
ax3.plot(t, c_sec, color="#f59e0b", alpha=0.7, label="Signal doigt sec + bruit")
ax3.plot(t, etat_sec * 20, color="#0f172a", linewidth=1.8, label="Sortie hystérésis (0 ou 20)")
ax3.axhline(SEUIL_TOUCH, color="green", linestyle=":", label="Touch (12)")
ax3.axhline(SEUIL_RELEASE, color="red", linestyle=":", label="Release (6)")
ax3.set_xlabel("Temps (s)")
ax3.set_ylabel("Counts / État")
ax3.set_title("3. Immunité au bruit avec hystérésis (doigt sec)")
ax3.grid(True, alpha=0.3)
ax3.legend(loc="upper right")

plt.tight_layout()
plt.show()
