/* PDF corto «Cómo instalar la app del club» → instalar-app.pdf en la raíz de la web.
   Uso: PLAYWRIGHT_DIR=<node_modules/> node docs/instalar-app/generar.mjs */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.PLAYWRIGHT_DIR || import.meta.url);
const { chromium } = require('playwright');
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const br = await chromium.launch(), p = await br.newPage();
await p.goto('file://' + path.join(AQUI, 'instalar-app.html')); await p.waitForTimeout(1000);
await p.pdf({ path: path.join(AQUI, '..', '..', 'instalar-app.pdf'), format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '12mm', left: '14mm', right: '14mm' } });
await br.close(); console.log('PDF listo');
