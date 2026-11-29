# -*- coding: utf-8 -*-
"""
=============================================================================
LOS ÁRBOLES DE GAMESCENE Y DE LOS MAPAS DE ANTES, CON EL MOTOR      (2026-11-28)
=============================================================================

"Los árboles de GameScene y de los mapas que no son los 7 nuevos no tienen las
mismas texturas que me gustan de los 7 nuevos."

Los dibuja el mismo motor (tools/gf_motor_arboles.py: copa de racimos en
relieve con su textura de hojitas, tronco con vetas, raíces y nudos), cada
especie con SU forma y SU color (seis árboles secos y siete coníferas, y no se
parecen entre sí). Ningún PNG original se toca:

  GameScene   Game/MAPAS/pueblo/arboles/   arbol_seco, pino, arbusto y sus
              tres tocones. Tiled los estira al tamaño de su objeto
              (192x256, 170x254, 111x145): cada dibujo se recorta a ESA
              proporción para que salgan a ~1.28 sin deformarse, y el tocón,
              que hereda la escala del árbol (showTreeStump), con el mismo
              píxel. El tronco queda donde estaba el del dibujo viejo.
  salvaje     Game/MAPAS/salvaje/arboles/  (los nombres de siempre: el mapa
              no cambia). La pradera usa seis de ellos.
  cementerio, desierto, tundra, glaciar, caverna: los suyos.

Lienzo del motor (160 x 200, el pie abajo en el centro): los mapas lo ponen a
1.3, como en los siete mapas nuevos (208 x 260, la altura de GameScene).

    python tools/gf_arboles_antiguos.py --instalar          escribe todos
    python tools/gf_arboles_antiguos.py <hoja.png> [nombres] hoja de contacto
=============================================================================
"""
import math
import os
import sys

import numpy as np
from PIL import Image

import gf_motor_arboles as M
from gf_motor_arboles import (W, H, PIE, XX, YY, Lienzo, P, tronco, rama, trazo, ramas_secas, copa, pisos,
                              fronda, sombrero, pie_seta, colgantes, fondo_de, ruido, _curva, _cilindro)

BIN = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

ANTIGUOS = {}


def especie(f):
    ANTIGUOS[f.__name__] = f
    return f


# ===========================================================================
# PIEZAS NUEVAS: nieve, carámbanos, marcas de abedul, abanicos, tocones
# ===========================================================================
def nieve_encima(L, mascara, mat, grueso=2, valor=0.5):
    """La nieve que se posa: los `grueso` (o uno más) píxeles de arriba de cada
    trozo de la máscara; más clara a la izquierda, donde da la luz."""
    rng = L.rng
    m = mascara.copy()
    arriba = np.zeros_like(m)
    arriba[1:] = m[:-1]
    borde = m & ~arriba
    g = grueso + np.floor(ruido(rng, 4.0)[0] * 2.0).astype(int)
    capa = borde.copy()
    cur = borde.copy()
    for k in range(1, grueso + 2):
        sig = np.zeros_like(cur)
        sig[1:] = cur[:-1]
        cur = sig & m
        capa |= cur & (k < g)[None, :]
    cx = np.where(m.any(0))[0]
    mid = (cx.min() + cx.max()) / 2.0 if len(cx) else W / 2.0
    v = valor + 0.25 * borde - 0.2 * (XX - mid) / 40.0
    L.pon(capa, mat, v)
    return capa


def carambanos(L, mat, mascara, n, largo=(4, 10), y_rango=None):
    """Carámbanos colgando del borde de abajo de la máscara: cuñas de 2 px que
    acaban en 1, sin tapar nada de lo ya pintado."""
    rng = L.rng
    abajo = np.zeros_like(mascara)
    abajo[:-1] = mascara[1:]
    borde = mascara & ~abajo
    if y_rango is not None:
        borde &= (YY >= y_rango[0]) & (YY <= y_rango[1])
    ys, xs = np.nonzero(borde)
    if not len(xs):
        return
    elegidos = rng.sample(range(len(xs)), min(n, len(xs)))
    usados = []
    for i in elegidos:
        x, y = int(xs[i]), int(ys[i])
        if any(abs(x - u) < 3 for u in usados):
            continue
        usados.append(x)
        largo_ = rng.uniform(*largo)
        for k in range(int(largo_)):
            yy = y + 1 + k
            if yy >= PIE - 1:
                break
            ancho = 2 if k < largo_ * 0.5 else 1
            for dx in range(ancho):
                xx = x + dx
                if 2 <= xx < W - 2 and L.mat[yy, xx] < 0:
                    L.mat[yy, xx] = mat
                    L.val[yy, xx] = 0.55 - 0.8 * k / largo_ + (0.35 if dx == 0 else -0.25)
                    L.emite[yy, xx] = False


def marcas_abedul(L, mat, mascara, n, y0, y1):
    """Las marcas negras del abedul: rayas cortas que entran desde un lado."""
    rng = L.rng
    for _ in range(n):
        y = int(rng.uniform(y0, y1))
        fila = np.nonzero(mascara[y])[0]
        if len(fila) < 4:
            continue
        a, b = int(fila.min()), int(fila.max())
        largo = rng.randint(2, max(2, (b - a) * 2 // 3))
        xs = range(a, a + largo) if rng.random() < 0.55 else range(b - largo + 1, b + 1)
        alto = 1 if rng.random() < 0.6 else 2
        for yy in range(y, min(PIE - 2, y + alto)):
            for x in xs:
                if mascara[yy, x]:
                    L.mat[yy, x] = mat
                    L.val[yy, x] = -0.15 + 0.35 * rng.random() - 0.3 * (x > (a + b) / 2.0)
                    L.emite[yy, x] = False


def abanico(L, mat, cx, cy, ang, R, apertura, pliegues=11, tallo=8.0, sombra=0.0):
    """Una hoja de palmera de abanico: el peciolo y un sector plisado (caras
    claras y oscuras alternas) cuyo borde se abre en dedos con punta."""
    bx, by = cx + math.cos(ang) * tallo, cy + math.sin(ang) * tallo
    rama(L, mat, cx, cy, bx, by, 1.5, 1.1, sombra=sombra + 0.1)
    dx, dy = XX - bx, YY - by
    d = np.hypot(dx, dy)
    a = (np.arctan2(dy, dx) - ang + math.pi) % (2 * math.pi) - math.pi
    dentro = (np.abs(a) <= apertura) & (d <= R) & (d >= 0.8)
    k = (a / apertura + 1.0) / 2.0 * pliegues
    frac = k % 1.0
    hueco = (d > R * 0.58) & ((frac < 0.13) | (frac > 0.87))
    punta = d <= R * (0.78 + 0.22 * np.sin(np.pi * frac))
    m = dentro & ~hueco & punta & (XX >= 2) & (XX <= W - 3) & (YY >= 2)
    cara = np.where((np.floor(k) % 2) == 0, 0.32, -0.18)
    v = cara + 0.25 * (1 - d / R) - sombra - 0.25 * (math.sin(ang) > 0.25)
    L.pon(m, mat, v)
    return m


def tocon(L, cor, cara_mat, alto, r, raices=2, ensanche=1.6):
    """El tocón de un árbol talado: su tronco cortado a `alto` px del suelo con
    la cara del corte (los anillos) a la vista."""
    tronco(L, cor, [(80, PIE), (80, PIE - alto)], [r, r * 0.96], raices=raices, ensanche=ensanche,
           alto_raiz=min(alto - 3, 9), nudos=0)
    cy = PIE - alto
    ry = max(2.2, r * 0.42)
    cara = np.hypot((XX - 80) / (r * 0.98), (YY - cy) / ry) <= 1.0
    d = np.hypot((XX - 80) / r, (YY - cy) / ry)
    anillo = np.sin(d * 11.0) > 0.45
    v = 0.5 - 0.3 * d + np.where(anillo, -0.3, 0.0) - 0.25 * (XX - 80) / r
    L.pon(cara, cara_mat, v)


# ===========================================================================
# GAMESCENE (las texturas que estira Tiled; ver RECORTE)
# ===========================================================================
@especie
def pueblo_arbol_seco(L):
    """El árbol seco del pueblo: tronco grueso y cálido que se abre en raíces,
    copa ancha en V de ramas que suben y se parten."""
    cor = L.material(P(0.07, 0.36, 0.50, 0.12, 0.66, giro=0.012))
    rng = L.rng
    tronco(L, cor, [(80, PIE), (79, 172), (80, 146), (80, 124)], [10.5, 8.8, 7.6, 6.6], raices=4, ensanche=1.9,
           alto_raiz=18, vetas=1.4, nudos=2)
    rama(L, cor, 80, 130, 52, 96, 5.4, 3.6)
    rama(L, cor, 80, 128, 108, 94, 5.4, 3.6)
    ramas_secas(L, cor, 52, 96, -2.15, 22, 3.6, 3, rng, abre=0.5)
    ramas_secas(L, cor, 108, 94, -0.95, 22, 3.6, 3, rng, abre=0.5)
    ramas_secas(L, cor, 80, 124, -1.55, 26, 4.4, 3, rng, abre=0.42)
    ramas_secas(L, cor, 66, 112, -2.75, 16, 2.6, 2, rng, abre=0.6)
    ramas_secas(L, cor, 94, 110, -0.40, 16, 2.6, 2, rng, abre=0.6)


@especie
def pueblo_pino(L):
    """El pino del pueblo: conífera llena, verde hondo, pisos que se tapan unos
    a otros y el tronco asomando solo al pie."""
    cor = L.material(P(0.06, 0.42, 0.54, 0.12, 0.56, giro=0.012))
    hoj = L.material(P(0.37, 0.55, 0.72, 0.09, 0.62, giro=-0.035))
    tronco(L, cor, [(80, PIE), (80, 164), (80, 40)], [6.4, 5.6, 2.4], raices=2, ensanche=1.6, alto_raiz=10)
    pisos(L, hoj, 80, 8, 174, 60, 6, dedo=9.0, caida=10.0, grosor=1.35)


@especie
def pueblo_arbusto(L):
    """El arbolito del pueblo (el que se tala): tronco corto y una copa
    redonda que acaba en punta, verde vivo."""
    cor = L.material(P(0.07, 0.40, 0.52, 0.13, 0.62, giro=0.012))
    hoj = L.material(P(0.28, 0.55, 0.74, 0.12, 0.74, giro=-0.03))
    tronco(L, cor, [(80, PIE), (80, 186), (80, 178)], [5.0, 4.3, 3.8], raices=2, ensanche=1.6, alto_raiz=7,
           sombra_copa=174)
    copa(L, hoj, [(80, 152, 30, 24), (80, 128, 21, 18), (80, 111, 10, 10)], r=11.5, hoja=2.6, hondo_hasta=176)


@especie
def pueblo_tronco_arbol_seco(L):
    cor = L.material(P(0.07, 0.36, 0.50, 0.12, 0.66, giro=0.012))
    cara = L.material(P(0.09, 0.38, 0.50, 0.36, 0.86, giro=0.0))
    tocon(L, cor, cara, 20, 10.5, raices=4, ensanche=1.9)


@especie
def pueblo_tronco_pino(L):
    cor = L.material(P(0.06, 0.42, 0.54, 0.12, 0.56, giro=0.012))
    cara = L.material(P(0.10, 0.36, 0.48, 0.38, 0.88, giro=0.0))
    tocon(L, cor, cara, 16, 6.6, raices=2, ensanche=1.6)


@especie
def pueblo_tronco_arbusto(L):
    cor = L.material(P(0.07, 0.40, 0.52, 0.13, 0.62, giro=0.012))
    cara = L.material(P(0.10, 0.36, 0.48, 0.38, 0.88, giro=0.0))
    tocon(L, cor, cara, 12, 5.4, raices=2, ensanche=1.6)


# ===========================================================================
# EL MAPA SALVAJE (y la pradera, que usa seis de estos)
# ===========================================================================
@especie
def abedul(L):
    """Abedul: tronco fino y BLANCO con sus marcas negras, que se ve entre una
    copa alta y suelta de hoja menuda verde claro."""
    cor = L.material(P(0.11, 0.03, 0.09, 0.46, 0.98, giro=0.0))
    neg = L.material(P(0.08, 0.10, 0.18, 0.06, 0.32, giro=0.0))
    hoj = L.material(P(0.23, 0.50, 0.70, 0.18, 0.86, giro=-0.03))
    t = tronco(L, cor, [(80, PIE), (79, 160), (82, 112), (80, 52)], [5.6, 4.9, 4.0, 2.4], raices=2, ensanche=1.5,
               alto_raiz=9, vetas=0.25, liso=True)
    rama(L, cor, 81, 128, 58, 98, 2.4, 1.3)
    rama(L, cor, 81, 116, 104, 88, 2.4, 1.3)
    rama(L, cor, 81, 96, 64, 70, 2.0, 1.1)
    marcas_abedul(L, neg, t, 30, 56, PIE - 8)
    copa(L, hoj, [(80, 60, 28, 28), (56, 96, 18, 16), (106, 88, 18, 16), (82, 28, 15, 13)],
         r=12, sep=1.25, hoja=2.4, paso_hoja=4.0, hondo=False, marco=(80, 72, 46, 52))


@especie
def abeto(L):
    """Abeto: aguja alta y estrecha, verde azulado oscuro, ocho pisos apretados
    con los dedos colgando."""
    cor = L.material(P(0.06, 0.34, 0.45, 0.10, 0.48, giro=0.01))
    hoj = L.material(P(0.45, 0.42, 0.60, 0.08, 0.56, giro=-0.04))
    tronco(L, cor, [(80, PIE), (80, 172), (80, 30)], [6.0, 5.2, 2.0], raices=2, ensanche=1.5, alto_raiz=10)
    pisos(L, hoj, 80, 4, 180, 50, 8, dedo=7.0, caida=8.0, grosor=1.4, curva_ancho=1.0)


@especie
def pino(L):
    """Pino silvestre: tronco rojizo y alto que se ve entre pisos anchos y
    separados, verde amarillento."""
    cor = L.material(P(0.04, 0.55, 0.68, 0.16, 0.72, giro=0.015))
    hoj = L.material(P(0.27, 0.45, 0.62, 0.12, 0.64, giro=-0.03))
    tronco(L, cor, [(80, PIE), (81, 150), (79, 90), (80, 36)], [6.2, 5.2, 4.0, 2.2], raices=2, ensanche=1.5,
           alto_raiz=10, vetas=1.3)
    pisos(L, hoj, 80, 24, 150, 60, 5, dedo=11.0, caida=11.0, grosor=0.72, curva_ancho=0.7)


@especie
def arbol_ancestral(L):
    """Árbol ancestral: tronco enorme con un hueco oscuro, raíces gruesas,
    musgo en la corteza y colgando de una copa ancha y vieja."""
    cor = L.material(P(0.08, 0.28, 0.40, 0.10, 0.56, giro=0.01))
    mus = L.material(P(0.22, 0.45, 0.62, 0.16, 0.70, giro=-0.02))
    hoj = L.material(P(0.30, 0.50, 0.68, 0.10, 0.62))
    rng = L.rng
    t = tronco(L, cor, [(80, PIE), (78, 168), (81, 136), (80, 116)], [14.0, 12.0, 10.5, 9.5], raices=5,
               ensanche=1.85, alto_raiz=20, vetas=1.6, nudos=3, sombra_copa=108)
    hueco = np.hypot((XX - 77) / 5.6, (YY - 158) / 10.5) <= 1.0
    labio = (np.hypot((XX - 77) / 7.4, (YY - 158) / 12.5) <= 1.0) & ~hueco
    L.oscurece(labio & (XX < 77), -0.35)
    L.oscurece(hueco, 1.5)
    musgo = t & (ruido(rng, 3.0, 4.0) > 0.64) & (YY < 150) & ~hueco & ~labio
    L.pon(musgo, mus, 0.1 + 0.4 * _cilindro(np.clip((XX - 80) / 13.0, -1, 1)))
    rama(L, cor, 80, 122, 42, 100, 6.0, 3.6, sombra=0.45)
    rama(L, cor, 80, 120, 120, 98, 6.0, 3.6, sombra=0.45)
    c = copa(L, hoj, [(80, 78, 64, 40), (38, 102, 24, 14), (122, 100, 24, 14)], r=22, hondo_hasta=114)
    xs = [x + rng.uniform(-3, 3) for x in range(26, 140, 10) if rng.random() < 0.6]
    colgantes(L, mus, xs, fondo_de(c), largo=(8, 26), ancho=2, valor=0.05)


@especie
def arbol_seco(L):
    """Árbol seco del bosque: gris pardo, tronco en S y la copa de ramas
    torcidas cargada a la izquierda."""
    cor = L.material(P(0.08, 0.12, 0.20, 0.12, 0.62, giro=0.0))
    rng = L.rng
    tronco(L, cor, [(80, PIE), (76, 168), (84, 140), (78, 114), (82, 98)], [9.0, 7.4, 6.2, 5.0, 4.2], raices=3,
           ensanche=1.8, alto_raiz=14, vetas=1.6, nudos=2)
    ramas_secas(L, cor, 78, 116, -2.55, 30, 4.0, 3, rng, abre=0.6)
    ramas_secas(L, cor, 82, 104, -0.62, 26, 3.6, 3, rng, abre=0.6)
    ramas_secas(L, cor, 82, 98, -1.75, 24, 3.4, 3, rng, abre=0.5)
    ramas_secas(L, cor, 79, 136, -2.9, 18, 2.6, 2, rng, abre=0.5)


@especie
def cerezo(L):
    """Cerezo en flor: tronco corto y oscuro con sus rayas, brazos abiertos y
    una nube redonda de flor rosa con la hoja asomando."""
    cor = L.material(P(0.99, 0.22, 0.32, 0.10, 0.52, giro=0.02))
    ver = L.material(P(0.30, 0.40, 0.56, 0.12, 0.56))
    flo = L.material(P(0.945, 0.28, 0.46, 0.50, 1.0, giro=0.025))
    rng = L.rng
    t = tronco(L, cor, [(80, PIE), (81, 170), (80, 148)], [8.0, 6.8, 6.0], raices=3, ensanche=1.7, alto_raiz=12,
               vetas=0.5, sombra_copa=128)
    rayas = t & ((YY % 7) < 1.1) & (ruido(rng, 2.0, 1.0) > 0.35)
    L.oscurece(rayas, 0.45)
    for (bx, by, ra) in ((40, 112, 4.4), (120, 108, 4.4), (66, 96, 3.6), (98, 94, 3.6)):
        trazo(L, cor, _curva((80, 152), ((80 + bx) / 2.0, 140), (bx, by), 8), ra, ra * 0.5, sombra=0.25)
    masas = [(80, 86, 60, 38), (36, 110, 22, 14), (124, 106, 22, 14)]
    marco = (80, 88, 66, 40)
    copa(L, ver, masas, r=15, hondo=True, hondo_hasta=116, marco=marco, base_val=-0.15)
    copa(L, flo, masas, r=13, sep=1.25, hondo=False, marco=marco, hoja=3.0, paso_hoja=4.0, r_bulto=6.0)


@especie
def roble_ancho(L):
    """Roble ancho: tronco corto y recio con brazos largos, copa ancha y baja
    verde oscuro."""
    cor = L.material(P(0.075, 0.34, 0.46, 0.11, 0.58, giro=0.012))
    hoj = L.material(P(0.31, 0.52, 0.70, 0.09, 0.60))
    tronco(L, cor, [(80, PIE), (80, 162), (80, 146)], [10.0, 8.6, 7.6], raices=4, ensanche=1.8, alto_raiz=14,
           sombra_copa=134)
    rama(L, cor, 80, 150, 30, 124, 5.2, 3.0, sombra=0.45)
    rama(L, cor, 80, 148, 130, 122, 5.2, 3.0, sombra=0.45)
    rama(L, cor, 80, 146, 80, 110, 4.6, 3.0, sombra=0.45)
    copa(L, hoj, [(80, 100, 68, 34), (30, 126, 22, 12), (130, 124, 22, 12), (80, 70, 40, 20)], r=22,
         hondo_hasta=128)


@especie
def roble_curvado(L):
    """Roble torcido: el tronco se dobla en S hacia la derecha y la copa,
    redonda, se le va hacia ese lado."""
    cor = L.material(P(0.07, 0.40, 0.52, 0.12, 0.62, giro=0.012))
    hoj = L.material(P(0.33, 0.48, 0.66, 0.11, 0.66))
    pts = _curva((70, PIE), (52, 150), (96, 118), 10)
    radios = [9.0 - 3.6 * i / 10.0 for i in range(11)]
    tronco(L, cor, pts, radios, raices=3, ensanche=1.7, alto_raiz=12, vetas=1.3, sombra_copa=112)
    rama(L, cor, 92, 124, 62, 96, 3.6, 2.2, sombra=0.4)
    rama(L, cor, 95, 120, 124, 96, 3.6, 2.2, sombra=0.4)
    copa(L, hoj, [(94, 82, 50, 40), (62, 104, 20, 13), (126, 100, 20, 13)], r=20, hondo_hasta=112)


@especie
def roble_otono(L):
    """Roble en otoño: copa redonda naranja con racimos amarillos y alguno
    rojo encima."""
    cor = L.material(P(0.07, 0.30, 0.44, 0.11, 0.58, giro=0.012))
    nar = L.material(P(0.07, 0.72, 0.86, 0.18, 0.92, giro=0.02))
    ama = L.material(P(0.13, 0.70, 0.84, 0.30, 0.98, giro=0.015))
    roj = L.material(P(0.015, 0.66, 0.78, 0.18, 0.84, giro=0.02))
    tronco(L, cor, [(80, PIE), (80, 158), (80, 136)], [8.4, 7.0, 6.0], raices=3, ensanche=1.7, alto_raiz=13,
           sombra_copa=128)
    rama(L, cor, 80, 142, 54, 112, 4.0, 2.4, sombra=0.45)
    rama(L, cor, 80, 140, 106, 110, 4.0, 2.4, sombra=0.45)
    masas = [(80, 86, 56, 46), (48, 112, 22, 15), (112, 110, 22, 15)]
    marco = (80, 88, 62, 50)
    c = copa(L, nar, masas, r=20, hondo_hasta=120, marco=marco)
    copa(L, ama, [(62, 66, 26, 22), (100, 80, 22, 18)], r=10, sep=1.6, hondo=False, recorte=c, marco=marco,
         base_val=0.12)
    # Unas hojas rojas sueltas, a la luz (en racimos grandes y en sombra
    # parecían manchas).
    copa(L, roj, [(112, 96, 12, 10), (44, 92, 10, 9), (90, 54, 10, 8)], r=5, sep=2.2, hondo=False, recorte=c,
         marco=marco, base_val=0.3, r_bulto=2.5)


@especie
def roble_redondo(L):
    """Roble redondo: copa compacta casi esférica, verde fresco."""
    cor = L.material(P(0.08, 0.36, 0.48, 0.12, 0.60, giro=0.012))
    hoj = L.material(P(0.26, 0.50, 0.70, 0.13, 0.74))
    tronco(L, cor, [(80, PIE), (80, 152), (80, 134)], [7.6, 6.4, 5.6], raices=3, ensanche=1.7, alto_raiz=12,
           sombra_copa=128)
    rama(L, cor, 80, 140, 60, 116, 3.6, 2.2, sombra=0.45)
    rama(L, cor, 80, 138, 101, 114, 3.6, 2.2, sombra=0.45)
    copa(L, hoj, [(80, 88, 50, 48), (80, 120, 36, 14)], r=19, hondo_hasta=126)


# ===========================================================================
# CEMENTERIO
# ===========================================================================
@especie
def seco(L):
    """Árbol muerto del cementerio: casi negro, nudoso, con un hueco grande y
    brazos largos que salen de lado como garras."""
    cor = L.material(P(0.80, 0.08, 0.16, 0.08, 0.48, giro=0.0))
    rng = L.rng
    tronco(L, cor, [(80, PIE), (82, 170), (77, 144), (81, 120), (79, 102)], [11.0, 8.6, 7.2, 6.0, 4.6], raices=4,
           ensanche=1.9, alto_raiz=18, vetas=1.8, nudos=3)
    hueco = np.hypot((XX - 80) / 4.4, (YY - 170) / 8.0) <= 1.0
    L.oscurece(hueco, 1.6)
    for (ax, ay, pts, r0) in ((79, 138, ((60, 132), (36, 128), (20, 112)), 4.6),
                              (81, 126, ((102, 120), (126, 118), (140, 102)), 4.4)):
        trazo(L, cor, [(ax, ay)] + list(pts), r0, 1.4)
        ramas_secas(L, cor, pts[-1][0], pts[-1][1], -1.9 if pts[-1][0] < 80 else -1.2, 12, 1.6, 2, rng, abre=0.7)
    ramas_secas(L, cor, 79, 104, -1.45, 26, 3.6, 3, rng, abre=0.55)
    ramas_secas(L, cor, 80, 112, -2.35, 18, 2.6, 2, rng, abre=0.6)


@especie
def seco_ceniza(L):
    """Árbol de ceniza: tronco alto y gris claro, partido arriba en astillas,
    con muñones de ramas cortas."""
    cor = L.material(P(0.08, 0.04, 0.09, 0.22, 0.86, giro=0.0))
    ast = L.material(P(0.10, 0.18, 0.28, 0.42, 0.96, giro=0.0))
    rng = L.rng
    t = tronco(L, cor, [(80, PIE), (80, 150), (81, 96), (80, 46)], [9.0, 7.4, 6.4, 5.8], raices=3, ensanche=1.8,
               alto_raiz=14, vetas=1.7, nudos=3)
    rotura = 52 + 7 * np.abs(np.sin(XX * 0.85)) + 3 * np.sin(XX * 2.1)
    quita = t & (YY < rotura)
    L.mat[quita] = -1
    astilla = t & ~quita & (YY < rotura + 4)
    L.pon(astilla, ast, 0.35 - 0.3 * (XX - 80) / 6.0)
    for (y, lado, largo) in ((132, -1, 18), (108, 1, 16), (88, -1, 12), (72, 1, 10)):
        rama(L, cor, 80, y, 80 + lado * largo, y - largo * 0.55, 3.0, 1.6)
        ramas_secas(L, cor, 80 + lado * largo, y - largo * 0.55, -1.57 + lado * 0.9, 7, 1.4, 1, rng, abre=0.6)
    hueco = np.hypot((XX - 82) / 3.0, (YY - 124) / 6.0) <= 1.0
    L.oscurece(hueco, 1.5)


# ===========================================================================
# DESIERTO
# ===========================================================================
@especie
def palmera_cocotera(L):
    """Cocotero: tronco anillado que se inclina, penacho de frondas en pluma
    que caen y el racimo de cocos."""
    tal = L.material(P(0.09, 0.26, 0.36, 0.20, 0.76, giro=0.0))
    hoj = L.material(P(0.24, 0.55, 0.72, 0.16, 0.80, giro=-0.02))
    coc = L.material(P(0.07, 0.48, 0.58, 0.10, 0.56, giro=0.01))
    pts = _curva((74, PIE), (72, 120), (90, 64), 10)
    radios = [7.6 - 2.6 * i / 10.0 for i in range(11)]
    t = tronco(L, tal, pts, radios, raices=2, ensanche=1.5, alto_raiz=10, vetas=0.5, liso=True)
    anillo = t & (((YY + 0.3 * XX) % 6.5) < 1.4)
    L.oscurece(anillo, 0.42)
    L.oscurece(t & (((YY + 0.3 * XX) % 6.5) > 5.0), -0.15)
    for ang, largo, caida, sombra in ((-1.85, 44, 0.20, 0.30), (-1.20, 46, 0.22, 0.30), (-2.50, 54, 0.45, 0.12),
                                      (-0.62, 54, 0.45, 0.12), (-2.95, 56, 0.70, 0.0), (-0.15, 54, 0.72, 0.0),
                                      (-3.20, 44, 1.05, -0.1), (0.12, 44, 1.05, -0.1)):
        fronda(L, hoj, 90, 62, ang, largo, 9, caida=caida, tipo='pluma', sombra=sombra, paso=3.0)
    for (x, y) in ((86, 70), (94, 70), (90, 75), (98, 66)):
        bola = np.hypot(XX - x, YY - y) <= 3.6
        L.pon(bola, coc, 0.45 - 0.5 * (XX - x) / 3.6 - 0.4 * (YY - y) / 3.6)


@especie
def palmera_abanico(L):
    """Palmera de abanico: tronco recto con la falda de hojas secas colgando y
    una corona de abanicos plisados."""
    tal = L.material(P(0.08, 0.30, 0.40, 0.14, 0.64, giro=0.0))
    sec = L.material(P(0.10, 0.40, 0.52, 0.22, 0.74, giro=0.01))
    hoj = L.material(P(0.33, 0.42, 0.60, 0.16, 0.80, giro=-0.03))
    t = tronco(L, tal, [(80, PIE), (80, 140), (80, 86)], [7.2, 6.6, 6.0], raices=2, ensanche=1.5, alto_raiz=10,
               vetas=0.8)
    botas = t & ((((YY + np.abs(XX - 80) * 0.9) % 8) < 1.6))
    L.oscurece(botas, 0.45)
    rng = L.rng
    falda = [(x + rng.uniform(-1.5, 1.5)) for x in range(66, 96, 3)]
    colgantes(L, sec, falda, lambda x: 86 + int(abs(x - 80) * 0.25), largo=(22, 38), ancho=(2, 3), valor=0.1)
    # Siete abanicos grandes y separados (con nueve se hacía una bola oscura):
    # los de abajo, detrás y en sombra; los de arriba, delante y a la luz.
    for ang, R, sombra in ((2.70, 34, 0.45), (0.44, 34, 0.45), (-2.95, 40, 0.2), (-0.19, 40, 0.2),
                           (-2.25, 42, 0.0), (-0.89, 42, 0.0), (-1.57, 40, -0.1)):
        abanico(L, hoj, 80, 82, ang, R, 0.46, pliegues=9, tallo=12.0, sombra=sombra)


# ===========================================================================
# TUNDRA (nieve) Y GLACIAR (hielo: más nieve, escarcha y carámbanos)
# ===========================================================================
def _nieve(L):
    return L.material(P(0.58, 0.03, 0.12, 0.66, 1.0, giro=0.0))


def _hielo(L):
    return L.material(P(0.53, 0.22, 0.42, 0.58, 1.0, giro=0.0))


@especie
def abeto_nevado(L):
    """Abeto nevado: aguja densa, verde frío, nieve encima de cada piso."""
    cor = L.material(P(0.06, 0.30, 0.42, 0.10, 0.46, giro=0.01))
    hoj = L.material(P(0.42, 0.36, 0.52, 0.08, 0.50, giro=-0.04))
    nie = _nieve(L)
    tronco(L, cor, [(80, PIE), (80, 172), (80, 30)], [6.2, 5.4, 2.0], raices=2, ensanche=1.5, alto_raiz=10)
    pisos(L, hoj, 80, 6, 178, 54, 7, dedo=7.5, caida=8.0, grosor=1.35, ceniza=(nie, 3))


@especie
def pino_nevado(L):
    """Pino nevado: pisos separados y caídos a los lados, el tronco a la vista y
    la nieve cargada encima de cada uno."""
    cor = L.material(P(0.05, 0.40, 0.52, 0.12, 0.60, giro=0.012))
    hoj = L.material(P(0.36, 0.34, 0.50, 0.10, 0.52, giro=-0.04))
    nie = _nieve(L)
    tronco(L, cor, [(80, PIE), (80, 140), (80, 30)], [6.0, 5.0, 2.2], raices=2, ensanche=1.5, alto_raiz=10,
           vetas=1.2)
    pisos(L, hoj, 80, 18, 160, 64, 5, dedo=12.0, caida=12.0, grosor=0.7, curva_ancho=0.75, ceniza=(nie, 4))


@especie
def seco_nevado(L):
    """Árbol seco nevado: esbelto y oscuro, la nieve encima de cada rama."""
    cor = L.material(P(0.07, 0.30, 0.42, 0.08, 0.46, giro=0.01))
    nie = _nieve(L)
    rng = L.rng
    tronco(L, cor, [(80, PIE), (80, 150), (79, 104), (81, 70)], [7.0, 5.8, 4.6, 3.4], raices=3, ensanche=1.7,
           alto_raiz=12, vetas=1.4, nudos=2)
    ramas_secas(L, cor, 80, 72, -1.6, 22, 3.0, 3, rng, abre=0.45, encoge=0.78)
    ramas_secas(L, cor, 80, 98, -2.3, 24, 3.2, 3, rng, abre=0.5)
    ramas_secas(L, cor, 80, 92, -0.85, 24, 3.2, 3, rng, abre=0.5)
    ramas_secas(L, cor, 79, 124, -2.7, 18, 2.6, 2, rng, abre=0.5)
    ramas_secas(L, cor, 81, 118, -0.45, 18, 2.6, 2, rng, abre=0.5)
    nieve_encima(L, L.mat == cor, nie, grueso=2, valor=0.55)


@especie
def abeto_glaciar(L):
    """Abeto del glaciar: escarchado (verde casi gris azul), cargado de nieve
    y con carámbanos bajo cada piso."""
    cor = L.material(P(0.58, 0.10, 0.20, 0.14, 0.56, giro=0.0))
    hoj = L.material(P(0.47, 0.20, 0.34, 0.16, 0.64, giro=-0.03))
    nie = _nieve(L)
    hie = _hielo(L)
    tronco(L, cor, [(80, PIE), (80, 172), (80, 30)], [6.4, 5.6, 2.0], raices=2, ensanche=1.5, alto_raiz=10)
    m = pisos(L, hoj, 80, 2, 178, 58, 7, dedo=8.5, caida=9.0, grosor=1.3, ceniza=(nie, 5))
    carambanos(L, hie, m, 16, largo=(4, 9), y_rango=(30, 176))


@especie
def pino_glaciar(L):
    """Pino del glaciar: alto y flaco, tres pisos cortos que se ven de hielo
    por debajo, mucha nieve y carámbanos largos."""
    cor = L.material(P(0.60, 0.08, 0.18, 0.12, 0.52, giro=0.0))
    hoj = L.material(P(0.50, 0.18, 0.30, 0.14, 0.58, giro=-0.03))
    nie = _nieve(L)
    hie = _hielo(L)
    tronco(L, cor, [(80, PIE), (80, 120), (80, 16)], [5.6, 4.6, 1.8], raices=2, ensanche=1.5, alto_raiz=10,
           vetas=1.2)
    m = pisos(L, hoj, 80, 10, 156, 44, 4, dedo=10.0, caida=10.0, grosor=0.8, curva_ancho=0.9, ceniza=(nie, 4))
    carambanos(L, hie, m, 14, largo=(6, 14), y_rango=(20, 170))


@especie
def abedul_helado(L):
    """Abedul helado: el tronco blanco y la copa cuajada de escarcha blanca
    azulada, con nieve encima de cada racimo."""
    cor = L.material(P(0.58, 0.03, 0.08, 0.50, 0.98, giro=0.0))
    neg = L.material(P(0.62, 0.10, 0.18, 0.08, 0.34, giro=0.0))
    esc = L.material(P(0.52, 0.16, 0.30, 0.42, 0.98, giro=-0.01))
    nie = _nieve(L)
    t = tronco(L, cor, [(80, PIE), (80, 158), (78, 110), (80, 60)], [5.4, 4.8, 3.8, 2.4], raices=2, ensanche=1.5,
               alto_raiz=9, vetas=0.25, liso=True)
    rama(L, cor, 79, 124, 60, 96, 2.4, 1.3)
    rama(L, cor, 79, 112, 100, 90, 2.4, 1.3)
    marcas_abedul(L, neg, t, 26, 64, PIE - 8)
    c = copa(L, esc, [(80, 72, 34, 32), (58, 102, 20, 16), (102, 96, 20, 16), (80, 38, 18, 14)], r=13, sep=1.15,
             hoja=2.4, paso_hoja=4.0, hondo=False, marco=(80, 76, 48, 52))
    nieve_encima(L, c, nie, grueso=3, valor=0.55)


@especie
def seco_helado(L):
    """Árbol seco helado: compacto, la corteza azul gris forrada de hielo por
    arriba y carámbanos en cada rama."""
    cor = L.material(P(0.60, 0.10, 0.20, 0.10, 0.50, giro=0.0))
    hie = _hielo(L)
    rng = L.rng
    tronco(L, cor, [(80, PIE), (79, 166), (82, 138), (80, 118)], [9.4, 7.8, 6.6, 5.6], raices=4, ensanche=1.9,
           alto_raiz=16, vetas=1.5, nudos=2)
    ramas_secas(L, cor, 80, 120, -2.3, 26, 4.0, 3, rng, abre=0.55, encoge=0.68)
    ramas_secas(L, cor, 81, 118, -0.85, 26, 4.0, 3, rng, abre=0.55, encoge=0.68)
    ramas_secas(L, cor, 80, 116, -1.58, 22, 3.6, 2, rng, abre=0.5)
    madera = L.mat == cor
    nieve_encima(L, madera, hie, grueso=2, valor=0.45)
    carambanos(L, hie, madera, 22, largo=(3, 8), y_rango=(40, 160))


# ===========================================================================
# CAVERNA (hongos gigantes: otras formas que los del bosque de hongos)
# ===========================================================================
def _hongo_mats(L, h, s, borde_h):
    pie = L.material(P(0.10, 0.08, 0.20, 0.30, 0.92, giro=0.0))
    som = L.material(P(h, s * 0.8, s, 0.16, 0.86, giro=0.015))
    lam = L.material(P(h + 0.02, 0.12, 0.22, 0.30, 0.74, giro=0.0))
    bri = L.material(P(borde_h, 0.65, 0.45, 0.62, 1.0, giro=0.0))
    return pie, som, lam, bri


@especie
def hongo_turquesa(L):
    """Hongo cúpula turquesa: pie grueso con bulbo y anillo, sombrero en cúpula
    con lunares que brillan, y dos pequeños al pie."""
    pie, som, lam, bri = _hongo_mats(L, 0.48, 0.62, 0.50)
    rng = L.rng
    bulbo = np.hypot((XX - 80) / 15.0, (YY - 188) / 9.5) <= 1.0
    L.pon(bulbo & (YY <= PIE), pie, _cilindro(np.clip((XX - 80) / 15.0, -1, 1)) + 0.1 - 0.35 * (YY > 192))
    pie_seta(L, pie, 80, 186, 96, 10.5, 8.0, anillo=(126, 13))
    m = sombrero(L, som, 80, 90, 54, 40, forma='campana', laminas=(lam,), borde=(bri,), alto_borde=4)
    for _ in range(40):
        x, y = rng.uniform(34, 126), rng.uniform(54, 100)
        r = rng.uniform(2.6, 4.6)
        lunar = (np.hypot(XX - x, (YY - y) * 1.25) <= r) & m
        if lunar.sum() < 10 or (L.mat[lunar] == bri).any():
            continue
        L.pon(lunar, bri, 0.55 - 0.45 * (XX - x) / r, emite=True)
    for (cx, alto, rx, ry) in ((38, 20, 12, 10), (124, 16, 10, 8)):
        pie_seta(L, pie, cx, PIE, PIE - alto, 3.4, 2.8)
        sombrero(L, som, cx, PIE - alto - ry * 0.3, rx, ry, forma='campana', laminas=(lam,), borde=(bri,),
                 alto_borde=2, grano=1.8)


@especie
def hongo_violeta(L):
    """Hongos embudo violeta: tres pies finos y torcidos con el sombrero hundido
    en copa (se ve el hueco por dentro) y el borde que brilla rosa."""
    pie, som, lam, bri = _hongo_mats(L, 0.78, 0.55, 0.92)
    pie = L.material(P(0.80, 0.10, 0.22, 0.34, 0.92, giro=0.0))     # el pie, lila pálido
    for (cx, y1, rx, ry, curva, r0) in ((46, 140, 26, 14, -6, 6.0), (116, 128, 28, 15, 6, 6.4),
                                        (80, 92, 40, 19, 3, 8.0)):
        pie_seta(L, pie, cx, PIE, y1, r0, r0 * 0.72, curva=curva)
        ccx = cx + curva
        cy = y1 - ry * 0.45
        m = sombrero(L, som, ccx, cy, rx, ry, laminas=(lam,), borde=(bri,), alto_borde=4, grano=2.0)
        # el embudo: el hueco de dentro (en sombra, la luz en su pared del fondo)
        # y el labio claro de delante
        hondo = (np.hypot((XX - ccx) / (rx * 0.76), (YY - (cy - ry * 0.18)) / (ry * 0.5)) <= 1.0) & m
        L.oscurece(hondo, 0.85 - 0.5 * np.clip((cy - ry * 0.18 - YY) / (ry * 0.5), 0, 1))
        labio = (np.hypot((XX - ccx) / (rx * 0.9), (YY - (cy - ry * 0.12)) / (ry * 0.64)) <= 1.0) & m & ~hondo
        L.oscurece(labio & (YY > cy - ry * 0.1), -0.35)


@especie
def hongo_ambar(L):
    """Hongos barbudos ámbar: cinco sombreros altos y estrechos (más altos que
    anchos), con escamas y el borde de abajo encendido."""
    pie, som, lam, bri = _hongo_mats(L, 0.095, 0.70, 0.13)
    rng = L.rng
    escama = ruido(rng, 1.6, 1.0)
    for (cx, alto, rx, ry, curva) in ((46, 64, 10, 20, -3), (116, 60, 10, 18, 3), (100, 92, 12, 26, 2),
                                      (60, 104, 13, 30, -2), (80, 136, 15, 34, 1)):
        pie_seta(L, pie, cx, PIE, PIE - alto, 3.2 + rx * 0.12, 2.4 + rx * 0.1, curva=curva)
        ccx, ccy = cx + curva, PIE - alto - ry * 0.55
        m = sombrero(L, som, ccx, ccy, rx, ry, forma='campana', laminas=(lam,), borde=(bri,), alto_borde=3,
                     grano=1.8)
        L.oscurece(m & (((YY - ccy) % 5) < 1.0) & (escama > 0.45) & (YY > ccy - ry * 0.7), 0.4)


# ===========================================================================
# DÓNDE VA CADA UNO
# ===========================================================================
# GameScene: el dibujo se recorta a la proporción del objeto de Tiled. El
# tronco del dibujo viejo estaba al 48.6 % (árbol seco), al 49 % (pino) y al
# 50 % (arbolito) de su ancho: el recorte lo deja en el mismo sitio.
PUEBLO = {
    'arbol_seco': ('pueblo_arbol_seco', (7, 0, 157, 200)),       # 150 x 200 -> 192 x 256 (x1.28)
    'pino': ('pueblo_pino', (14, 0, 148, 200)),                   # 134 x 200 -> 170 x 254 (x1.27)
    'arbusto': ('pueblo_arbusto', (37, 87, 124, 200)),            #  87 x 113 -> 111 x 145 (x1.28)
    'tronco_arbol_seco': ('pueblo_tronco_arbol_seco', None),      # al bulto, centrado (showTreeStump)
    'tronco_pino': ('pueblo_tronco_pino', None),
    'tronco_arbusto': ('pueblo_tronco_arbusto', None),
}

ZONAS = {
    'salvaje': ['abedul', 'abeto', 'arbol_ancestral', 'arbol_seco', 'cerezo', 'pino', 'roble_ancho',
                'roble_curvado', 'roble_otono', 'roble_redondo'],
    'pradera': ['abedul', 'arbol_ancestral', 'cerezo', 'roble_ancho', 'roble_curvado', 'roble_redondo'],
    'cementerio': ['seco', 'seco_ceniza'],
    'desierto': ['palmera_abanico', 'palmera_cocotera'],
    'tundra': ['abeto_nevado', 'pino_nevado', 'seco_nevado'],
    'glaciar': ['abedul_helado', 'abeto_glaciar', 'pino_glaciar', 'seco_helado'],
    'caverna': ['hongo_ambar', 'hongo_turquesa', 'hongo_violeta'],
}

_CACHE = {}


def dibujar(nombre):
    """La imagen RGBA (160 x 200) de una especie (pie abajo en el centro)."""
    if nombre not in _CACHE:
        L = Lienzo(nombre)
        ANTIGUOS[nombre](L)
        _CACHE[nombre] = L.imagen()
    return _CACHE[nombre].copy()


def _al_bulto(im):
    """Recorte simétrico alrededor del centro (x = 80) hasta abajo del todo."""
    a = np.array(im)[:, :, 3] > 0
    ys, xs = np.nonzero(a)
    medio = max(80 - xs.min(), xs.max() + 1 - 80) + 1
    return im.crop((80 - medio, max(0, ys.min() - 1), 80 + medio, H))


def pueblo(nombre):
    """La textura de GameScene `nombre` (ver PUEBLO), ya recortada."""
    especie_, caja = PUEBLO[nombre]
    im = dibujar(especie_)
    if caja is None:
        return _al_bulto(im)
    a = np.array(im)[:, :, 3] > 0
    x0, y0, x1, y1 = caja
    fuera = a.copy()
    fuera[y0:y1, x0:x1] = False
    assert not fuera.any(), '%s se sale de su recorte %s' % (especie_, caja)
    return im.crop(caja)


def zona(zona_, destino):
    """Escribe los árboles de `zona_` en `destino` y devuelve sus nombres."""
    os.makedirs(destino, exist_ok=True)
    for n in ZONAS[zona_]:
        dibujar(n).save(os.path.join(destino, n + '.png'), optimize=True)
    return sorted(ZONAS[zona_])


def instalar(raiz=BIN):
    hechos = []
    destino = os.path.join(raiz, 'Game', 'MAPAS', 'pueblo', 'arboles')
    os.makedirs(destino, exist_ok=True)
    for n in PUEBLO:
        im = pueblo(n)
        im.save(os.path.join(destino, n + '.png'), optimize=True)
        hechos.append(('pueblo/' + n, im.size))
    for z in ZONAS:
        for n in zona(z, os.path.join(raiz, 'Game', 'MAPAS', z, 'arboles')):
            hechos.append((z + '/' + n, (W, H)))
    return hechos


if __name__ == '__main__':
    if sys.argv[1:2] == ['--instalar']:
        for n, tam in instalar():
            print(n, tam)
        sys.exit(0)
    salida = sys.argv[1]
    nombres = sys.argv[2:] or list(ANTIGUOS)
    K = 2
    por_fila = 7
    filas = (len(nombres) + por_fila - 1) // por_fila
    hoja = Image.new('RGBA', (por_fila * W * K, filas * H * K), (104, 142, 88, 255))
    for i, n in enumerate(nombres):
        im = dibujar(n).resize((W * K, H * K), Image.NEAREST)
        hoja.alpha_composite(im, ((i % por_fila) * W * K, (i // por_fila) * H * K))
    hoja.save(salida)
    print(hoja.size, len(nombres))
