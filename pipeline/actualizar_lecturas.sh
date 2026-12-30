#!/usr/bin/env bash
# Ejecutar después del generador de marcas. Sin red para la inferencia.
set -eu
cd "$(dirname "$0")/.."
python3 pipeline/lecturas.py
if ! python3 - <<'PY'
import json
datos=json.load(open('lecturas.json'))
a=datos['fichas'].values()
pendiente=datos.get('club',{}).get('pendiente') or any(any(x['datos'] and 'ia' not in x for x in f['todas']+f['juntas']) or
              (not f.get('ia') and any(z['prev'] or z['history'] for z in f['g'])) for f in a)
raise SystemExit(0 if pendiente else 1)
PY
then
  echo "Sin cambios pendientes de IA."
  exit 0
fi
if [ "${GITHUB_ACTIONS:-}" = true ]; then
  # Motor aislado del código y de los datos del repositorio. Solo recibe números por localhost.
  nombre="cna-lecturas-${GITHUB_RUN_ID:-local}-$$"
  trap 'docker stop "$nombre" >/dev/null 2>&1 || true' EXIT
  if ! docker run -d --rm -p 127.0.0.1:11434:11434 --name "$nombre" ollama/ollama:0.6.8; then
    echo "::warning::Se mantienen las lecturas estadísticas sin el modelo."
    exit 0
  fi
  for i in {1..30}; do
    if docker exec "$nombre" ollama list >/dev/null 2>&1; then break; fi
    sleep 1
  done
  if ! timeout 600 docker exec "$nombre" ollama pull llama3.2:3b; then
    echo "::warning::Modelo no disponible. Se reintentará en la próxima actualización."
    exit 0
  fi
fi
python3 pipeline/lecturas.py --ia
