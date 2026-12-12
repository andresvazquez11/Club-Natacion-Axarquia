#!/usr/bin/env bash
# Publica (commit + push) lo que haya cambiado del directo. Lo usa el proceso «Directo FAN» después de cada lectura, para que la web
# tenga los resultados en cuanto se avisa a las familias (antes se esperaba al final de todas las rondas).
set -u
if [ -z "$(git status --porcelain -- directo.json parciales.json clasif_clubes.json avisos_estado.json carreras ics)" ] && git ls-files --error-unmatch directo.json parciales.json >/dev/null 2>&1; then
  echo "Sin cambios"; exit 0
fi
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add directo.json parciales.json clasif_clubes.json carreras ics
[ -f avisos_estado.json ] && git add avisos_estado.json
git commit -q -m "Directo FAN — $(date +'%d/%m/%Y %H:%M')"
# si otra ejecución publicó antes, manda este directo.json (el recién leído): -X theirs = el commit que se reaplica
# hasta 6 intentos con espera creciente (si alguien más empuja a la vez GitHub rechaza el push un instante: «cannot lock ref»)
for i in 1 2 3 4 5 6; do
  if git pull --rebase -X theirs -q && git push -q; then exit 0; fi
  git rebase --abort 2>/dev/null || true
  sleep $((i * 4))
done
exit 1
