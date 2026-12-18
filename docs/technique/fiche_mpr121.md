# Fiche technique synthétique — MPR121 (Contrôleur capacitif 12 canaux)

> **Usage dans l'Omnibasse** : 2 × MPR121 en I2C pour lire les **24 zones tactiles** (4 cordes × 6 sections).  
> Référence constructeur : NXP / Freescale **MPR121QR2** (Proximity Capacitive Touch Sensor Controller).

---

## 1. Caractéristiques électriques principales

| Paramètre | Valeur | Remarque pour l'Omnibasse |
| --- | --- | --- |
| **Alimentation (`VDD`)** | 1,71 V à 3,6 V (typique **3,3 V**) | Alimenté directement par le **3,3 V du Raspberry Pi** (ne jamais brancher sur 5 V). |
| **Interface de communication** | **I2C** jusqu'à 400 kHz (Fast-Mode) | Bus I2C-1 du Raspberry Pi (`GPIO 2` SDA, `GPIO 3` SCL). |
| **Nombre d'électrodes** | **12 canaux** par puce (`ELE0` à `ELE11`) | 2 puces = **24 canaux** au total. |
| **Plage de capacité mesurable** | ~10 pF à > 2 000 pF | Un pad cuivre/laiton de 64 × 10 mm + doigt représente quelques dizaines de pF. |
| **Résolution ADC interne** | 10 bits (0 à 1023 counts) | Valeur `Filtered Data` lue sur 2 octets par canal. |
| **Consommation** | ~29 µA en mode actif | Négligeable devant le Raspberry Pi. |

---

## 2. Adressage I2C et câblage des 24 pads

La broche `ADDR` de la puce définit son adresse I2C :

| Puce | Broche `ADDR` | Adresse I2C | Canaux utilisés | Affectation Omnibasse |
| --- | --- | --- | --- | --- |
| **MPR121 #1 (A)** | Reliée à `GND` | **`0x5A`** | `ELE0` – `ELE5` | **Corde 0** (sections 0 à 5) |
| **MPR121 #1 (A)** | Reliée à `GND` | **`0x5A`** | `ELE6` – `ELE11` | **Corde 1** (sections 0 à 5) |
| **MPR121 #2 (B)** | Reliée à `3.3V` | **`0x5B`** | `ELE0` – `ELE5` | **Corde 2** (sections 0 à 5) |
| **MPR121 #2 (B)** | Reliée à `3.3V` | **`0x5B`** | `ELE6` – `ELE11` | **Corde 3** (sections 0 à 5) |

---

## 3. Principe de mesure et registres clés

Le MPR121 mesure chaque électrode en envoyant un **courant de charge constant (`CDC`)** pendant un **temps de charge (`CDT`)**, puis mesure la tension obtenue :

$$V = \frac{I_{\text{CDC}} \cdot t_{\text{CDT}}}{C_{\text{pad}} + C_{\text{doigt}}}$$

- Quand le doigt s'approche, **$C_{\text{doigt}}$ augmente**, donc la tension **$V$ diminue**, et la valeur numérique **`Filtered Data`** **baisse**.
- Le MPR121 maintient automatiquement une **`Baseline`** (valeur de référence au repos) pour compenser la dérive lente (température, humidité).
- Le **delta capacitif** utilisé par le code (`mpr121.py` et `touch_engine.py`) est :

$$\Delta C = \text{Baseline} - \text{Filtered Data}$$

### Registres configurés dans `backend/hardware/mpr121.py`

| Registre | Adresse | Rôle |
| --- | --- | --- |
| `SOFT_RESET` | `0x80` | Réinitialisation logicielle (`0x63`). |
| `ECR` | `0x5E` | Electrode Configuration Register : active les 12 électrodes (`0x8F`). |
| `CONFIG1` | `0x5C` | Courant de charge global (`CDC`) et nombre d'échantillons. |
| `CONFIG2` | `0x5D` | Temps de charge (`CDT`, ex. 16 µs) et intervalle d'échantillonnage (`ESI`, ex. 1 ms). |
| `ELE0_T` .. `ELE11_T` | `0x41` .. `0x57` | Seuils **Touch** (défaut : `12`) et **Release** (défaut : `6`) par canal. |
| `FILTDATA_0L` | `0x04` | Données filtrées 10 bits (2 octets par canal, `0x04` à `0x1D`). |
| `BASELINE_0` | `0x1E` | Valeurs de référence au repos (1 octet par canal, `0x1E` à `0x29`). |

---

## 4. Points critiques pour la surface 4 × 6 (4,5–5 cm de large)

1. **Diaphonie entre cordes voisines** : avec des bandes larges de 9–10 mm séparées de 2 mm, un doigt peut recouvrir deux cordes. Le MPR121 mesure un $\Delta C > 0$ sur les deux cordes simultanément → le logiciel (`touch_engine.py`) arbitre en retenant la corde au **$\Delta C$ le plus fort**.
2. **Plan de masse** : une piste de masse entre les bandes (ou un plan de masse sous le PCB) limite le couplage parasite entre cordes.
3. **Calibration** : les valeurs brutes `Filtered Data` et `Baseline` sont visibles en direct dans l'onglet **Calibration** du site web (`GET /api/calibration`) pour ajuster `touch.threshold` et `touch.release`.
