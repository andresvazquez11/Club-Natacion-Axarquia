# Medidas del nadador (prototipo, 18-dic-2026)

Página `medidas/index.html`. Con 2 fotos por nadador (frente en cruz + perfil) saca 14 medidas del cuerpo, las guarda
y construye un esqueleto 3D a escala. Pensada para que el análisis de vídeo cargue las medidas de cada nadador.

**Privacidad:** la foto se analiza en el móvil (MediaPipe, el mismo modelo del entreno en seco) y NO se guarda ni se envía.
Solo se guardan números, en el navegador (`localStorage`, clave `cna_medidas`). Los nadadores son los mismos que los del
entreno en seco (clave `cna_nadadores`, mismo origen).

## Montaje (una vez)
1. Pared lisa y despejada. Pega **dos pegatinas de colores** (cinta de carrocero de color) a **exactamente 100 cm** una de otra, en horizontal, a la altura del pecho. Mide con cinta métrica de centro a centro.
2. Marca en el suelo una línea para los talones, pegada a la pared, y otra a **3 m** para las patas del trípode.
3. Móvil en un trípode, **recto** (usa el nivel del móvil), a la altura del pecho del nadador, siempre con el mismo zoom, en vertical.
4. Opcional: cinta métrica pegada en vertical en la pared para la altura «de verdad».

## Con cada nadador (~2 min)
1. Abre la página, pestaña **Medir**, elige al nadador (o «Nuevo nadador»).
2. Mídele la altura con la cinta (de pie, descalzo, talones y espalda en la pared) y escríbela. Peso y altura sentado, si los quieres.
3. **Foto 1, de frente, brazos en cruz**: espalda en la pared, brazos horizontales y estirados, bañador o ropa ajustada. Que se vean las dos pegatinas.
4. En la página, toca **«Escala: marca 1»** y luego la pegatina izquierda; después **«marca 2»** y la derecha. Comprueba que pone 100 cm.
5. Revisa los demás puntos (la IA los coloca sola): coronilla, barbilla, suelo, hombros, codos, muñecas, **punta del dedo corazón**, caderas, rodillas, tobillos. Arrastra los que estén mal (sale una lupa). Acerca la foto con «＋ Acercar» si hace falta.
6. **Foto 2, de perfil**: igual, de lado, brazos caídos, con las pegatinas visibles. Marca otra vez las 2 pegatinas y revisa coronilla, barbilla, hombro, cadera, talón, punta del pie y suelo.
7. En **4 Resultado**: mira los avisos amarillos (izquierda/derecha muy distintas, altura de fotos distinta de la de la cinta). Corrige a mano lo que haga falta y pulsa **Guardar medidas**.
8. Repetir cada 3-4 meses: se guarda una medida por fecha y no se pisa la anterior.

## Opción: vídeo de giro de 360° (en vez de 2 fotos)
En los pasos 2 y 3 hay un botón **«🎬 Desde un vídeo (giro)»**. El nadador gira **despacio sobre sí mismo (una vuelta en ~15 s, brazos en cruz o en A)**
frente al móvil fijo en el trípode y con las pegatinas de escala visibles. La página busca sola el fotograma más de frente (hombros más anchos)
y el más de perfil (hombros más estrechos), te los propone y los puedes cambiar con la barra y los botones de fotograma.
Después se marca la escala y se revisan los puntos igual que con una foto. Un solo vídeo sirve para el paso 2 y el 3 (se elige dos veces).
Requisitos: que el nadador gire en el mismo sitio (misma distancia a la pared y a la cámara) y que se vea la cara en los fotogramas de frente.
Cámara 360 (Insta360 X4): hay que exportar el vídeo como **plano normal** (reencuadrado) desde su app; el vídeo 360 en bruto no vale para esta página.
Probado solo con un vídeo de prueba (la búsqueda automática encontró un fotograma; no hay prueba con un niño girando).

## Cómo usar las medidas en el análisis de vídeo
Desde cualquier página del mismo origen: `CNAMedidas.ultima(idNadador, "2027-01-15")` devuelve la medida más cercana a esa fecha
(`altura, envergadura, brazo, antebrazo, mano, muslo, pierna, pie, anchoHombros, anchoCaderas, alturaCabeza, tronco, alturaSentado, peso`, en cm y kg).
La función `esqueleto(m)` de esta página muestra cómo se arma el esqueleto (hay que extraerla a un módulo común al hacer el análisis).

## Qué NO está probado
- No hay prueba con un niño real ni comparación con cinta métrica: **hay que medir con cinta a 5-6 nadadores y comparar** antes de fiarse (error esperado 1-2 cm, sin verificar).
- Precisión limitada de mano y pie; el cuello y el tobillo del 3D son estimaciones.
- Solo en este móvil: para pasar medidas a otro, «Exportar» e «Importar».
- Aún sin enlace desde la web del club ni acceso de entrenador (decidido: solo entrenadores; hablar de dónde se guarda si se quiere compartir).
