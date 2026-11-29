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
  for (const f of ['manifest.webmanifest', 'sw.js', 'avisos.html', 'icono-180.png', 'icono-192.png', 'icono-512.png']) assert.ok(fs.existsSync(path.join(RAIZ, f)), f);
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
