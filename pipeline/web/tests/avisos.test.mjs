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
