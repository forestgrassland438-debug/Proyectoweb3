# -*- coding: utf-8 -*-
"""
AÑADIR FOTOGRAMAS AL ATLAS DE LA ARENA SIN TOCAR LOS QUE YA HAY      (2026-11-29)

    python tools/atlas-arena-anadir.py fuerza=Game/newpro/pociones/pocion_fuerza.png [otro=ruta ...]

Game/MAPAS/arena/objetos.png lo monta entero tools/generar-arenas.py, pero
volver a montarlo ahora cambiaría la arena: la hierba alta sale de las
plantas de trigo (Game/Objetos/Plantas/planta_trigo/3.png y 4.png), que se
rehicieron después (plantav2; las originales están en
tools/respaldo-plantas-originales). Esto solo AÑADE: pone cada dibujo nuevo
al final del último estante (o en uno nuevo debajo), crece la hoja lo que
haga falta y deja los demás fotogramas en el mismo sitio, píxel a píxel.

Si el fotograma ya está, se sustituye en su sitio cuando mide lo mismo; si
no, se avisa y no se toca nada. generar-arenas.py lleva los mismos
dibujos en su lista, así que un montaje completo los incluye también.
"""
import json
import os
import sys

from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.dirname(AQUI)
DESTINO = os.path.join(BIN, 'Game', 'MAPAS', 'arena')
AIRE = 2


def anadir(pares, png=None, js=None):
    png = png or os.path.join(DESTINO, 'objetos.png')
    js = js or os.path.join(DESTINO, 'objetos.json')
    with open(js, encoding='utf-8') as fh:
        datos = json.load(fh)
    hoja = Image.open(png).convert('RGBA')
    frames = datos['frames']
    ancho = hoja.size[0]
    cambios = []
    for nombre, ruta in pares:
        im = Image.open(ruta).convert('RGBA')
        w, h = im.size
        if nombre in frames:
            f = frames[nombre]['frame']
            if (f['w'], f['h']) != (w, h):
                raise SystemExit('%s ya está con otra medida (%dx%d, ahora %dx%d): no se toca' % (nombre, f['w'], f['h'], w, h))
            hoja.paste(Image.new('RGBA', (w, h), (0, 0, 0, 0)), (f['x'], f['y']))
            hoja.paste(im, (f['x'], f['y']))
            cambios.append('%s: sustituido en (%d, %d)' % (nombre, f['x'], f['y']))
            continue
        # El último estante: el de más abajo. Se sigue a su derecha si cabe.
        ultimo_y = max(v['frame']['y'] for v in frames.values())
        der = max(v['frame']['x'] + v['frame']['w'] for v in frames.values() if v['frame']['y'] == ultimo_y)
        if der + AIRE + w + AIRE <= ancho:
            x, y = der + AIRE, ultimo_y
        else:
            fondo = max(v['frame']['y'] + v['frame']['h'] for v in frames.values())
            x, y = AIRE, fondo + AIRE
        alto = max(hoja.size[1], y + h + AIRE)
        if alto != hoja.size[1]:
            nueva = Image.new('RGBA', (ancho, alto), (0, 0, 0, 0))
            nueva.paste(hoja, (0, 0))
            hoja = nueva
        hoja.paste(im, (x, y))
        frames[nombre] = {'frame': {'x': x, 'y': y, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
                          'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h}, 'sourceSize': {'w': w, 'h': h}}
        cambios.append('%s: en (%d, %d), %dx%d' % (nombre, x, y, w, h))
    datos['meta']['size'] = {'w': hoja.size[0], 'h': hoja.size[1]}
    hoja.save(png, optimize=True)
    with open(js, 'w', encoding='utf-8') as fh:
        json.dump(datos, fh, ensure_ascii=False, separators=(',', ':'))
    return cambios, hoja.size


def main():
    pares = []
    for arg in sys.argv[1:]:
        if '=' not in arg:
            raise SystemExit('uso: python tools/atlas-arena-anadir.py nombre=ruta.png [...]')
        nombre, ruta = arg.split('=', 1)
        if not os.path.isabs(ruta):
            ruta = os.path.join(BIN, ruta)
        pares.append((nombre, ruta))
    if not pares:
        raise SystemExit('uso: python tools/atlas-arena-anadir.py nombre=ruta.png [...]')
    cambios, tam = anadir(pares)
    for c in cambios:
        print('  ' + c)
    print('atlas: %dx%d -> %s' % (tam[0], tam[1], DESTINO))


if __name__ == '__main__':
    main()
