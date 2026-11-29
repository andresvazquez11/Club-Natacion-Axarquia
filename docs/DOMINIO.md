# Cambiar a un dominio propio (preparado)

La dirección pública de la web está **en un solo sitio**: `sitio.json`
(`url` = dirección completa con barra final, `origenes` = dominios sin ruta).
Hoy: `https://andresvazquez11.github.io/Club-Natacion-Axarquia/`.

## Qué usa ya esa dirección (no hay que tocar nada más)
- **Web (todo lo que se comparte):** las imágenes de WhatsApp, los enlaces y el pie usan la dirección **desde la que se abre la web**; con el dominio nuevo salen solos con él.
- **Calendario (`ics/*.ics`):** lo genera `pipeline/fan_directo.py` con `sitio.json` y se reescribe en el siguiente directo.
- **Correo de resumen** (`pipeline/generar.py`) y **aviso de solicitudes** (`.github/scripts/avisar_solicitudes.py`).
- **Manual (`manual.pdf`) y guía de instalación (`instalar-app.pdf`):** el texto lleva `{{SITIO}}` y los scripts lo rellenan con `sitio.json`.
- **Rutas relativas** (`manifest.webmanifest`, `sw.js`, `ics/…`, `carreras/…`): funcionan en cualquier dominio.

## Pasos el día del cambio
1. **GitHub Pages:** Settings → Pages → *Custom domain* y activar *Enforce HTTPS*. Se crea el archivo `CNAME` en la raíz. En el DNS del dominio: `CNAME` de `www` a `andresvazquez11.github.io`, y para el dominio sin `www` los 4 registros `A` de GitHub Pages (185.199.108.153, .109.153, .110.153, .111.153).
   GitHub redirige solo la dirección antigua (`github.io/Club-Natacion-Axarquia/…`) a la nueva, así que los enlaces ya compartidos siguen funcionando.
2. **`sitio.json`:** poner `url` (con barra final) y `origenes`. Si el dominio es la raíz (sin `/Club-Natacion-Axarquia/`), la `url` es `https://dominio/`.
3. **Worker del directo (`directo-proxy/wrangler.toml`):** cambiar `WEB_CLUB` y `WEBS_CLUB` (varios orígenes separados por comas: conviene dejar también el de GitHub unos días) y publicar: `cd directo-proxy && npx wrangler deploy`. Sin esto, la web nueva **no podrá activar avisos ni enviar avisos** (el Worker solo acepta los orígenes de `WEBS_CLUB`).
4. **Worker de la consola (`consola-worker/wrangler.toml`):** cambiar `PANTALLA_URL` a `…/cronometro/pantalla.html` del dominio nuevo y publicar.
5. **Firebase (Authentication → Configuración → Dominios autorizados):** añadir el dominio nuevo. Sin esto, el acceso con Google de los entrenadores (Modo entrenador, enviar avisos, cronómetro) falla en el dominio nuevo.
6. **Regenerar:** `python3 pipeline/rehacer_html.py`, `PLAYWRIGHT_DIR=<node_modules/> node docs/instalar-app/generar.mjs` y `node docs/manual/capturas.mjs …` (manual); los `.ics` se rehacen solos en el siguiente directo.
7. **Repasar:** `python3 pipeline/sitio.py --revisar` lista dónde queda escrita la dirección antigua. Quedan a propósito: los valores por defecto del Worker y de `familias.js` (por si no hay variables), los tests, `docs/PENDIENTE.md` y los manuales del cronómetro y del entreno en seco (`docs/manual-cronometro`, `entreno-seco/manual.html`, `cronometro/README.md`): se actualizan a mano cuando toque.

## Avisar a las familias (importante)
El navegador guarda **por dominio** lo que cada familia eligió y sus avisos. Al cambiar de dominio:
- **Hay que volver a elegir a su nadador** (el enlace `…/club.html?nadador=<licencia>` lo deja ya elegido).
- **Hay que volver a activar los avisos** desde la nueva dirección y volver a **instalar la app** en la pantalla de inicio (el icono antiguo apunta al dominio viejo).
Conviene mandar un mensaje por WhatsApp con la dirección nueva y la guía `instalar-app.pdf`.
