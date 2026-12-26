// Evolución de «El nivel del club» en las temporadas cerradas, de la 13-14 a la 24-25 → pipeline/nivel_historia.json (solo resultados, sin marcas de nadie).
// Se hace una vez y en local, porque necesita el ranking completo de cada temporada (unos 500 MB cada una):
//   1) por cada temporada:  python3 pipeline/construir_base.py <carpeta RFEN>/RAW_1314 <bases>/1314.gz   (la 25-26 también: <bases>/2526.gz)
//   2) node pipeline/nivel-historia.mjs <bases>
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import {fileURLToPath} from 'node:url'; import {nivelClub, resumen} from './nivel-club.mjs';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), B = process.argv[2], CNA = c => /AXARQ/.test(c || ''), temps = [], ult = {};
const club = c => c.replace(/^(CLUB NATACION|(?:[A-Z]\.)+)\s*/, '').replace('CIRCULO', 'CÍRCULO').replace('NAUTICO', 'NÁUTICO').toLowerCase().replace(/(^|\s)(?!de\b|del\b)\p{L}/gu, x => x.toUpperCase());
const html = fs.readFileSync(path.join(AQUI, '..', 'temporada.html'), 'utf8'), DATA = JSON.parse(html.match(/const DATA = (\{.*?\});\n/s)[1]), quienes = new Set(DATA.historia.flatMap(h => [...h.det.cto.filter(c => c[3] <= 3).map(c => c[1]), ...h.det.t10.map(x => x[0])]).map(String));
for (const f of fs.readdirSync(B).filter(f => /^\d{4}\.gz$/.test(f)).sort()) { const t = f.slice(0, 4), base = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(B, f)))); if (t !== '2526') temps.push(resumen(nivelClub(base, 2000 + +t.slice(2), `${t.slice(0, 2)}-${t.slice(2)}`), t));
  for (const m of base) { const id = String(m.profile_id); if (quienes.has(id)) { const u = ult[id] ||= {}; if (CNA(m.club)) { u.cna = t; delete u.a; delete u.hasta; } else if (m.club && !/^FED/.test(m.club) && u.cna && t > u.cna) { u.a ||= club(m.club); u.hasta = t; } } } }
// de los que han sumado podios o top 10 y ya no están: a qué club se fueron y hasta qué temporada han nadado allí. Los que no salen aquí se retiraron
const fuera = Object.fromEntries(Object.entries(ult).filter(([, u]) => u.a).map(([id, u]) => [id, [u.a, u.hasta]]));
fs.writeFileSync(path.join(AQUI, 'nivel_historia.json'), JSON.stringify({temps, fuera})); console.log(temps.length, 'temporadas;', Object.values(fuera).join(' · '), 'siguieron en otro club de', Object.keys(ult).length);
