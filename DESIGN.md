---
version: 1
name: CNA-design
description: Sistema visual del Club Natación Axarquía. Web de estadísticas para padres y entrenadores que se siente "dentro de una piscina", pero con la seriedad de una web de competición. Modo por defecto "Acuático" (piscina real de noche, paneles oscuros legibles) y modo opcional "Agua clara" (la misma piscina a pleno sol, tarjetas blancas). El amarillo del logo es el único acento cálido.
---

# DESIGN.md · Club Natación Axarquía

Este archivo describe **cómo se ve** todo lo del CNA (la web de estadísticas y cualquier pieza nueva).
Un agente o diseñador que lo lea debe poder construir una pantalla nueva que parezca del club sin preguntar.

## 1. Tema visual

- **Sensación:** estar en el mundo de la natación — agua, luz, carriles, gorro del club.
- **Tono:** serio y elegante. Son datos de competición; nada de dibujos ni de aire infantil.
- **Regla de oro:** el agua y las fotos van **de fondo y en portadas**; los datos van **siempre sobre una superficie limpia** con buen contraste. Nunca texto directamente sobre agua o sobre una foto.
- **Prohibido:** emojis como iconos, dibujos de nadadores, gotas o burbujas encima del contenido, corcheras de colores decorativas, sombras pesadas, más de un color de acento cálido.

## 2. Dos modos

| | Agua clara (botón «Claro») | Acuático (por defecto) |
|---|---|---|
| Idea | La misma piscina, a pleno sol | Piscina de competición, agua profunda |
| Fondo | azulejos `#8fdcf1` con junta blanca, reflejos de sol y carril azul `#1666a8` suave; sin manchas violetas ni rosas | azulejos del fondo vistos a través del agua, reflejos de luz finos, **línea negra del carril** y luces aurora (turquesa, violeta, azul, rosa); base `#05365f → #032a4d` |
| Cabecera | azul marino del club `#0a2a66 → #0b479f`, letra blanca, botón de modo amarillo | `#050f2b` |
| Superficie de datos | blanco liso, sombra azulada; **nada de letra suelta sobre los azulejos** | `rgba(3,22,44,.82)` + desenfoque, borde `rgba(255,255,255,.08)` |
| Portada | foto con su color, velo azul y título en blanco | foto con velo azul noche |
| Texto principal | `#07264a` | `#eaf6ff` |
| Texto secundario | `#36546b` | `#bcd8ea` |
| Botón elegido | azul liso `#0b4db3`, letra blanca | degradado `#6ee7ff → #a78bfa` |
| Enlaces | `#0a4fb0` | `#7fe3ff` (activo en barra: `#ffd400`) |
| Barra inferior | blanca; el activo, azul con raya amarilla | `#050f2b` |

El modo elegido se recuerda en el dispositivo; sin elección, se abre en Acuático. **La piscina, el cristal y las luces son la identidad de la web (decidido por el usuario el 22-dic-2026): no aplanarlos.** En el ordenador el agua se mueve y se agita al tocar; en el móvil el fondo está quieto (calentaba el teléfono) y quieto también con `prefers-reduced-motion`. Los gráficos se dibujan al verse, con un destello en la punta de la línea (`vivo.js`, `graficos.js`).

## 3. Color

- **Acento del club:** amarillo `#ffd400` (sale del logo). Solo para lo importante: botón de modo, podios, top de España/Andalucía, aro del avatar. Nunca para fondos grandes.
- **Mejora / positivo:** `#0a7040` sobre `#dcf7ea` (claro) · `#5ee6a8` sobre `rgba(52,211,153,.15)` (acuático).
- **Empeora / lo que falta:** naranja `#b24300` (claro) · `#ff9466` (acuático). El amarillo ya no significa «peor».
- **Aviso** (entrenos, simulacros): `#8c5f00` (claro) · `#ffd400` (acuático).

### Reglas de los tiempos (decididas por el usuario el 26-dic-2026; valen para TODA la página y para lo que se añada)

| Qué es | Cómo se ve | En el código (`pipeline/web/tiempos.js`) |
|---|---|---|
| Tiempo nadado | color del texto principal, negrita, con coma: `2:12,96` | `tFmt` / `fmt` |
| Baja (mejora) | **verde y con «−»**: `−4,12 s` | `difH(d)` |
| Sube (empeora) | **naranja y con «+»**: `+0,23 s` | `difH(d)` |
| Lo que falta para una mínima u objetivo | naranja, sin signo, tras «faltan» | `faltaH(cs)` |
| Lo que le sobra | verde, sin signo, tras «sobran» | `sobraH(cs)` |
| Previsión (no nadado) | amarillo (azul en claro), cursiva y con serifa; a rayas en gráficas | clase `.p-pv` |
| Lo normal a su edad | blanco (azul muy oscuro en claro), **a puntos** en gráficas | `--p-claro` + `.p-ref` |
| Tramos de una carrera | barras hasta 4 tramos; **desde 8 (400, 800, 1500), líneas**: abajo = más rápido y se lee al deslizar. Una diferencia de un minuto o más se escribe «+1:18,90», no «+78,90 s» | `tramos()` / `tramosLargos()`, `tSeg()` |
| El nivel del club | bloque de Club bajo el buscador: puesto de España y de Andalucía según cuántos nadadores son más rápidos que lo normal para su edad (ranking completo de la 25-26, clubes con 40 nadadores o más). Siempre se dice que es una cuenta nuestra, no una clasificación oficial | `PANEL.nivelClub()`, `pipeline/nivel-club.mjs` |
| Nuestros destacados | Club: entre el 3 % más rápido de su edad, por categoría con el 10 %, y de dónde venimos. Todo número abre la lista de quiénes son (`panel/nivel.json`, se carga al pulsar); de otros clubes, solo totales. Cuenta en `nivel-club.mjs`; la evolución, en `nivel_historia.json` (se rehace con `nivel-historia.mjs`) | `vistas/panel.js` |
| La película del club | `#nadador/<id>/pelicula` (`pelicula-nadador.js`), «En qué destaca»: carrera de barras de las pruebas de un nadador, mes a mes, con las temporadas terminadas; un color por estilo; sin muñecos ni gráficas que ya estén en la ficha. Las del club (se cambia con los botones de arriba, tocando la tarjeta que asoma a la derecha o deslizando el dedo): `#club/pelicula/<cuál>`, con entrada directa a cada una desde «El club en movimiento», arriba en la página Club, justo debajo de los botones. Cada animación mide lo que queda libre (`libre()`) y entra entera en la pantalla del móvil con sus mandos. Son carreras que **se acumulan** (podios, top 10 y podios por categoría) y las curvas del club. Corren día a día, un color por barra, aro amarillo = sigue en el club, corona para quien va primero; chispas solo al adelantar y al final. Lo que no se acumula no va en carrera. Quien se retira se queda en gris con su edad; quien compite en otro club va a rayas, con el club y la edad, hasta que lo deja (comprobado con el ranking completo). «El club»: una calle por categoría y cada punto es un nadador (naranja sale, amarillo sube de categoría, verde entra). Se ve como vídeo (por defecto) o «Paso a paso», temporada a temporada; tocar una barra, una curva o la piscina abre su detalle. «España»: nuestro nivel frente a otros clubes. Solo temporadas cerradas | `vistas/pelicula.js` |
| Franjas por edad | dos por encima de lo normal (10 y 25 % más lentos) y tres por debajo (25, 10 y 3 % más rápidos), más intensas cuanto más rápido; el número a la derecha, **sin leyenda**. Siempre con todos los nadadores del ranking, nunca con los de «Comparar» | `franjasEdad()` + `--p-banda` |
| Lo esperado, referentes y rivales | azul | `--p-otro` |
| El mejor de toda la prueba | morado, solo en los resultados en directo | `.tt-mor` |
| Distancia a otros (podio, ganador) | negrita sin color ni signo | `tSeg(cs)` |

- **Textos escritos:** el párrafo va en el color secundario para que destaquen los tiempos; cada prueba, en una etiqueta con el color de su estilo (`.prb`). Lo hace `tPintarTexto` al mostrarlos: los textos guardados no se tocan.
- `pipeline/web/tests/tiempos.test.mjs` vigila estas reglas: si un cambio escribe segundos a mano o vuelve a juntar dos colores, falla.

- **Color de cada estilo** (franja vertical de 4 × 14 px junto al nombre de la prueba):

  | Libre | Espalda | Braza | Mariposa | Estilos |
  |---|---|---|---|---|
  | `#0a6cff` | `#0f9d8a` | `#e0861a` | `#8b3fd9` | `#475569` (acuático `#94a3b8`) |

- **Podios en campeonatos** (relleno de la etiqueta): oro `#ffe066 → #f2c200`, plata `#eef1f4 → #c9d1d9`, bronce `#f2c19a → #d48b55`; otro puesto: `#0a5fe0` con texto blanco (acuático `#8fd0f2` con texto `#05365f`).

## 4. Niveles: España, Andalucía, Málaga

- **España:** bandera dibujada (rojo `#AA151B` / amarillo `#F1BF00` / rojo), 18 × 12 px.
- **Andalucía:** bandera dibujada (verde `#007A3D` / blanco / verde), 18 × 12 px.
- **Málaga:** **punto azul** `#2E86C9` + la palabra "Málaga". Sin bandera ni escudo.
- Las banderas son SVG propios (no emoji: en Windows el emoji 🇪🇸 sale como «ES»).

### Ranking ≠ Campeonato (siempre distinguibles)

| | Ranking (cambia cada semana) | Campeonato (resultado de una competición) |
|---|---|---|
| Forma | etiqueta con **borde fino** (`1.5px #b9dbe6`; acuático `rgba(255,255,255,.22)`), fondo blanco/transparente | etiqueta **rellena** (oro/plata/bronce o azul) |
| Icono | barras de ranking | copa |
| Texto | "8º ranking España · 50 Braza" | "2º Cto. Andalucía · 100 Braza" |

## 5. Tipografía

- Familia del sistema: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif` (sin fuentes externas).
- Todos los tiempos y números con `font-variant-numeric: tabular-nums`.

| Uso | Tamaño | Peso | Extra |
|---|---|---|---|
| Número protagonista (mejor marca) | 38–40 px | 800 | `letter-spacing:-.03em` |
| Título de pantalla | 24–26 px | 800 | |
| Nombre del nadador | 21–26 px | 800 | |
| Etiqueta de sección | 11 px | 800 | MAYÚSCULAS, `letter-spacing:.04em` |
| Antetítulo ("Mi nadador", "Temporada 26-27") | 10 px | 800 | MAYÚSCULAS, `letter-spacing:.14em` |
| Texto de tarjeta | 11.5–13 px | 400 / 700 para lo destacado | |
| Barra inferior | 9.5 px | 700 | |

## 6. Iconos

- **Línea**, rejilla de 24 px, trazo 1.75 px, puntas y uniones redondeadas, `fill:none`, color heredado.
- Familia: nadador (Mi nadador), cronómetro (marcas), tendencia (evolución), barras (rankings), bandera de meta (mínimas/objetivo), carriles, flechas de relevo, grupo (club), balanza (comparar), medalla (destaca), copa (campeonatos), diana (a mejorar), lupa, gota (cambio de modo), reloj con flecha (historia).
- **Los estilos no llevan icono:** se marcan con la franja de color (§3).

## 7. Fotos

- Fotos reales del club (carpeta "fotos entreno CNA"), **preferiblemente donde se ve el gorro del CNA**.
- **Solo en portadas** (cabecera de sección, ~250–300 px de alto en móvil), con degradado que funde la foto con el fondo hacia abajo y el título encima de la zona fundida.
- **"Mi nadador" usa una foto genérica igual para todos, sin cara** (gorro del CNA de espaldas). Nunca fotos personales por nadador.
- Asignación actual: Mi nadador → gorro de espaldas junto a la corchera · Club → mariposa de frente · Campeonatos → el agua rompiendo con el gorro · fondo del modo acuático → agua rompiendo de cerca (sin personas).
- Optimizadas (≤ 200 KB cada una, ~1400 px de ancho); nunca detrás de datos.

## 8. Formas y espacio

- Radios: tarjetas 16 px · accesos directos 14 px · etiquetas y botones redondos 99 px · banderas 2 px.
- Margen lateral en móvil 14 px; separación entre tarjetas 10 px; padding de tarjeta 12 px.
- Sombra solo en claro y muy suave: `0 4px 18px rgba(8,80,110,.08)`.

## 9. Componentes clave

- **Cabecera:** logo real del CNA (redondo, 34 px) + buscador + botón de modo.
- **Tarjeta "Su mejor momento":** número protagonista + píldora de mejora + prueba con franja de estilo + niveles con bandera.
- **Listas "Dónde destaca" / "Para seguir mejorando":** icono de línea o bandera a la izquierda, frase normal con lo importante en negrita, separadores finos.
- **Accesos directos:** rejilla de 4 columnas (2 en Club), icono + nombre corto.
- **Barra inferior:** 4 secciones con icono de línea; la activa en azul (claro) o amarillo (acuático).
