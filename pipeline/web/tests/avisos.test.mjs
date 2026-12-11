import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const w = (await import(path.join(RAIZ, 'directo-proxy/worker.js'))).default;
const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const env = { VAPID_PRIVADA: JSON.stringify(await crypto.subtle.exportKey('jwk', par.privateKey)) };
const WEB = 'https://andresvazquez11.github.io';
const pedir = (endpoint, { origen = WEB, metodo = 'POST' } = {}) => new Request('https://x/?push=prueba', { method: metodo, headers: { Origin: origen, 'Content-Type': 'application/json' }, body: metodo === 'POST' ? JSON.stringify({ endpoint }) : undefined });
const sinRed = estado => { globalThis.__fetch0 = globalThis.__fetch0 || globalThis.fetch; globalThis.fetch = async (u, o) => { globalThis.__ultimo = { u, o }; return new Response(null, { status: estado }); }; };

test('aviso de prueba: se envía solo a servicios de avisos de los navegadores, con firma VAPID y sin texto', async () => {
  sinRed(201);
  const r = await w.fetch(pedir('https://web.push.apple.com/abc'), env, { waitUntil() {} });
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true });
  const { u, o } = globalThis.__ultimo;
  assert.equal(u, 'https://web.push.apple.com/abc');
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(o.headers.Authorization);
  assert.ok(m, 'cabecera VAPID');
  assert.equal(JSON.parse(Buffer.from(m[1], 'base64url')).alg, 'ES256');
  assert.equal(JSON.parse(Buffer.from(m[2], 'base64url')).aud, 'https://web.push.apple.com');
  assert.equal(o.body, undefined);   // sin texto en el aviso: nada de datos personales viaja por el servicio de avisos
});

test('aviso de prueba: rechaza otras direcciones, otras webs y otros métodos', async () => {
  sinRed(201);
  assert.equal((await w.fetch(pedir('https://evil.example.com/x'), env, {})).status, 400);
  assert.equal((await w.fetch(pedir('http://web.push.apple.com/x'), env, {})).status, 400);
  assert.equal((await w.fetch(pedir('https://web.push.apple.com/x', { origen: 'https://otra.web' }), env, {})).status, 403);
  assert.equal((await w.fetch(pedir('', { metodo: 'GET' }), env, {})).status, 405);
  assert.equal((await w.fetch(pedir('https://web.push.apple.com/x'), {}, {})).status, 503);   // sin clave configurada
});

test('aviso de prueba: un móvil que ya no está registrado se indica (410)', async () => {
  sinRed(410);
  const r = await w.fetch(pedir('https://fcm.googleapis.com/fcm/send/zzz'), env, {});
  assert.equal(r.status, 410); assert.deepEqual(await r.json(), { caducada: true });
});

test('la web publica el manifiesto, el service worker y la página de avisos', () => {
  for (const f of ['manifest.webmanifest', 'sw.js', 'avisos.html', 'avisar.html', 'icono-180.png', 'icono-192.png', 'icono-512.png']) assert.ok(fs.existsSync(path.join(RAIZ, f)), f);
  const man = JSON.parse(fs.readFileSync(path.join(RAIZ, 'manifest.webmanifest'), 'utf8'));
  assert.equal(man.display, 'standalone');
  const pub = /const VAPID_PUBLICA = '([^']+)'/.exec(fs.readFileSync(path.join(RAIZ, 'directo-proxy/worker.js'), 'utf8'))[1];
  assert.ok(fs.readFileSync(path.join(RAIZ, 'avisos.html'), 'utf8').includes(pub), 'la clave pública de la web y la del Worker son la misma');
});

// ── Aviso con texto: cifrado de extremo a extremo (RFC 8291) y simulacro ──
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
async function descifrar(body, uaPriv, uaPub, auth) {   // lo que haría el móvil
  const b = Buffer.from(body), salt = b.subarray(0, 16), idlen = b[20], asPub = b.subarray(21, 21 + idlen), cif = b.subarray(21 + idlen);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, uaPriv, 256));
  const ikm = await hkdf(auth, ecdh, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]), 32);
  const cek = await hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const claro = Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), cif));
  let i = claro.length - 1; while (i >= 0 && claro[i] === 0) i--;
  assert.equal(claro[i], 2); return claro.subarray(0, i).toString('utf8');
}
async function movil() {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  return { priv: par.privateKey, pub, auth, sub: { endpoint: 'https://web.push.apple.com/x', keys: { p256dh: Buffer.from(pub).toString('base64url'), auth: Buffer.from(auth).toString('base64url') } } };
}

test('aviso con texto: llega cifrado y el móvil lo descifra (acentos y emojis incluidos)', async () => {
  const m = await movil(); let visto;
  globalThis.fetch = async (u, o) => { visto = o; return new Response(null, { status: 201 }); };
  const msg = { titulo: 'Benicio nada ya', cuerpo: '50 Espalda · calle 6. ¡Mucha suerte! ✔', url: 'club.html#mi', tag: 'a' };
  const r = await w.fetch(new Request('https://x/?push=prueba', { method: 'POST', headers: { Origin: WEB }, body: JSON.stringify({ sub: m.sub, mensaje: msg }) }), env, {});
  assert.equal(r.status, 200); assert.equal(visto.headers['Content-Encoding'], 'aes128gcm');
  assert.deepEqual(JSON.parse(await descifrar(visto.body, m.priv, m.pub, m.auth)), msg);
  assert.ok(!Buffer.from(visto.body).toString('utf8').includes('Benicio'), 'el texto no viaja en claro');
});

test('simulacro: hasta 5 avisos, en orden de espera, y rechaza lo que no es un móvil de aviso', async () => {
  const m = await movil(), vistos = [];
  globalThis.fetch = async (u, o) => { vistos.push(JSON.parse(await descifrar(o.body, m.priv, m.pub, m.auth)).titulo); return new Response(null, { status: 201 }); };
  let esperar; const ctx = { waitUntil(p) { esperar = p; } };
  const mensajes = [{ titulo: 'B', espera: 0.2 }, { titulo: 'A', espera: 0.1 }, ...Array.from({ length: 6 }, (_, i) => ({ titulo: 'X' + i, espera: 5 }))];
  const r = await w.fetch(new Request('https://x/?push=simular', { method: 'POST', headers: { Origin: WEB }, body: JSON.stringify({ sub: m.sub, mensajes: mensajes.slice(0, 3) }) }), env, ctx);
  assert.equal(r.status, 202); await esperar; assert.deepEqual(vistos.slice(0, 2), ['A', 'B']);
  assert.equal((await w.fetch(new Request('https://x/?push=simular', { method: 'POST', headers: { Origin: WEB }, body: JSON.stringify({ sub: { endpoint: 'https://evil.example.com/' }, mensajes: [{ titulo: 'x' }] }) }), env, { waitUntil() {} })).status, 202);   // se acepta la petición, pero no se envía nada fuera de los servicios de avisos
  assert.equal((await w.fetch(new Request('https://x/?push=simular', { method: 'POST', headers: { Origin: WEB }, body: JSON.stringify({ sub: m.sub, mensajes: [] }) }), env, {})).status, 400);
});

// ── Elecciones de cada móvil y envío por nadador y tipo ──
class KVFalso {
  constructor() { this.m = new Map(); }
  async put(k, v) { this.m.set(k, v); }
  async get(k, t) { const v = this.m.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = '' } = {}) { return { keys: [...this.m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; }
}
const envKV = () => Object.assign({ AVISOS: new KVFalso(), AVISOS_CLAVE: 'clave-de-prueba' }, env);
const post = (accion, cuerpo, { origen = WEB, clave } = {}) => new Request(`https://x/?push=${accion}`, { method: 'POST', headers: Object.assign({ Origin: origen }, clave ? { 'X-Clave-Avisos': clave } : {}), body: JSON.stringify(cuerpo) });

test('avisos: alta, estado y baja guardan solo la dirección anónima y las elecciones', async () => {
  const e = envKV(), m = await movil();
  let r = await w.fetch(post('alta', { sub: m.sub, ids: ['6200218', 'x', '12'], tipos: { res: false } }), e, {});
  assert.equal(r.status, 200); const a = await r.json();
  assert.deepEqual(a.ids, ['6200218']); assert.deepEqual(a.tipos, { antes: true, res: false, resumen: true, series: true, semana: true, club: true });
  assert.equal(e.AVISOS.m.size, 1);
  const guardado = JSON.parse([...e.AVISOS.m.values()][0]); assert.deepEqual(Object.keys(guardado).sort(), ['cats', 'ids', 'sr', 'sub', 't', 'tipos']);   // nada de nombres ni teléfonos
  r = await w.fetch(post('estado', { endpoint: m.sub.endpoint }), e, {}); assert.deepEqual((await r.json()).ids, ['6200218']);
  assert.equal((await w.fetch(post('alta', { sub: m.sub, ids: [] }, { origen: 'https://otra.web' }), e, {})).status, 403);
  assert.equal((await w.fetch(post('alta', { sub: { endpoint: 'https://evil.example.com/x', keys: { p256dh: 'a', auth: 'b' } } }), e, {})).status, 400);
  await w.fetch(post('baja', { endpoint: m.sub.endpoint }), e, {}); assert.equal(e.AVISOS.m.size, 0);
});

test('avisos: el envío llega solo a quien sigue a ese nadador y quiere ese tipo; sin clave no se envía', async () => {
  const e = envKV(), A = await movil(), B = await movil(), C = await movil(), recibidos = [];
  await w.fetch(post('alta', { sub: A.sub, ids: ['111'], tipos: {} }), e, {});
  await w.fetch(post('alta', { sub: Object.assign({}, B.sub, { endpoint: 'https://web.push.apple.com/B' }), ids: ['111'], tipos: { res: false } }), e, {});
  await w.fetch(post('alta', { sub: Object.assign({}, C.sub, { endpoint: 'https://web.push.apple.com/C' }), ids: ['222'], tipos: {} }), e, {});
  globalThis.fetch = async (u, o) => { recibidos.push(u); return new Response(null, { status: u.endsWith('/x') ? 201 : 201 }); };
  assert.equal((await w.fetch(post('enviar', { mensajes: [{ tipo: 'res', ids: ['111'], titulo: 'T' }] }, { origen: '', clave: 'mala' }), e, {})).status, 401);
  assert.equal(recibidos.length, 0);
  const r = await w.fetch(post('enviar', { mensajes: [{ tipo: 'res', ids: ['111'], titulo: 'Resultado', cuerpo: 'c' }, { tipo: 'club', titulo: 'Aviso del club' }] }, { origen: '', clave: 'clave-de-prueba' }), e, {});
  const j = await r.json(); assert.equal(j.suscritos, 3);
  assert.equal(recibidos.filter(u => u === 'https://web.push.apple.com/x').length, 2);   // A recibe el resultado y el aviso del club
  assert.equal(recibidos.length, 4);   // A: resultado + club · B y C: solo el aviso del club (B no quiere resultados; C no sigue a ese nadador)
  assert.equal(j.enviados, 4);
});

test('avisos: un móvil dado de baja por el navegador (410) se borra solo', async () => {
  const e = envKV(), A = await movil();
  await w.fetch(post('alta', { sub: A.sub, ids: ['111'] }), e, {});
  globalThis.fetch = async () => new Response(null, { status: 410 });
  const j = await (await w.fetch(post('enviar', { mensajes: [{ tipo: 'antes', ids: ['111'], titulo: 'x' }] }, { origen: '', clave: 'clave-de-prueba' }), e, {})).json();
  assert.equal(j.borrados, 1); assert.equal(e.AVISOS.m.size, 0);
});

test('avisos: «esta semana», series generales y avisos del club van por categoría; los personales, por nadador', async () => {
  const e = envKV(), A = await movil(), B = await movil(), C = await movil(), D = await movil(), recibidos = [];
  const alta = (m, host, o) => w.fetch(post('alta', Object.assign({ sub: Object.assign({}, m.sub, { endpoint: 'https://web.push.apple.com/' + host }) }, o)), e, {});
  await alta(A, 'alevin', { ids: ['111'], cats: ['ALE'] });
  await alta(B, 'infantil', { ids: ['222'], cats: ['INF'] });
  await alta(C, 'sin', { ids: [], cats: [] });
  await alta(D, 'sinsemana', { ids: ['111'], cats: ['ALE'], tipos: { semana: false } });
  globalThis.fetch = async (u) => { recibidos.push(u.split('/').pop()); return new Response(null, { status: 201 }); };
  const enviar = async mensajes => { recibidos.length = 0; await w.fetch(post('enviar', { mensajes }, { origen: '', clave: 'clave-de-prueba' }), e, {}); return [...recibidos].sort(); };
  assert.deepEqual(await enviar([{ tipo: 'semana', cats: ['ALE'], titulo: 'Esta semana hay competición' }]), ['alevin']);           // solo Alevín (D la quitó; C no sigue a nadie)
  assert.deepEqual(await enviar([{ tipo: 'semana', cats: [], titulo: 'Todas las categorías' }]), ['alevin', 'infantil', 'sin']);   // sin categorías: a todos los que lo quieren
  assert.deepEqual(await enviar([{ tipo: 'club', cats: ['INF'], titulo: 'Club' }]), ['infantil', 'sin']);   // el aviso del club por categoría llega también a quien aún no sigue a nadie
  assert.deepEqual(await enviar([{ tipo: 'series', ids: ['111'], titulo: 'Series' }]), ['alevin', 'sinsemana']);                // personal: quien sigue al 111
});

// ── Entrenadores: inicio de sesión de Google (el del Modo entrenador) ──
const b64j = o => Buffer.from(JSON.stringify(o)).toString('base64url');
async function tokenDe(par, kid, extra = {}, alg = 'RS256') {
  const ahora = Math.floor(Date.now() / 1000), cab = b64j({ alg, kid, typ: 'JWT' });
  const car = b64j(Object.assign({ aud: 'cronometro-cna', iss: 'https://securetoken.google.com/cronometro-cna', sub: 'u1', iat: ahora - 5, exp: ahora + 3600, email: 'Entrenador@Club.es', email_verified: true }, extra));
  const firma = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, Buffer.from(cab + '.' + car))).toString('base64url');
  return `${cab}.${car}.${firma}`;
}
test('entrenadores: envían avisos del club con su cuenta de Google aprobada; el resto, no', async () => {
  const rsa = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = Object.assign(await crypto.subtle.exportKey('jwk', rsa.publicKey), { kid: 'k1', alg: 'RS256' });
  const e = envKV(), m = await movil(); delete e.AVISOS_CLAVE;   // sin clave: solo entra quien tiene sesión de entrenador
  await w.fetch(post('alta', { sub: m.sub, ids: [], cats: [] }), e, {});
  let ficha = { fields: { aprobado: { booleanValue: true } } }, recibidos = [], fichaPedida;
  globalThis.fetch = async (u, o) => {
    if (String(u).includes('securetoken@system.gserviceaccount.com')) return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
    if (String(u).includes('firestore.googleapis.com')) { fichaPedida = String(u); return ficha ? new Response(JSON.stringify(ficha), { status: 200 }) : new Response('{}', { status: 403 }); }
    recibidos.push(u); return new Response(null, { status: 201 });
  };
  const enviar = async (tk, mensajes, origen = WEB) => w.fetch(new Request('https://x/?push=enviar', { method: 'POST', headers: { Origin: origen, Authorization: 'Bearer ' + tk }, body: JSON.stringify({ mensajes }) }), e, {});
  const club = [{ tipo: 'club', titulo: 'Aviso del club', cuerpo: 'Mañana no hay entreno' }];
  const bueno = await tokenDe(rsa, 'k1');
  let r = await enviar(bueno, club); assert.equal(r.status, 200); assert.equal((await r.json()).enviados, 1); assert.equal(recibidos.length, 1);
  assert.ok(fichaPedida.endsWith('/entrenadores/entrenador%40club.es'), 'busca su ficha por el correo en minúsculas');
  // un entrenador solo manda avisos del club, y de uno en uno
  recibidos.length = 0; r = await enviar(bueno, [{ tipo: 'res', ids: ['1'], titulo: 'Falso' }]); assert.equal(r.status, 400); assert.equal(recibidos.length, 0);
  // rechazos: sin aprobar, firma ajena, caducado, correo sin verificar, otro proyecto, otra web
  ficha = null; assert.equal((await enviar(bueno, club)).status, 403); ficha = { fields: { aprobado: { booleanValue: true } } };
  ficha = { fields: { aprobado: { booleanValue: true }, bloqueado: { booleanValue: true } } }; assert.equal((await enviar(bueno, club)).status, 403); ficha = { fields: { admin: { booleanValue: true } } };
  assert.equal((await enviar(bueno, club)).status, 200);
  const otra = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  for (const tk of [await tokenDe(otra, 'k1'), await tokenDe(rsa, 'k1', { exp: 1 }), await tokenDe(rsa, 'k1', { email_verified: false }), await tokenDe(rsa, 'k1', { aud: 'otro' }), 'basura']) assert.equal((await enviar(tk, club)).status, 401);
  assert.equal((await enviar(bueno, club, 'https://otra.web')).status, 401);
});

test('dominio propio: el Worker acepta el origen que se indique en WEBS_CLUB (y vuelve al de siempre sin la variable)', async () => {
  const nuevo = 'https://club.ejemplo.org';
  const op = origen => new Request('https://x/?push=prueba', { method: 'OPTIONS', headers: { Origin: origen } });
  assert.equal((await w.fetch(op(nuevo), { ...env, WEBS_CLUB: nuevo, WEB_CLUB: nuevo + '/' })).headers.get('Access-Control-Allow-Origin'), nuevo);
  assert.equal((await w.fetch(op(nuevo), env)).headers.get('Access-Control-Allow-Origin'), 'https://andresvazquez11.github.io', 'sin la variable, solo el origen de siempre');
  assert.equal((await w.fetch(op(WEB), env)).headers.get('Access-Control-Allow-Origin'), WEB);
});

test('avisos: una serie terminada solo llega a quien pidió esa serie (y se guarda saneada)', async () => {
  const e = envKV(), A = await movil(), B = await movil(), recibidos = [];
  let r = await w.fetch(post('alta', { sub: A.sub, ids: [], sr: ['3186|Series-13|2', 'mala<>clave', '3186|Series-13|3'] }), e, {});
  assert.deepEqual((await r.json()).sr, ['3186|Series-13|2', '3186|Series-13|3']);
  await w.fetch(post('alta', { sub: Object.assign({}, B.sub, { endpoint: 'https://web.push.apple.com/B' }), ids: [], sr: ['3186|Series-13|3'] }), e, {});
  globalThis.fetch = async (u) => { recibidos.push(u); return new Response(null, { status: 201 }); };
  r = await w.fetch(post('enviar', { mensajes: [{ tipo: 'res', sr: ['3186|Series-13|2'], titulo: 'Serie 2 terminada', cuerpo: 'c' }] }, { origen: '', clave: 'clave-de-prueba' }), e, {});
  assert.equal((await r.json()).enviados, 1);   // solo A pidió la serie 2
  r = await w.fetch(post('estado', { endpoint: A.sub.endpoint }), e, {}); assert.deepEqual((await r.json()).sr, ['3186|Series-13|2', '3186|Series-13|3']);
});
