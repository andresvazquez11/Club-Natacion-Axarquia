/* Intermediario del directo (Cloudflare Worker).
   La web del club no puede leer directamente la web de la federación (su servidor no lo permite desde
   otra web). Este pequeño servicio lo pide por ella. Solo hace dos cosas y solo responde a la web del club:
   - ?p=/resultados/…/results.lxf → el archivo de resultados de una web de competición de la FAN, tal cual (20 s en caché).
   - ?p=/resultados/…/ (la página de la competición) y ?p=/resultados/…/ResultList_N.pdf o StartList_N.pdf → para las
     competiciones que no publican results.lxf sino un PDF por prueba; la web los lee en el móvil (15-30 s en caché).
   - ?evento=/index.php/natacion/…/eventodetalle/ID/… → mira la página del evento en fan.es y devuelve SOLO el enlace
     a su «web campeonato» ({"web": "https://fanatacion.es/resultados/…/"} o {"web": null}), 2 min en caché.
     Así la web enlaza la competición en cuanto la federación la publica, sin esperar al proceso de GitHub.
   Además, con horario propio (wrangler.toml → [triggers]), lanza el proceso «Directo FAN» de GitHub: el horario de
   GitHub se salta muchas ejecuciones y en plena competición los resultados no llegaban. Necesita el secreto GH_TOKEN
   (token de GitHub con permiso «Actions: read and write» solo en este repositorio): npx wrangler secret put GH_TOKEN
   - ?push=prueba (POST {endpoint}) → avisos en el móvil (notificaciones push). PRUEBA: manda un aviso de ensayo a ese móvil.
     No guarda nada: ni teléfonos, ni nombres, ni la dirección del aviso (solo la usa para enviar). Firma con la clave privada VAPID
     (secreto VAPID_PRIVADA: la clave privada en formato JWK; la pública está en avisos.html).
   - ?push=alta | baja | estado (POST, solo desde la web del club) → las elecciones de cada móvil: a qué nadadores sigue y qué avisos quiere
     (antes de nadar, resultado, resumen, avisos del club). Se guarda en KV (AVISOS) solo la dirección anónima del aviso de ese móvil
     y esas elecciones: nada de teléfonos, nombres ni correos.
   Tipos de aviso: antes (nada pronto / sale ahora), res (resultado), resumen (ha terminado), series (series y horarios publicados),
   semana (esta semana hay competición) y club (avisos del club). Todos activados por defecto; cada familia puede quitar los que no quiera.
   Un mensaje va a los móviles que siguen a los nadadores indicados (ids) o, si no lleva ids, a los de las categorías indicadas (cats).
   - ?push=enviar (POST) → envía cada mensaje a los móviles que lo quieren. Lo pueden pedir dos: el proceso del directo (pipeline/avisos.py) con la clave
     X-Clave-Avisos (secreto AVISOS_CLAVE: la usa el proceso, nadie la teclea) y los ENTRENADORES desde avisar.html con su inicio de sesión de Google
     (Authorization: Bearer; el mismo acceso del Modo entrenador: correo verificado y aprobado en la lista de entrenadores). Los entrenadores solo
     pueden enviar avisos del club. Envía cada mensaje a los móviles que lo quieren (por nadador y tipo) y borra los que ya no existen.
   - ?actualizar → actualización manual de la web con los datos de la RFEN (proceso «Actualizar informe temporada»),
     desde el botón discreto de la web («Actualizado …»). Pide la clave en la cabecera X-Clave (secreto ACTUALIZAR_CLAVE:
     npx wrangler secret put ACTUALIZAR_CLAVE). GET = estado de la última actualización; POST = lanzarla (si no hay otra en marcha). */

const ORIGEN_FAN = 'https://fanatacion.es';
const ORIGEN_EVENTOS = 'https://www.fan.es';
const RUTA_OK = /^\/resultados\/[A-Za-z0-9_\-]+(\/[A-Za-z0-9_\-]+)*\/results\.lxf$/;
const RUTA_WEB = /^\/resultados\/[A-Za-z0-9_\-]+(\/[A-Za-z0-9_\-]+)*\/$/;                        // página de la competición
const RUTA_PDF = /^\/resultados\/[A-Za-z0-9_\-]+(\/[A-Za-z0-9_\-]+)*\/(Result|Start)List_\d{1,4}\.pdf$/;   // un PDF por prueba
const TIPO = ruta => RUTA_OK.test(ruta) ? ['application/zip', 20] : RUTA_PDF.test(ruta) ? ['application/pdf', 30] : RUTA_WEB.test(ruta) ? ['text/html; charset=utf-8', 15] : null;
const ORIGEN_FAN_API = 'https://candresultados.fanatacion.com';
const RUTA_FAN_API = /^\/wp-json\/fanres\/v1\/[a-z0-9\-]{1,120}(\/prueba\/\d{1,8})?$/;
/* Deja de la API solo lo que usa el «al momento» de la página: de la lista, versión y estado de cada prueba; de una prueba, calle, tiempo, estado, puesto y nombre */
const recortarFan = (j, dia) => j && j.sessions
  ? {version: j.version, sessions: (j.sessions || []).filter(s => !dia || s.date === dia).map(s => ({date: s.date, events: (s.events || []).map(e => ({id: e.id, num: e.num, name: e.name, round: e.round, relay: !!e.relay, off: !!e.off, hn: e.hn, hoff: e.hoff, count: e.count}))}))}
  : {version: j && j.version, round: j && j.round, relay: !!(j && j.relay), groups: ((j && j.groups) || []).map(g => ({rows: (g.rows || []).map(r => ({heat: r.heat, lane: r.lane, t: r.t, st: r.st, place: r.place, n: r.n, y: r.y}))}))};
const EVENTO_OK = /^\/index\.php\/natacion\/[a-z0-9\-]+(\/[a-z0-9\-]+)*\/eventodetalle\/\d{1,7}\/\d{1,4}\/[a-z0-9\-]{1,200}$/;
const WEB_RE = /href="(https?:\/\/(?:www\.)?fanatacion\.es\/resultados\/[A-Za-z0-9_\-\/.]+)"/;
// Direcciones de la web del club (orígenes permitidos). Para un dominio propio: variables WEB_CLUB y WEBS_CLUB en wrangler.toml (docs/DOMINIO.md);
// sin ellas, la de GitHub Pages. Los orígenes de localhost son para probar.
const WEBS_CLUB_DEF = ['https://andresvazquez11.github.io'], LOCALES = ['http://localhost:8771', 'http://localhost:8772'];
let WEBS_CLUB = [...WEBS_CLUB_DEF, ...LOCALES];
const UA = 'Mozilla/5.0 (CN Axarquia directo)';

// ── Avisos en el móvil (Web Push, RFC 8030 + VAPID RFC 8292). Sin texto dentro del aviso: el móvil muestra el suyo (sw.js) ──
const VAPID_PUBLICA = 'BPl_pxlSKWX3FjsvxymbTjrom6OvIyGI46LaXLiIddg8OSp140itQTqFglqICNyeGB-3PVKj7JiLdJq2tGXHTso';
const WEB_CLUB_DEF = 'https://andresvazquez11.github.io/Club-Natacion-Axarquia/';
let WEB_CLUB = WEB_CLUB_DEF;      // dirección pública de la web (cabecera VAPID «sub»; enlaces de los avisos)
/* Toma las direcciones de las variables del Worker (wrangler.toml): WEB_CLUB = «https://dominio/ruta/», WEBS_CLUB = orígenes separados por comas */
function configurarWeb(env) {
  WEB_CLUB = env && env.WEB_CLUB ? String(env.WEB_CLUB).replace(/\/?$/, '/') : WEB_CLUB_DEF;
  WEBS_CLUB = [...(env && env.WEBS_CLUB ? String(env.WEBS_CLUB).split(',').map(x => x.trim()).filter(Boolean) : WEBS_CLUB_DEF), ...LOCALES];
}
// ── Entrenadores: inicio de sesión de Google, igual que el Modo entrenador (Firebase del cronómetro) ──
// La web manda el token de Firebase del entrenador. Se comprueba la firma con las claves públicas de Google, que sea de ESTE proyecto, que no haya
// caducado y que el correo esté verificado; y que el correo esté en la lista de entrenadores aprobados (la ficha «entrenadores/<correo>» de
// Firestore, que las reglas dejan leer al propio entrenador). Nada de contraseñas ni claves que recordar.
const FIREBASE_PROYECTO = 'cronometro-cna';
let jwksGoogle = {t: 0, keys: null};
async function clavesGoogle() {
  if (!jwksGoogle.keys || Date.now() - jwksGoogle.t > 3600e3) {
    const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
    if (!r.ok) throw new Error('jwks ' + r.status);
    jwksGoogle = {t: Date.now(), keys: (await r.json()).keys || []};
  }
  return jwksGoogle.keys;
}
const deb64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function correoDeToken(env, tk) {
  const proyecto = env.FIREBASE_PROJECT || FIREBASE_PROYECTO, [h, p, f] = String(tk || '').split('.'); if (!f) return null;
  let cab, car; try { cab = JSON.parse(new TextDecoder().decode(deb64(h))); car = JSON.parse(new TextDecoder().decode(deb64(p))); } catch (e) { return null; }
  if (cab.alg !== 'RS256') return null;
  const k = (await clavesGoogle()).find(x => x.kid === cab.kid); if (!k) return null;
  const clave = await crypto.subtle.importKey('jwk', k, {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', clave, deb64(f), new TextEncoder().encode(h + '.' + p))) return null;
  const ahora = Math.floor(Date.now() / 1000);
  if (car.aud !== proyecto || car.iss !== 'https://securetoken.google.com/' + proyecto || !car.sub || !(car.exp > ahora) || car.iat > ahora + 300) return null;
  if (!car.email || car.email_verified !== true) return null;
  return String(car.email).toLowerCase();
}
async function entrenadorAprobado(env, email, tk) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT || FIREBASE_PROYECTO}/databases/(default)/documents/entrenadores/${encodeURIComponent(email)}`, {headers: {'Authorization': 'Bearer ' + tk}});
  if (!r.ok) return false;
  const f = (await r.json()).fields || {}, si = k => !!f[k] && f[k].booleanValue === true;
  return (si('aprobado') || si('admin')) && !si('bloqueado');
}

const TIPOS_AVISO = ['antes', 'res', 'resumen', 'series', 'semana', 'club'];
const SERIE_OK = /^[A-Za-z0-9 _\-|.]{3,80}$/;   // clave de una serie seguida: «competición|prueba|nº de serie»
const CATEGORIAS_AVISO = ['PRE', 'BEN', 'ALE', 'INF', 'JUN', 'ABS'];
const hexSha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
// sub válida = {endpoint de un servicio de avisos, keys: {p256dh, auth}}
const subValida = sub => { try { const u = new URL(sub.endpoint); return u.protocol === 'https:' && PUSH_OK(u.hostname) && typeof sub.keys.p256dh === 'string' && typeof sub.keys.auth === 'string' && sub.endpoint.length < 600; } catch (e) { return false; } };
const limpiaTipos = t => Object.fromEntries(TIPOS_AVISO.map(k => [k, !t || t[k] !== false]));   // sin dato = activado
// solo se envía a los servicios de avisos de los navegadores (así nadie puede usar el Worker para llamar a otras direcciones)
const PUSH_OK = h => h === 'web.push.apple.com' || h === 'fcm.googleapis.com' || h === 'updates.push.services.mozilla.com' || h.endsWith('.notify.windows.com');
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function firmaVapid(env, endpoint) {
  const enc = new TextEncoder();
  const cab = b64u(enc.encode(JSON.stringify({typ: 'JWT', alg: 'ES256'})));
  const cuerpo = b64u(enc.encode(JSON.stringify({aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: WEB_CLUB})));
  const clave = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVADA), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const firma = await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, clave, enc.encode(`${cab}.${cuerpo}`));
  return `vapid t=${cab}.${cuerpo}.${b64u(firma)}, k=${VAPID_PUBLICA}`;
}
const deB64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const unir = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt, info}, k, bytes * 8));
}
// Texto del aviso cifrado para ese móvil (RFC 8291, aes128gcm): solo el móvil puede leerlo; el servicio de avisos del navegador no ve nada
async function cifrarAviso(sub, texto) {
  const enc = new TextEncoder(), uaPub = deB64u(sub.keys.p256dh), auth = deB64u(sub.keys.auth);
  const par = await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const ua = await crypto.subtle.importKey('raw', uaPub, {name: 'ECDH', namedCurve: 'P-256'}, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: ua}, par.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, unir(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const clave = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cif = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce}, clave, unir(enc.encode(texto), new Uint8Array([2]))));
  return unir(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, cif);
}
// sub = {endpoint, keys: {p256dh, auth}}; mensaje = {titulo, cuerpo, url, tag} (opcional: sin él, el aviso lleva el texto de prueba del móvil)
// → {ok} | {caducada: true} (el móvil ya no está registrado) | {error}
async function enviarAviso(env, sub, mensaje) {
  const endpoint = String((sub && sub.endpoint) || '');
  let u; try { u = new URL(endpoint); } catch (e) { return {error: 'dirección no válida'}; }
  if (u.protocol !== 'https:' || !PUSH_OK(u.hostname)) return {error: 'servicio de avisos no permitido'};
  const cabeceras = {'Authorization': await firmaVapid(env, endpoint), 'TTL': '1800', 'Urgency': 'high'};
  let cuerpo;
  if (mensaje && sub.keys && sub.keys.p256dh && sub.keys.auth) {
    try { cuerpo = await cifrarAviso(sub, JSON.stringify(mensaje)); } catch (e) { return {error: 'claves del móvil no válidas'}; }
    Object.assign(cabeceras, {'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream'});
  } else cabeceras['Content-Length'] = '0';
  const r = await fetch(endpoint, {method: 'POST', headers: cabeceras, body: cuerpo});
  if (r.status === 404 || r.status === 410) return {caducada: true};
  return r.ok ? {ok: true} : {error: `el servicio de avisos respondió ${r.status}`};
}

// La web de la FAN pide una galleta que pone con JavaScript y recarga a los 3 s: se imita (como pipeline/fan_directo.py)
async function paginaFan(url) {
  let galleta = '';
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, {headers: {'User-Agent': UA, 'Accept': 'text/html', ...(galleta ? {'Cookie': galleta} : {})}});
    if (!r.ok) return null;
    const txt = await r.text();
    const m = /document\.cookie\s*=\s*'([^';]+)/.exec(txt);
    if (m && txt.length < 4000) { galleta = m[1]; await new Promise(ok => setTimeout(ok, 3200)); continue; }
    return txt;
  }
  return null;
}
// «web campeonato» de la página del evento, terminada en «/» (si enlaza a un archivo, su carpeta)
// Desde dic-2026 la FAN también enlaza una web nueva (candresultados.fanatacion.com, se pinta con JavaScript) que lee los mismos PDF de
// fanatacion.es/resultados/…/: su API dice la carpeta en «pdfsrc».
const CAND_RE = /href="(https:\/\/candresultados\.fanatacion\.com\/[A-Za-z0-9_\-]+\/?)"/;
const carpetaWeb = w => w.endsWith('/') ? w : w.split('/').pop().includes('.') ? w.slice(0, w.lastIndexOf('/') + 1) : w + '/';
async function webDe(html) {
  const m = WEB_RE.exec(html || '');
  if (m) return carpetaWeb(m[1]);
  const c = CAND_RE.exec(html || '');
  if (!c) return null;
  try {
    const pag = await (await fetch(c[1], {headers: {'User-Agent': UA}})).text();
    const a = /data-api="(https:\/\/candresultados\.fanatacion\.com\/[^"]+)"/.exec(pag);
    if (!a) return null;
    const u = (((await (await fetch(a[1].replace(/&amp;/g, '&'), {headers: {'User-Agent': UA}})).json()).pdfsrc) || {}).url || '';
    return /^https:\/\/(www\.)?fanatacion\.es\/resultados\/[A-Za-z0-9_\-\/]+$/.test(u.replace(/\/$/, '')) ? carpetaWeb(u) : null;
  } catch (e) { return null; }
}

const REPO = 'andresvazquez11/Club-Natacion-Axarquia';
const PROCESO = 'directo-fan.yml';
const ACTUALIZAR = 'actualizar-temporada.yml';
const github = (env, ruta, opt = {}) => fetch(`https://api.github.com/repos/${REPO}${ruta}`, Object.assign({}, opt, {
  headers: {'Authorization': `Bearer ${env.GH_TOKEN}`, 'Accept': 'application/vnd.github+json', 'User-Agent': 'cna-directo',
            'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json'}}));
// comparación de la clave sin atajos (no deja adivinarla por lo que tarda en responder)
const mismaClave = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
// la última actualización: {estado: 'queued'|'in_progress'|'completed', resultado: 'success'|'failure'|…, inicio, fin, url}
async function ultimaActualizacion(env) {
  const r = await github(env, `/actions/workflows/${ACTUALIZAR}/runs?per_page=1`);
  if (!r.ok) return null;
  const x = ((await r.json()).workflow_runs || [])[0];
  return x ? {estado: x.status, resultado: x.conclusion, inicio: x.run_started_at || x.created_at, fin: x.updated_at, url: x.html_url, manual: x.event === 'workflow_dispatch'} : null;
}

export default {
  // Horario de Cloudflare: pide a GitHub que ejecute ya el proceso del directo (lee la FAN y publica directo.json)
  async scheduled(evento, env, ctx) {
    configurarWeb(env);
    if (!env.GH_TOKEN) return;
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${PROCESO}/dispatches`, {
      method: 'POST',
      headers: {'Authorization': `Bearer ${env.GH_TOKEN}`, 'Accept': 'application/vnd.github+json', 'User-Agent': 'cna-directo',
                'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json'},
      body: JSON.stringify({ref: 'main'}),
    });
    if (!r.ok) console.log('GitHub no aceptó el aviso', r.status, await r.text());
    // El vigilante de frescura: el reloj propio de GitHub (schedule) no llegó a ejecutarse ni una vez, así que lo lanzamos desde aquí cada ~16 minutos
    if (Math.floor(new Date(evento.scheduledTime).getUTCMinutes() / 4) % 4 === 1) {
      const v = await github(env, '/actions/workflows/vigilar-frescura.yml/dispatches', {method: 'POST', body: JSON.stringify({ref: 'main'})});
      if (!v.ok) console.log('GitHub no aceptó el vigilante de frescura', v.status, await v.text());
    }
  },

  async fetch(req, env, ctx) {
    configurarWeb(env);
    const origen = req.headers.get('Origin') || '';
    const cors = {'Access-Control-Allow-Origin': WEBS_CLUB.includes(origen) ? origen : WEBS_CLUB[0], 'Vary': 'Origin'};
    if (req.method === 'OPTIONS') return new Response(null, {headers: {...cors, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'X-Clave, X-Clave-Avisos, Authorization, Content-Type'}});
    const q = new URL(req.url).searchParams;

    if (q.get('push') === 'prueba' || q.get('push') === 'simular') {
      const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store'}});
      if (!env.VAPID_PRIVADA) return json({error: 'Los avisos no están configurados.'}, 503);
      if (!WEBS_CLUB.includes(origen)) return json({error: 'Solo desde la web del club.'}, 403);
      if (req.method !== 'POST') return json({error: 'Método no permitido.'}, 405);
      let cuerpo; try { cuerpo = await req.json(); } catch (e) { return json({error: 'Petición no válida.'}, 400); }
      cuerpo = cuerpo || {};
      const sub = cuerpo.sub || {endpoint: cuerpo.endpoint};
      const limpio = m => ({titulo: String(m.titulo || 'C.N. Axarquía').slice(0, 80), cuerpo: String(m.cuerpo || '').slice(0, 300), url: String(m.url || 'club.html').slice(0, 200), tag: String(m.tag || 'cna').slice(0, 40)});
      if (q.get('push') === 'prueba') {
        const r = await enviarAviso(env, sub, cuerpo.mensaje ? limpio(cuerpo.mensaje) : null);
        return json(r, r.ok ? 200 : r.caducada ? 410 : 400);
      }
      // simulacro: hasta 5 avisos con su espera (en segundos, el conjunto no pasa de 28 s: es lo que deja esperar Cloudflare tras responder)
      const lista = (Array.isArray(cuerpo.mensajes) ? cuerpo.mensajes : []).slice(0, 5).map(m => ({m: limpio(m), espera: Math.max(0, Math.min(28, Number(m.espera) || 0))})).sort((a, b) => a.espera - b.espera);
      if (!lista.length) return json({error: 'Sin avisos que enviar.'}, 400);
      ctx.waitUntil((async () => {
        let t0 = 0;
        for (const {m, espera} of lista) {
          if (espera > t0) { await new Promise(ok => setTimeout(ok, (espera - t0) * 1000)); t0 = espera; }
          const r = await enviarAviso(env, sub, m); if (!r.ok) { console.log('aviso no enviado', JSON.stringify(r)); if (r.caducada) break; }
        }
      })());
      return json({ok: true, avisos: lista.length}, 202);
    }
    if (['alta', 'baja', 'estado', 'enviar'].includes(q.get('push'))) {
      const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store'}});
      if (!env.VAPID_PRIVADA || !env.AVISOS) return json({error: 'Los avisos no están configurados.'}, 503);
      if (req.method !== 'POST') return json({error: 'Método no permitido.'}, 405);
      let cuerpo; try { cuerpo = (await req.json()) || {}; } catch (e) { return json({error: 'Petición no válida.'}, 400); }
      const accion = q.get('push');
      if (accion === 'enviar') {
        let entrenador = false;
        if (!(env.AVISOS_CLAVE && mismaClave(req.headers.get('X-Clave-Avisos') || '', env.AVISOS_CLAVE))) {
          const tk = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
          if (!tk || !WEBS_CLUB.includes(origen)) { await new Promise(ok => setTimeout(ok, 800)); return json({error: 'Clave incorrecta.'}, 401); }
          const email = await correoDeToken(env, tk).catch(() => null);
          if (!email) return json({error: 'Inicia sesión con tu cuenta de entrenador.'}, 401);
          if (!await entrenadorAprobado(env, email, tk).catch(() => false)) return json({error: 'Tu cuenta no es de un entrenador aprobado.'}, 403);
          entrenador = true;
        }
        // un entrenador solo envía avisos del club (los de nadadores y competiciones los manda el proceso del directo)
        const mensajes = (Array.isArray(cuerpo.mensajes) ? cuerpo.mensajes : []).slice(0, entrenador ? 1 : 60).map(m => m && m.sr ? Object.assign({}, m, {sr: (Array.isArray(m.sr) ? m.sr : []).map(String).filter(x => SERIE_OK.test(x))}) : m).filter(m => entrenador ? m.tipo === 'club' : TIPOS_AVISO.includes(m.tipo));
        if (!mensajes.length) return json({error: 'Sin mensajes.'}, 400);
        const subs = []; let cursor;
        do { const l = await env.AVISOS.list({prefix: 's:', cursor}); for (const k of l.keys) { const v = await env.AVISOS.get(k.name, 'json'); if (v) subs.push([k.name, v]); } cursor = l.list_complete ? null : l.cursor; } while (cursor);
        let enviados = 0, borrados = 0;
        const limpio = m => ({titulo: String(m.titulo || 'C.N. Axarquía').slice(0, 80), cuerpo: String(m.cuerpo || '').slice(0, 300), url: String(m.url || 'club.html').slice(0, 200), tag: String(m.tag || 'cna').slice(0, 40)});
        const tareas = [];
        for (const m of mensajes) for (const [clave, v] of subs) {
          // con ids: quien sigue a ese nadador; sin ids (competición de la semana, series generales, avisos del club): por categoría
          const cats = Array.isArray(m.cats) ? m.cats : [];
          const quiere = (m.sr && m.sr.length) ? (v.sr || []).some(x => m.sr.includes(x))      // serie concreta: solo quien pidió esa serie
            : !(v.tipos && v.tipos[m.tipo]) ? false
            : (m.ids && m.ids.length) ? m.ids.some(id => (v.ids || []).includes(String(id)))
            : !cats.length || (v.cats || []).some(c => cats.includes(c)) || (m.tipo === 'club' && !(v.cats || []).length);
          // m.excluir = ids de nadadores: no se manda a quien ya recibe el aviso «resumen» de alguno de ellos (así una familia con un nadador en la jornada recibe UN solo aviso, no el suyo y el del club)
          const excluir = Array.isArray(m.excluir) ? m.excluir.map(String) : [];
          const yaAvisado = excluir.length && v.tipos && v.tipos.resumen && (v.ids || []).some(id => excluir.includes(String(id)));
          if (quiere && !yaAvisado) tareas.push([clave, v, limpio(m)]);
        }
        for (let i = 0; i < tareas.length; i += 20) await Promise.all(tareas.slice(i, i + 20).map(async ([clave, v, m]) => {
          const r = await enviarAviso(env, v.sub, m);
          if (r.ok) enviados++; else if (r.caducada) { await env.AVISOS.delete(clave); borrados++; }
        }));
        return json({ok: true, enviados, borrados, suscritos: subs.length});
      }
      // alta / baja / estado: solo desde la web del club
      if (!WEBS_CLUB.includes(origen)) return json({error: 'Solo desde la web del club.'}, 403);
      const sub = cuerpo.sub || {endpoint: cuerpo.endpoint};
      const endpoint = String(sub.endpoint || '');
      if (!endpoint) return json({error: 'Falta el móvil.'}, 400);
      const clave = 's:' + await hexSha(endpoint);
      if (accion === 'baja') { await env.AVISOS.delete(clave); return json({ok: true}); }
      if (accion === 'estado') { const v = await env.AVISOS.get(clave, 'json'); return json({ok: true, activo: !!v, ids: v ? v.ids : [], cats: v ? (v.cats || []) : [], sr: v ? (v.sr || []) : [], tipos: v ? v.tipos : limpiaTipos(null)}); }
      if (!subValida(sub)) return json({error: 'Móvil no válido.'}, 400);
      const ids = [...new Set((Array.isArray(cuerpo.ids) ? cuerpo.ids : []).map(String).filter(x => /^\d{3,12}$/.test(x)))].slice(0, 8);
      const cats = [...new Set((Array.isArray(cuerpo.cats) ? cuerpo.cats : []).map(String).filter(x => CATEGORIAS_AVISO.includes(x)))];
      const sr = [...new Set((Array.isArray(cuerpo.sr) ? cuerpo.sr : []).map(String).filter(x => SERIE_OK.test(x)))].slice(-12);   // series que quiere seguir (las últimas 12)
      await env.AVISOS.put(clave, JSON.stringify({sub: {endpoint, keys: {p256dh: sub.keys.p256dh, auth: sub.keys.auth}}, ids, cats, sr, tipos: limpiaTipos(cuerpo.tipos), t: Date.now()}));
      return json({ok: true, ids, cats, sr, tipos: limpiaTipos(cuerpo.tipos)});
    }
    if (q.has('actualizar')) {
      const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store'}});
      if (!env.GH_TOKEN || !env.ACTUALIZAR_CLAVE) return json({error: 'La actualización manual no está configurada.'}, 503);
      if (!WEBS_CLUB.includes(origen)) return json({error: 'Solo desde la web del club.'}, 403);
      if (!mismaClave(req.headers.get('X-Clave') || '', env.ACTUALIZAR_CLAVE)) {
        await new Promise(ok => setTimeout(ok, 800));   // frena a quien pruebe claves
        return json({error: 'Clave incorrecta.'}, 401);
      }
      const u = await ultimaActualizacion(env);
      if (req.method === 'GET') return json({ultima: u});
      if (req.method !== 'POST') return json({error: 'Método no permitido.'}, 405);
      if (u && u.estado !== 'completed') return json({error: 'Ya hay una actualización en marcha.', ultima: u}, 409);
      const r = await github(env, `/actions/workflows/${ACTUALIZAR}/dispatches`, {method: 'POST', body: JSON.stringify({ref: 'main'})});
      if (!r.ok) return json({error: `GitHub no aceptó la orden (${r.status}).`}, 502);
      return json({ok: true}, 202);
    }
    if (req.method !== 'GET') return new Response('Método no permitido', {status: 405, headers: cors});

    // «Al momento» de la web nueva de la FAN (candresultados.fanatacion.com): la lista de pruebas y los resultados de una prueba, RECORTADOS a lo que
    // necesita la página (de 38 KB y 28 KB a 2-3 KB) y guardados 10 s, de modo que muchos móviles a la vez son una sola petición a la FAN
    const fan = q.get('fan');
    if (fan !== null) {
      const dia = /^\d{4}-\d{2}-\d{2}$/.test(q.get('dia') || '') ? q.get('dia') : '';      // solo las sesiones de ese día (la lista de los cuatro días pesa 4 veces más)
      if (!RUTA_FAN_API.test(fan)) return new Response('Ruta no permitida', {status: 400, headers: cors});
      const clave = new Request('https://cache.cna/fan' + fan + '|' + dia);
      let res = await caches.default.match(clave);
      if (!res) {
        const r = await fetch(ORIGEN_FAN_API + fan, {headers: {'User-Agent': UA, 'Accept': 'application/json'}});
        if (!r.ok) return new Response('La federación no responde', {status: 502, headers: {...cors, 'Cache-Control': 'no-store'}});
        let j; try { j = await r.json(); } catch (e) { return new Response('Respuesta no válida', {status: 502, headers: {...cors, 'Cache-Control': 'no-store'}}); }
        res = new Response(JSON.stringify(recortarFan(j, dia)), {headers: {'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=10'}});
        ctx.waitUntil(caches.default.put(clave, res.clone()));
      }
      return new Response(res.body, {headers: {...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=10'}});
    }

    const evento = q.get('evento');
    if (evento !== null) {
      if (!EVENTO_OK.test(evento)) return new Response('Evento no permitido', {status: 400, headers: cors});
      const clave = new Request('https://cache.cna/evento' + evento);
      let res = await caches.default.match(clave);
      if (!res) {
        const html = await paginaFan(ORIGEN_EVENTOS + evento);
        if (html === null) return new Response('La federación no responde', {status: 502, headers: cors});
        res = new Response(JSON.stringify({web: await webDe(html)}), {headers: {'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120'}});
        ctx.waitUntil(caches.default.put(clave, res.clone()));
      }
      return new Response(res.body, {headers: {...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60'}});
    }

    const ruta = q.get('p') || '';
    const tipo = TIPO(ruta);
    if (!tipo || ruta.includes('..')) return new Response('Ruta no permitida', {status: 400, headers: cors});
    const [ct, ttl] = tipo;
    const r = await fetch(ORIGEN_FAN + ruta, {
      headers: {'User-Agent': UA, 'Accept': '*/*'},
      cf: {cacheTtl: ttl, cacheEverything: true},
    });
    if (!r.ok) return new Response('Sin resultados todavía', {status: r.status === 404 ? 404 : 502, headers: cors});
    return new Response(r.body, {headers: {...cors, 'Content-Type': ct, 'Cache-Control': `public, max-age=${ttl}`}});
  },
};
