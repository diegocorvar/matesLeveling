"""Evoluciones: suben a saltos, como quien toma impulso, y se abren en un acorde."""

from .synth import adsr, band, bass, bell, crush, echo, hz, lead, line, mix, moving_noise, pad, pulse, reverb, sweep, vibrato
from .chests import knock


def evolve_s2(rng):
    """Etapa 1 → 2: seis peldaños con ritmo y un sol mayor luminoso."""
    t = 1.65
    steps = ('G4', 'B4', 'D5', 'A4', 'C#5', 'E5')
    layers = [(i * 0.105, 0.5, lead(n, 0.095, high=4000)) for i, n in enumerate(steps)]
    layers += [(i * 0.105, 0.35, lead(n, 0.095, 0.5, 2200)) for i, n in enumerate(steps)]
    layers += [(0, 0.55, bass('G2', 0.3)), (0.315, 0.55, bass('A2', 0.3))]
    rise = sweep(0.62, (0, 500), (0.62, 2600))
    layers += [(0.02, 0.3, moving_noise(rng, rise, 600) * line(0.62, (0, 0), (0.55, 1), (0.62, 0)))]
    at = 0.65
    layers += [(at, 0.6, bass('G2', 0.9, 0.6)), (at, 0.5, knock(rng, 0.16, 140, 0.04)), (at, 0.55, pad(('B4', 'D5', 'G5'), 0.98, 0.01, 0.6)),
               (at, 0.5, lead('B5', 0.9, high=3400, release=0.55))]
    layers += [(at + 0.05 + i * 0.08, 0.24, bell(n, 0.6)) for i, n in enumerate(('D5', 'G5', 'B5', 'D6'))]
    return reverb(crush(mix(t, *layers), 7, 20000, 0.25), rng, 0.4, 0.2)


def evolve_s3(rng):
    """Etapa 2 → 3: más lenta y grave, de menor a mayor, con remate de campanas."""
    t = 2.38
    layers = []
    chords = ((0, 'E2', ('E4', 'G4', 'B4')), (0.36, 'C2', ('E4', 'G4', 'C5')), (0.72, 'D2', ('F#4', 'A4', 'D5')))
    for at, root, notes in chords:
        layers += [(at, 0.65, bass(root, 0.35, 0.05)), (at, 0.45, bass(root[0] + '3', 0.33)), (at, 0.7, knock(rng, 0.2, 100, 0.05)),
                   (at, 0.5, pad(notes, 0.38, 0.02, 0.08))]
        layers += [(at + i * 0.115, 0.4, lead(n[:-1] + str(int(n[-1]) + 1), 0.11, high=3600)) for i, n in enumerate(notes)]
    swell = vibrato(sweep(0.3, (0, hz('D4')), (0.3, hz('G4'))), 14, 0.4)
    layers += [(0.8, 0.35, band(pulse(swell, 0.3, 0.5), high=1800) * line(0.3, (0, 0), (0.28, 1), (0.3, 0)))]
    at = 1.1
    layers += [(at, 0.68, bass('G2', 1.2, 0.85)), (at, 0.45, bass('D3', 1.2, 0.85)), (at, 1, knock(rng, 0.3, 82, 0.08)),
               (at, 0.65, pad(('G4', 'B4', 'D5', 'G5'), 1.25, 0.01, 0.9)),
               (at, 0.42, lead('D5', 1.15, high=3200, release=0.8)), (at, 0.42, lead('G5', 1.15, high=3200, release=0.8)),
               (at + 0.18, 0.4, lead('B5', 0.98, high=3000, release=0.7))]
    layers += [(at + 0.1 + i * 0.11, 0.22, bell(n, 0.7, 0.2)) for i, n in enumerate(('G5', 'B5', 'D6', 'G6', 'D6'))]
    return reverb(crush(mix(t, *layers), 8, 22000, 0.15), rng, 0.55, 0.26)


SOUNDS = {f.__name__: f for f in (evolve_s2, evolve_s3)}
