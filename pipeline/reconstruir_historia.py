#!/usr/bin/env python3
"""Rehace SOLO pipeline/historia_base.json.gz (Club → Historia) desde las descargas RAW de la RFEN, con las listas completas
(nadadores, top-10, top-3, nº 1, podios y competiciones de cada temporada). No toca las demás bases.
Uso: python3 pipeline/reconstruir_historia.py <carpeta con RAW_1314…RAW_2526> [temporada ...]"""
import sys, os, json, gzip
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import historial as H
from construir_historial import raw, BASE
carpeta = sys.argv[1]
solo = set(sys.argv[2:])
ruta = os.path.join(BASE, 'historia_base.json.gz')
historia = H.cargar(ruta) if os.path.exists(ruta) else {}
for t in H.TEMPORADAS[:-1]:
    if solo and t not in solo: continue
    p = raw(carpeta, t)
    if not p: print('  falta RAW_' + t); continue
    h = H.historia_temporada(H.cargar(p), t)
    if h:
        historia[t] = h; print(f'  {H.etiqueta(t)}: {h["n"]} nadadores · {len(h["det"]["t10"])} top-10 · {len(h["det"]["cto"])} campeonatos · {len(h["det"]["comps"])} competiciones', flush=True)
        with gzip.open(ruta, 'wt', 9, encoding='utf-8') as f: json.dump(historia, f, ensure_ascii=False, separators=(',', ':'))
