# Omnibasse — Simulations Simulink V2 (Modèle 24 pads / 2 × MPR121)

> **Pourquoi cette V2 ?**  
> Dans la V1 (`simulations.md`), le modèle ne simulait qu'**une seule corde** (`x(t)` de 0 à 320 mm). Or le vrai instrument (et le simulateur web) possède **24 pads (4 cordes × 6 sections)** lus par **2 puces MPR121** (`0x5A` et `0x5B`).  
> Cette V2 modélise le **comportement réel 2D** : le doigt a une position longitudinale `x(t)` (sur les 6 sections) **et** une position transversale `y(t)` (sur les 4 cordes).
>
> **À quoi sert cette simulation ? (3 objectifs OSI)**
> 1. **Régler les seuils et le filtre sur le Pi** : observer le signal bruité qui sort du MPR121 ($\Delta C$) pour ajuster les seuils (`touch = 12`, `release = 6`) et l'hystérésis dans `touch_engine.py` afin d'éviter les faux contacts ou les notes qui tremblent.
> 2. **Valider le glissement et l'arbitrage** : vérifier que lorsque le doigt glisse entre deux pads (ou déborde sur une corde voisine sur 4,5–5 cm de large), le calcul sur le Pi retrouve la bonne corde et la bonne position `pos` sans saut de note.
> 3. **Prouver la latence (< 20 ms)** : additionner les retards de la chaîne (capteur MPR121 + boucle 100 Hz du Pi + tampon audio) pour vérifier que l'instrument respecte le cahier des charges.

---

## 1. Architecture globale du modèle Simulink V2

Le modèle `omnibasse_24pads_v2.slx` se découpe en **5 sous-systèmes** en série :

```text
[1. Entrée Doigt 2D] ──► [2. Matrice Capacitive 24 pads (2×MPR121)] ──► [3. Arbitrage Corde] ──► [4. Interpolation & Hystérésis] ──► [5. Note / Fréquence + Latence]
     x(t), y(t)                 4×6 valeurs ΔC(s,k) + bruit                 string_id (0..3)           section (0..5), pos (0..1)           f(t) en Hz, retard (ms)
```

---

## 2. Paramètres à charger dans MATLAB avant de lancer Simulink

```matlab
% --- Géométrie réelle de l'Omnibasse ---
Ts = 0.01;              % Pas de temps : 10 ms (boucle hardware 100 Hz)
L_x = 320;              % Longueur utile (6 sections × 64 mm, pas = 64 mm)
pas_x = 64;             % Centre à centre entre sections (mm)
centres_x = [0 64 128 192 256 320]; % Centres des 6 sections

L_y = 48;               % Largeur totale des 4 cordes (~4,8 cm)
pas_y = 12;             % Centre à centre entre cordes (mm)
centres_y = [6 18 30 42]; % Centres des 4 cordes (G2, D2, A1, E1)

% --- Modèle du doigt et du MPR121 ---
sigma_x = 18;           % Étendue du doigt le long de la corde (mm)
sigma_y = 6;            % Étendue transversale du doigt (mm) -> touche 2 cordes si entre deux
gain_C = 45;            % Delta capacitif max (counts MPR121)
tau_mpr = 0.008;        % Constante de temps filtre MPR121 (s)
seuil_touch = 12;       % Seuil détection (config.py)
seuil_release = 6;      % Seuil relâchement (config.py)
bruit_std = 1.5;        % Bruit thermique/capacitif (counts)

% --- Audio & Latence ---
f0_cordes = [98.00, 73.42, 55.00, 41.203]; % G2, D2, A1, E1 (Hz)
t_buffer = 512 / 44100; % 11,61 ms (audio_engine.py)
```

---

## 3. Détail des 5 sous-systèmes Simulink

### Bloc 1 : Entrée Doigt 2D (`x(t)`, `y(t)`)
Au lieu d'une seule rampe `x(t)`, on définit deux signaux :
- **`x(t)`** (`Ramp` ou `Signal Builder`) : glissement le long des 6 sections, par exemple de `0` à `320 mm` en `2 s`.
- **`y(t)`** (`Constant` ou `Step`) : position sur les cordes, par exemple `y = 42 mm` (corde E1), ou un saut de `42 mm` à `30 mm` (changement de corde), ou `36 mm` (entre deux cordes pour tester l'arbitrage).

### Bloc 2 : Matrice Capacitive 24 pads (`2 × MPR121`)
C'est le cœur de la V2. Pour chacun des 24 pads `(s, k)` avec `s ∈ {1..4}` (corde) et `k ∈ {1..6}` (section), le delta capacitif idéal est une gaussienne 2D :

$$\Delta C_{s,k}(t) = G_C \cdot \exp\left(-\frac{(x(t) - x_k)^2}{2\sigma_x^2} - \frac{(y(t) - y_s)^2}{2\sigma_y^2}\right)$$

Dans Simulink, on utilise un bloc **`MATLAB Function`** :
1. Calcule la matrice `4×6` des $\Delta C_{s,k}$.
2. Ajoute le bruit (`bruit_std * randn(4,6)`).
3. Passe chaque canal dans un filtre passe-bas discret `1 / (tau_mpr * s + 1)` (discrétisé à `Ts = 0.01 s`) pour reproduire le temps de réponse du MPR121.
4. Applique le seuillage : tout pad sous `seuil_release` est mis à `0`.

### Bloc 3 : Arbitrage de la corde dominante
Comme dans `backend/touch_engine.py`, si le doigt déborde sur deux cordes voisines, on ne doit pas jouer deux cordes par erreur :
- Pour chaque corde `s` (1 à 4), on calcule l'énergie totale $\sum_{k=1}^{6} \Delta C_{s,k}$ (ou le max).
- On sélectionne l'indice `string_id` de la corde qui a la **plus grande valeur** (à condition qu'elle dépasse `seuil_touch`).

### Bloc 4 : Interpolation barycentrique & Hystérésis
Sur les 6 valeurs de la corde retenue `C_row = ΔC(string_id, 1:6)` :
- **Section active** : indice du pad le plus fort (`argmax`), avec hystérésis (on ne change de section que si le nouveau pad dépasse l'ancien d'une marge `hysteresis`).
- **Position continue `pos`** : barycentre pondéré des 6 pads (identique à `_interpolate_pos` dans `touch_engine.py`) :
  $$\text{pos}_{\text{global}} = \frac{\sum_{k=0}^{5} k \cdot C_k}{\sum_{k=0}^{5} C_k}$$

### Bloc 5 : Synthèse de fréquence & Budget de latence
- **Mode Libre** : $f(t) = f_0(\text{string\_id}) \cdot 2^{\text{pos}_{\text{global}} / 5}$ (glissement continu type basse fretless).
- **Mode Notes** : quantification sur la gamme pentatonique mineure `[0, 3, 5, 7, 10, 12]` demi-tons.
- **Latence** : bloc `Transport Delay` de `Ts + t_buffer` ($\approx 21,6\text{ ms}$ en Python `blocksize=512`, ou $< 15\text{ ms}$ en réduisant `blocksize=128`).

---

## 5. Simulations Simulink complémentaires (pour le dossier OSI)

En plus du modèle principal 24 pads, ces 3 simulations rapides permettent de justifier les choix matériels et logiciels devant le jury :

### A. Immunité au bruit (doigt sec vs doigt humide)
- **Blocs Simulink** : `Constant` ($\Delta C_{\text{sec}} = 18$, $\Delta C_{\text{humide}} = 60$) + `Band-Limited White Noise` (`bruit_std`) → `Relay` (`Switch on = 12`, `Switch off = 6`) → `Scope`.
- **But** : montrer que l'hystérésis (`12` / `6`) supprime les rebonds et faux déclenchements même avec du bruit ou un doigt sec.

### B. Modèle physique du pad capacitif (charge RC du MPR121)
- **Blocs Simulink** : `Step` (courant constant `CDC`) → `Integrator` ($1 / (C_{\text{pad}} + C_{\text{doigt}})$) → `Scope`.
- **But** : tracer $V(t)$ pour montrer que lorsque le doigt approche ($C_{\text{doigt}}$ augmente), la tension atteinte pendant le temps de charge `CDT` diminue, ce qui explique la baisse de `Filtered Data`.

### C. Filtre passe-bas audio (Potentiomètre Filtre)
- **Blocs Simulink** : `Chirp Signal` (balayage 50 Hz → 10 kHz) → `Transfer Fcn` (Butterworth ordre 2 avec $f_c$ variable de `200 Hz` à `8000 Hz`) → `Scope` / `Spectrum Analyzer`.
- **But** : visualiser la coupure des harmoniques aiguës selon la position du potentiomètre Filtre (identique à `audio_engine.py`).

