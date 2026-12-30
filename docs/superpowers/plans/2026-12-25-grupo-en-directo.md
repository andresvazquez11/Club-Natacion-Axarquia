# Mi grupo en el directo — plan

**Spec:** docs/superpowers/specs/2026-12-25-grupo-en-directo-design.md

1. `pipeline/web/vistas/grupo.js` (nuevo) + `tests/grupo.test.mjs`: `dirGrupoCarreras(c, ids)`, `dirVista(hayMios)`, `dirVistaHTML`, `dirGrupoHTML(c, g)`. Añadir a `JS_ORDEN`.
2. `directo.js`: selector y vista en `vistaDirecto`; `tarjeta.js`: `grupoEditar(c, fecha, alGuardar)`. Estilos.
3. Rehacer páginas en local y probar en móvil con la jornada del 19/12 (simulada a medias). No subir sin preguntar.

**Casos a cuidar:** nadador del grupo que no nada; dos del grupo en el mismo relevo; resultado sin publicar de una serie ya pasada; sesiones en paralelo; refresco que no mueva la pantalla; grupo vacío.
