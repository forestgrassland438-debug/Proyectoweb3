#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
EL MONTE DE LOS MAPAS DE FUERA: dónde va cada mata                (2026-11-28)
=============================================================================

"El monte de GameScene, el que se mueve si paso sobre él, lo deberían tener
los nuevos mapas y los viejos."

gf-monte.js dibuja y mueve las matas (las mismas que en el pueblo, con la
paleta de cada mapa). Aquí se decide DÓNDE, con las reglas de
tools/generar-monte.py, y se escribe Maps/monte_<zona>.json para los seis
mapas de las salidas del salvaje y los siete del este:

  · solo sobre el suelo de campo del mapa (la casilla 86 del tileset, la que
    GS.componer pone en todo lo que no es camino, plaza, orilla ni agua) y con
    campo en las tres casillas de alrededor;
  · lejos de todo: de cada choque del mapa (troncos, casas, agua, roca,
    grietas) con margen, del pie de cada árbol, de cada objeto, de las salidas,
    de los puntos de aparición, de los carteles, de los remolinos, de la lava,
    de los NPC de gf-npcs.js y de lo que la escena despeja para lo suyo;
  · en MATORRALES de 5 a 10 matas, separados entre sí; menos en los mapas
    pelados (desierto, glaciar, caverna, volcán).

Determinista (una semilla por mapa).

    python tools/generar-monte-zonas.py [zona ...]
=============================================================================
"""
import io
import json
import math
import os
import random
import re
import sys
import zlib

BIN = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION = '20261128a'

CAMPO = 86
MATAS_2X2 = {2165, 2166, 2255, 2256, 2167, 2168, 2257, 2258}   # GS.MATAS_2X2: también es campo
RADIO_CAMPO = 3            # casillas alrededor que tienen que ser campo
MIN_CAMPO = 0.92
MARGEN_CHOQUE = 26         # px de aire alrededor de cada choque
PIE_ARBOL = (62, 38)       # semiejes (px) libres alrededor del pie de un árbol
RADIO_OBJETO = 46
SEP_MONTES = 330
RADIO_MONTE = 78
SEP_MATAS = 20

# Matorrales por mapa (el pueblo tiene 46 en un mapa de 5000 px).
MONTES = {
    'cementerio': 34, 'desierto': 22, 'tundra': 30, 'glaciar': 16, 'caverna': 18, 'pradera': 50,
    'puerto': 34, 'pantano': 46, 'aldor': 40, 'colinas': 48, 'selva': 50, 'volcan': 14, 'hongos': 36,
}
ESCENAS = {
    'cementerio': 'CementerioScene', 'desierto': 'DesiertoScene', 'tundra': 'TundraScene',
    'glaciar': 'GlaciarScene', 'caverna': 'CavernaScene', 'pradera': 'PraderaScene',
    'puerto': 'PuertoScene', 'pantano': 'PantanoScene', 'aldor': 'AldorScene', 'colinas': 'ColinasScene',
    'selva': 'SelvaScene', 'volcan': 'VolcanScene', 'hongos': 'HongosScene',
}


def npcs_por_escena():
    """{Escena: [(x, y, radio)]} leído de gf-npcs.js."""
    txt = io.open(os.path.join(BIN, 'gf-npcs.js'), encoding='utf-8').read()
    out = {}
    trozos = re.split(r'\n\s*(\w+Scene)\s*:\s*\[', txt)
    for i in range(1, len(trozos) - 1, 2):
        escena, cuerpo = trozos[i], trozos[i + 1]
        lista = []
        for m in re.finditer(r'x:\s*(\d+),\s*y:\s*(\d+)([^}]*)', cuerpo):
            r = re.search(r'radio:\s*(\d+)', m.group(3))
            lista.append((int(m.group(1)), int(m.group(2)), int(r.group(1)) if r else 0))
        out[escena] = lista
    return out


def despejes():
    """Lo que ZonasScenes despeja para lo suyo (la casa de la bruja)."""
    txt = io.open(os.path.join(BIN, 'Scenes', 'ZonasScenes.js'), encoding='utf-8').read()
    m = re.search(r'const CASA_BRUJA\s*=\s*\{\s*x:\s*(\d+),\s*y:\s*(\d+)', txt)
    if not m:
        return {}
    x, y = int(m.group(1)), int(m.group(2))
    return {'cementerio': [(x - 180, y - 250, x + 180, y + 30)]}


def generar(zona, npcs, desp):
    ruta = os.path.join(BIN, 'Maps', zona + '.json')
    mapa = json.load(io.open(ruta, encoding='utf-8'))
    N, T = mapa['width'], mapa['tilewidth']
    W = N * T
    capas = {c['name']: c for c in mapa['layers']}
    datos = capas['suelo']['data']
    campo = [[(datos[y * N + x] == CAMPO or datos[y * N + x] in MATAS_2X2) for x in range(N)] for y in range(N)]
    # La lava (capa de casillas del volcán): ni campo ni cerca.
    if 'lava' in capas and capas['lava'].get('type') == 'tilelayer':
        lava = capas['lava']['data']
        for y in range(N):
            for x in range(N):
                if lava[y * N + x]:
                    for dy in range(-3, 4):
                        for dx in range(-3, 4):
                            if 0 <= x + dx < N and 0 <= y + dy < N:
                                campo[y + dy][x + dx] = False

    def objetos(nombre):
        c = capas.get(nombre)
        return c['objects'] if c and c.get('type') == 'objectgroup' else []

    rects = []
    for o in objetos('colisiones'):
        rects.append((o['x'] - MARGEN_CHOQUE, o['y'] - MARGEN_CHOQUE,
                      o['x'] + o['width'] + MARGEN_CHOQUE, o['y'] + o['height'] + MARGEN_CHOQUE))
    for o in objetos('salidas'):
        rects.append((o['x'] - 90, o['y'] - 90, o['x'] + o['width'] + 90, o['y'] + o['height'] + 90))
    for (x0, y0, x1, y1) in desp.get(zona, []):
        rects.append((x0 - 30, y0 - 30, x1 + 30, y1 + 30))
    puntos = []                                   # (x, y, rx, ry)
    for o in objetos('arboles'):
        puntos.append((o['x'], o['y'], PIE_ARBOL[0], PIE_ARBOL[1]))
    for o in objetos('objetos'):
        puntos.append((o['x'], o['y'], RADIO_OBJETO, RADIO_OBJETO * 0.75))
    for o in objetos('aparicion'):
        puntos.append((o['x'], o['y'], 160, 120))
    for o in objetos('carteles'):
        puntos.append((o['x'], o['y'], 70, 50))
    for o in objetos('remolinos'):
        puntos.append((o['x'], o['y'], 150, 110))
    for (x, y, r) in npcs.get(ESCENAS[zona], []):
        puntos.append((x, y, r + 70, r * 0.7 + 50))

    def libre(px, py):
        if px < 64 or py < 64 or px > W - 64 or py > W - 64:
            return False
        for (a, b, c, d) in rects:
            if a <= px <= c and b <= py <= d:
                return False
        for (x, y, rx, ry) in puntos:
            if ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 < 1.0:
                return False
        cx, cy = int(px // T), int(py // T)
        tot = bien = 0
        for dy in range(-RADIO_CAMPO, RADIO_CAMPO + 1):
            for dx in range(-RADIO_CAMPO, RADIO_CAMPO + 1):
                x, y = cx + dx, cy + dy
                tot += 1
                if 0 <= x < N and 0 <= y < N and campo[y][x]:
                    bien += 1
        return bien >= tot * MIN_CAMPO

    rnd = random.Random(zlib.crc32(('monte:' + zona).encode('utf-8')))
    candidatos = [(x * T + 8, y * T + 8) for y in range(0, N, 2) for x in range(0, N, 2)]
    rnd.shuffle(candidatos)
    centros = []
    for (x, y) in candidatos:
        if len(centros) >= MONTES[zona]:
            break
        if any((x - a) ** 2 + (y - b) ** 2 < SEP_MONTES ** 2 for a, b in centros):
            continue
        if libre(x, y):
            centros.append((x, y))
    matas = []
    for (cx, cy) in centros:
        cuantas = rnd.randint(5, 10)
        puestas = []
        intentos = 0
        while len(puestas) < cuantas and intentos < 200:
            intentos += 1
            a = rnd.random() * math.tau
            r = RADIO_MONTE * math.sqrt(rnd.random()) * (0.55 + 0.45 * rnd.random())
            x, y = cx + math.cos(a) * r, cy + math.sin(a) * r * 0.7
            if any((x - a2) ** 2 + (y - b2) ** 2 < SEP_MATAS ** 2 for a2, b2, _, _ in puestas):
                continue
            if not libre(x, y):
                continue
            puestas.append((round(x), round(y), rnd.randint(0, 3), round(0.85 + rnd.random() * 0.35, 2)))
        matas.extend(puestas)
    matas.sort(key=lambda m: (m[1], m[0]))
    out = {
        'version': VERSION,
        'nota': 'Lo escribe tools/generar-monte-zonas.py. Cada mata: [x, y (la base), variante 0-3, escala].',
        'zona': zona,
        'matorrales': len(centros),
        'matas': [list(m) for m in matas],
    }
    salida = os.path.join(BIN, 'Maps', 'monte_%s.json' % zona)
    io.open(salida, 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
    return len(centros), len(matas), salida


def main():
    zonas = [a for a in sys.argv[1:] if not a.startswith('--')] or list(MONTES)
    npcs = npcs_por_escena()
    desp = despejes()
    for z in zonas:
        n, m, salida = generar(z, npcs, desp)
        print('%-11s matorrales %2d  matas %3d  -> %s' % (z, n, m, os.path.relpath(salida, BIN)))


if __name__ == '__main__':
    main()
