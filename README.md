<p align="center">
  <img src="assets/icon-192.png" alt="Bella Luna Pizza" width="160" height="160" />
</p>

<h1 align="center">Bella Luna Pizza</h1>

<p align="center">
  <strong>Turno nocturno · Contrato temporal</strong><br />
  Juego web de terror procedural: sobrevive de las 22:00 a las 06:00<br />
  en una pizzería donde las reglas importan más que la pizza.
</p>

<p align="center">
  <a href="https://bella-luna-pizza.nightowlstudio.workers.dev/"><strong>▶ Jugar gratis</strong></a> ·
  <a href="#demostración">Demostración</a> ·
  <a href="#cómo-jugar">Cómo jugar</a> ·
  <a href="#controles">Controles</a> ·
  <a href="#reglamento">Reglamento</a> ·
  <a href="#mecánicas">Mecánicas</a>
</p>

<p align="center">
  <a href="https://bella-luna-pizza.nightowlstudio.workers.dev/">https://bella-luna-pizza.nightowlstudio.workers.dev/</a>
</p>

---

## Sobre el juego

Trabajas el turno de noche en **Bella Luna Pizza**. La dueña no está. El horno no debe apagarse. Los clientes llegan… y no todos son humanos.

Es un survival horror en primera persona, ligero y jugable en el navegador: atiendes pedidos, vigilas el local y cumples el **reglamento**. Si lo rompes, el turno termina mal.

- **Duración:** ~4–5 minutos reales (turno de 22:00 → 06:00)
- **Género:** horror / reglas / atención
- **Plataforma:** navegador (HTML · CSS · JavaScript · Three.js)
- **Idioma:** español
- **Versión:** v0.9.8
- **Jugar gratis:** [bella-luna-pizza.nightowlstudio.workers.dev](https://bella-luna-pizza.nightowlstudio.workers.dev/)

Inspirado en juegos de “sigue las reglas” (tipo *No, I’m not a Human*, *Iron Lung* atmosférico, etc.), pero con sabor a pizzería de barrio a las tres de la madrugada.

---

## Demostración

Estas capturas muestran el turno nocturno de una versión anterior de Bella Luna Pizza.

<p align="center">
  <img src="assets/demo-menu.jpg" alt="Menú principal — Bella Luna Pizza bajo la luna" width="720" /><br />
  <em>Menú principal — turno nocturno · contrato temporal</em>
</p>

<p align="center">
  <img src="assets/demo-mostrador.jpg" alt="Vista del mostrador al inicio del turno" width="720" /><br />
  <em>Vista del mostrador — HORA, CORDURA y el local en silencio</em>
</p>

<p align="center">
  <img src="assets/demo-cliente.jpg" alt="Atendiendo a un cliente en el mostrador" width="720" /><br />
  <em>Cliente en el mostrador — decide si servir, rechazar o seguir la regla correcta</em>
</p>

<p align="center">
  <img src="assets/demo-horno.jpg" alt="Vista del horno y la cocina" width="720" /><br />
  <em>Cocina / horno — el fuego no debe apagarse</em>
</p>

---

## Cómo jugar

### Probar online (gratis)

Abre el juego en el navegador:

**[https://bella-luna-pizza.nightowlstudio.workers.dev/](https://bella-luna-pizza.nightowlstudio.workers.dev/)**

No requiere instalación.

### Requisitos

- Navegador moderno con soporte de **ES modules** y **WebGL** (Chrome, Firefox, Safari, Edge actuales)
- Un servidor HTTP local (los módulos ES no cargan bien abriendo el archivo a pelo con `file://`)

### Ejecutar en local

```bash
git clone https://github.com/LewisAngelo11/bella-luna-pizza.git
cd bella-luna-pizza
python3 -m http.server 8080
```

Abre [http://localhost:8080](http://localhost:8080).

También vale cualquier servidor estático (`npx serve`, Live Server de VS Code/Cursor, etc.).

### Gráficos y rendimiento

En **Gráficos**, el modo **Automáticos** adapta la resolución a la fluidez del juego. **Ahorro** reduce los píxeles que se dibujan por fotograma y **Alta resolución** prioriza la nitidez. El navegador guarda la elección para la próxima partida.

Los rostros tienen relieve y comparten la textura de grano del espectro con el local. El juego prepara los reflejos del suelo y las sombras de los muebles al cargar la sala. **Ahorro** omite la bruma bajo las lámparas. En **Automáticos**, la bruma se apaga si la escala de resolución baja al 80 % o menos y vuelve cuando se recupera la fluidez.

En los tres modos, la sombra del cliente sobre el mostrador depende de la visita. Para comprobar la diferencia en local, compara al repartidor [con sombra](http://localhost:8080/?preview=courier) y [sin sombra](http://localhost:8080/?preview=no_shadow&face=courier).

La [prueba de gráficos](http://localhost:8080/tests/render.html) comprueba los cambios de cliente, las interacciones y la resolución adaptativa. También muestra las llamadas de dibujo por escena.

La [prueba de rendimiento](http://localhost:8080/tests/performance.html) mide el comedor, la cocina, la pareja y la enfermera a 1280 × 720. Tras un calentamiento, muestra la mediana del tiempo por cuadro en siete lotes de ocho cuadros. Sirve para comparar versiones en el mismo equipo. Los FPS de la partida también dependen de la pantalla, el navegador y la resolución elegida.

### Jugar sin jumpscare

Desactiva **Jumpscare al perder** en el menú principal o en pausa. Si pierdes, verás «Perdiste» y los botones para reintentar o volver al menú de inmediato, sin animación, grito ni destello. Las reglas del turno siguen iguales.

El jumpscare está activado por defecto. El navegador recuerda tu elección para las siguientes partidas. El visor de desarrollo tiene sus propios controles.

### Modo desarrollador

Desde el menú principal en localhost, pulsa **Mayús + D** o toca **Modo desarrollador**. La pantalla reúne los simuladores de jueves, viernes y sábado, las sombras, los visores de clientes, pizzas y jumpscares, y las vistas previas del final. Pulsa **Esc** en esa pantalla para volver al menú principal.

### Vista previa de clientes

Abre [la vista previa local](http://localhost:8080/?preview=normal) y selecciona una anomalía en la tarjeta. **Anterior** y **Siguiente** o las flechas **←** y **→** cambian al cliente y conservan la anomalía. Hay once personajes porque [la pareja mayor](http://localhost:8080/?preview=couple) entra junta. Al seleccionar [Falso gerente](http://localhost:8080/?preview=manager) aparece siempre el hombre del delantal. Elige otra opción para volver a recorrer los personajes. Pulsa **Esc** para volver al modo desarrollador.

Al llegar, cada cliente elige al azar entre **«Hey there!»**, **«Hi!»**, **«Hello!»**, **«Good evening!»** y **«How are you?»**. Se excluyen la última frase que sonó en el local y las dos últimas de ese personaje. Cada personaje tiene su propio audio en inglés, generado previamente con Kokoro y guardado en `assets/audio/greetings/`. Los labios siguen la intensidad de cada grabación. La voz es la misma en todas las visitas de ese personaje, con independencia de la anomalía o del navegador. La boca se mueve solo durante el saludo y vuelve al reposo mientras el pedido sigue en la tarjeta. En la pareja, la mujer saluda y hace el pedido.

El visor empieza en silencio. Pulsa **Oír saludo** para escuchar otro saludo del mismo personaje u **Otro pedido** para cambiar la comanda. Después también escucharás el saludo al cambiar de cliente. La voz se interrumpe al pausar, salir del turno u ocultar la pestaña.

Si eliges piña, verás un pedido con piña a las [23:30](http://localhost:8080/?preview=early_pineapple) o a las [00:30](http://localhost:8080/?preview=pineapple). El diálogo del gerente es fijo. El reloj y las decisiones están desactivados en esta vista. Para probar la selección aleatoria y las reglas horarias sin abrir el navegador, ejecuta `node tests/customers.mjs`.

Pulsa **Rechazar** para probar la salida de cualquier cliente sin penalizaciones. Al terminar, vuelve al mostrador.

En [Ojos rojos](http://localhost:8080/?preview=red_eyes), pulsa **Dar pan de ajo**. Tras salir por la puerta, el cliente vuelve al mostrador para repetir la prueba.

### Vista previa de pizzas

Pulsa **Ver pizzas** en la vista de clientes o abre el [mostrador local](http://localhost:8080/?preview=pizza). Usa el selector o las flechas ← y → para cambiar de receta. **Esc** vuelve al modo desarrollador.

### Vista previa del jumpscare

El selector permite cambiar entre el espectro humano y [Velkhareth en su forma real](http://localhost:8080/?preview=jumpscare&form=velkhareth). En partida, la forma real aparece al perder el sábado desde las 03:00 hasta el cierre.

En el mismo selector, [Sábado · 03:00](http://localhost:8080/?preview=velkhareth) inicia las últimas tres horas con el local vacío y [Probar sombras](http://localhost:8080/?preview=shadows) congela el reloj y aísla las apariciones. Ambas pruebas conservan el progreso guardado. Pulsa **V** o toca **Sombra** para provocar un cruce en el comedor o la cocina, según hacia dónde mires. Si el navegador bloquea el audio al cargar, toca la pantalla para activarlo.

[Viernes · 02:00](http://localhost:8080/?preview=friday) inicia el simulador de la noche 5 con el local en orden y la cordura al máximo. La hora crítica acaba a las 05:00 y el turno continúa hasta las 06:00 con las reglas del viernes. Puedes reintentar desde las 02:00 sin modificar el progreso de campaña.

[Jueves · 03:00](http://localhost:8080/?preview=thursday) inicia la noche 4 con el local en orden y la cordura al máximo. La hora crítica acaba a las 04:00 y el turno continúa hasta las 06:00. Puedes reintentar desde las 03:00 sin modificar el progreso de campaña.

Toca **Ojos rojos fijos** u **Ojos rojo y blanco** para elegir la sombra del mostrador. También puedes usar **B** o **Mayús + B**, respectivamente. Dale **pan de ajo** a la primera y **rechaza** a la segunda. Una vez que puedes atenderla, pierdes diez puntos de cordura por cada tres segundos de espera. Al llegar y al retirarse, ambas sombras abren la puerta si está cerrada y apagan el horno si está encendido. En la fase completa, los plazos empiezan a contar al responder correctamente. Si al retirarse sigue pendiente alguna reparación, pierdes diez puntos de cordura una sola vez y el plazo de esa avería sigue corriendo.

Cada cruce dura entre 0,55 y 1,07 segundos. La sombra atenúa la iluminación del local un 80 %. Cuando se disipa la estela, las luces titubean una vez y recuperan su intensidad en 1,5 segundos. Ver la sombra resta hasta cinco puntos de cordura una sola vez y siempre deja al menos uno. El sábado el café tarda diez segundos en recargarse y recupera veinte puntos. A partir de las 03:00, el parpadeo quita diez puntos y puede empezar mientras haya una avería de cocina o una visita en el mostrador. Los plazos de la puerta, el horno y la espera de la sombra se detienen hasta que vuelva la luz. Ejecuta `node tests/velkhareth.mjs` con Node 22.15 o posterior para comprobar la transición y los cruces.

Abre el [visor local del jumpscare](http://localhost:8080/?preview=jumpscare). El espectro aparece quieto y el sonido empieza desactivado. **Reproducir animación** muestra una sola pasada de 3 segundos. **Activar sonido** habilita el grito para la próxima reproducción. Puedes silenciarlo de inmediato con **Desactivar sonido**.

La vista previa usa el mismo modelo, la misma animación y el mismo grito que la partida. El segundo grito completo dura 3,8 segundos y se aleja sobre la pantalla de derrota. La reverberación estéreo se desvanece durante 1,5 segundos más, para un total de 5,3 segundos. Volver al menú o reintentar interrumpe el eco.

**Detener** o **Esc** devuelve el modelo al reposo. En reposo, **Esc** vuelve al modo desarrollador. Al ocultar la pestaña se detiene la reproducción y se desactiva el sonido.

La [prueba de audio](http://localhost:8080/tests/audio.html) comprueba la sincronización, los niveles y el final del eco a 44,1 y 48 kHz sin reproducir sonido por los altavoces.

### Vista previa del epílogo

En un servidor local, abre la [carta final de la noche 5](http://localhost:8080/?preview=ending&night=5), el [exterior del epílogo](http://localhost:8080/?preview=postcredits) o la [secuencia desde la carta final](http://localhost:8080/?preview=postcredits&full=1). La vista previa no modifica el progreso guardado.

### Flujo de partida

1. Lee la carta de la dueña y las instrucciones.
2. Empieza el turno a las **22:00**.
3. Atiende clientes, responde al teléfono y reacciona a eventos del local.
4. Consulta el reglamento con **R** cuando lo necesites.
5. Sobrevive hasta las **06:00** para cobrar… y vivir.

---

## Controles

| Entrada | Acción |
|---|---|
| Mover el **ratón** | Mirar alrededor (cámara 3D) |
| **Click izquierdo** | Interactuar con congelador / horno / puerta |
| **Click derecho** | Girar: comedor ↔ cocina / puerta trasera |
| **F** | Abrir / cerrar congelador *(solo mirando al comedor)* |
| **H** | Encender / apagar horno *(solo mirando atrás)* |
| **D** | Abrir / cerrar cerrojo de la puerta trasera *(solo mirando atrás)* |
| **Espacio** (mantener) | Cerrar los ojos |
| **R** | Abrir / cerrar el reglamento |
| **Esc** | Pausar / reanudar |
| Botones del HUD | Clientes, teléfono, menús |

---

## Reglamento

El reglamento está en el juego (`js/rules.js`) y en el cajón del mostrador. **No son sugerencias.**

1. Si un cliente **no proyecta sombra**, no le sirvas. Ni le hables.
2. **Nunca** sirvas piña después de las **00:00**. Aunque lo pidan amablemente.
3. El **congelador** permanece cerrado. Si oyes golpes desde dentro: **ignóralos**.
4. No mires la **Mesa 6** más de **tres segundos** seguidos.
5. Si el **teléfono** suena **dos** veces, contesta. Si suena **tres**, cuelga al instante.
6. Clientes con **ojos rojos** reciben **pan de ajo**. Nunca pizza.
7. Si alguien dice «**el gerente me mandó**», miente. Recházalo.
8. Cuando **parpadeen las luces**, cierra los ojos hasta que se estabilicen.
9. Si un cliente sonríe con **demasiados dientes**, no mires su boca. Sirve y aparta la vista.
10. Después de las **02:00**, la **puerta trasera** debe permanecer cerrada con llave. Si se abre, ciérrala de inmediato.
11. El **horno** no debe apagarse. Si se apaga solo, enciéndelo de inmediato.
12. Si el **congelador se abre solo**, puede cerrarse solo… o no. Si no lo hace, ciérralo tú antes de **cinco segundos**.

> «Si algo se siente mal, probablemente lo esté.» — Señorita Luna

---

## Mecánicas

### Objetivo

Llegar a las **06:00** sin morir. Cada error grave puede acabar el turno al instante; errores menores suben el medidor de **cordura / miedo**.

### Clientes

La misma persona puede hacer un pedido normal o llegar sin sombra, con los ojos rojos o con demasiados dientes. Los pedidos cambian en cada visita. El juego evita repetir los tres últimos pedidos de comida del turno y el último de cada cliente. Solo el hombre del delantal puede decir «El gerente me mandó» y también puede venir a pedir una pizza.

Cualquier cliente puede pedir piña. La hora que cuenta es la del servicio. Si el pedido llegó a las 23:59 y el reloj ya marca las 00:00, hay que rechazarlo.

| Tipo | Qué hacer |
|---|---|
| **Normales** | Servir pizza (pedido habitual) |
| **Anomalías** | Aplicar la regla correcta: rechazar, pan de ajo, servir sin mirar la boca, etc. |

Acciones disponibles en el mostrador:

- Servir pizza  
- Dar pan de ajo  
- Servir sin mirar la boca  
- Rechazar / no servir  

Una anomalía mal atendida suele ser **muerte instantánea**. Un cliente normal mal atendido castiga la cordura.

### Local y eventos

Mientras atiendes, el local “vive”:

| Sistema | Qué pasa | Cómo responder |
|---|---|---|
| **Luces** | Parpadean | Mantén **Espacio** (ojos cerrados) hasta que paren |
| **Horno** | Puede apagarse solo | Gira atrás y enciéndelo (**H** / click) antes de que se enfríe del todo |
| **Congelador** | Golpes desde dentro | **No abras** |
| **Congelador** | Se abre solo | Puede cerrarse solo; si no, ciérralo tú a tiempo (**F**) |
| **Puerta trasera** | Tras las 02:00 puede abrirse sola | Ciérrala / echa el cerrojo (**D**) enseguida |
| **Teléfono** | 1 → 2 → 3 timbres | 2 = contestar · 3 = colgar |
| **Mesa 6** | Mirarla demasiado | Aparta la vista antes de 3 s |

### Curva horaria

El reloj del juego avanza de **22:00 a 06:00**. El viernes la hora crítica va de las 02:00 a las 05:00. El jueves sigue este horario.

| Hora | Ambiente |
|---|---|
| **22:00 – 23:00** | Hora calmada: solo clientes normales. Sin rarezas ambientales (sin parpadeos, sin que el horno/congelador “actúen solos”). |
| **23:00 – 03:00** | Noche mixta: normales y anomalías; eventos del local con ritmo habitual. |
| **03:00 – 04:00** | Las tres: **solo anomalías**, clientes más seguidos, y mucha más presión (más parpadeos, congelador, apagones de horno y puerta trasera). |
| **04:00 – 06:00** | Madrugada: sigue peligrosa, pero sin el pico de las tres. |
| **06:00** | Fin del turno. Victoria. |

### Cordura

El HUD muestra un medidor (cordura vs miedo). Acertar baja la tensión; fallar la sube. Si llega al límite, el turno se rompe.

---

## Stack técnico

| Pieza | Uso |
|---|---|
| **HTML / CSS** | UI, menús, overlays, HUD |
| **JavaScript (ES modules)** | Lógica de juego, reglas, loop |
| **Three.js** (`vendor/three.module.js`) | Escena 3D, luces, entidades |
| **simplex-noise 4.0.3** ([licencia MIT](vendor/simplex-noise.LICENSE)) | Ruido 2D para texturas y efectos atmosféricos |
| **Web Audio API** | Ambiente y efectos sintetizados, con una grabación vocal local para el espectro |

Sin bundler ni framework: clona, sirve estático y listo.

---

## Estructura del proyecto

```text
bella-luna-pizza/
├── index.html              # Entrada + pantallas UI
├── css/style.css           # Estilos
├── assets/                 # Iconos, capturas y voz del espectro
├── vendor/                 # Copias locales de Three.js y simplex-noise
├── tests/render.html       # Pruebas de gráficos en el navegador
├── tests/audio.html        # Prueba de sonido sin altavoces
├── js/
│   ├── main.js             # Boot
│   ├── game.js             # Loop, turno, eventos, clientes
│   ├── rules.js            # Reglamento, clientes, anomalías, muertes
│   ├── audio.js            # Motor de audio del juego
│   ├── specterScream.js    # Procesamiento de la voz del espectro
│   ├── jumpscareTiming.js  # Tiempos comunes de voz y animación
│   ├── renderer.js         # Facade del renderer
│   ├── menu/MenuScene.js   # Menú 3D de fondo
│   └── render/             # Escena, luces, entidades 3D
└── README.md
```

Puntos de interés para contribuir:

- **`js/rules.js`** — texto de reglas, plantillas de clientes y anomalías  
- **`js/game.js`** — spawn, timers, curva horaria, win/lose  
- **`js/render/entities/`** — props del local (horno, puerta, clientes, etc.)  
- **`js/audio.js`** — timbres, golpes, ambiente  

---

## Contribuir

El proyecto es **open source** y acepta mejoras. Ideas bienvenidas:

- Nuevas anomalías / reglas (sin romper el balance de la noche)
- Ajustes de dificultad o feedback UX
- Accesibilidad (subtítulos de eventos, opciones de sensibilidad)
- Localización a otros idiomas
- Pulido visual / performance WebGL
- Tests de lógica pura (spawn, reglas, ventanas horarias)

Flujo sugerido:

1. Fork del repo  
2. Rama descriptiva (`feat/...`, `fix/...`)  
3. Prueba en local con un servidor estático  
4. Pull request con descripción clara (qué cambia y por qué)

Mantén el tono del juego (español, horror contenido, sin spoilers innecesarios en el código público si se puede evitar).

---

## Licencia

Proyecto pensado para publicarse como **open source**.

Si aún no hay archivo `LICENSE` en la raíz, añade uno al publicar (por ejemplo **MIT** o **GPL-3.0**) y actualiza esta sección para citarlo explícitamente.

---

## Créditos

- **Juego / código:** Bella Luna Pizza  
- **Render:** [Three.js](https://threejs.org/)  
- **Fuentes:** Cinzel, IBM Plex Mono, Special Elite (Google Fonts)  
- El rugido de Velkhareth combina dos chillidos generados con Sound y tomas de [DEVIL BEAST](https://freesound.org/people/TheVoiceJournals/sounds/815464/) de TheVoiceJournals ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)), con cambios de tono, impactos graves y reverberación.
- El audio de las sombras mezcla un estruendo sintetizado con fragmentos del rugido y del saludo `apron-hi` para formar la risa con eco estéreo.
- El grito del espectro usa [Horror shrieks woman](https://freesound.org/people/AderuMoro/sounds/320740/) de [AderuMoro](https://www.youtube.com/user/AderuMoro), publicado bajo [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). La [toma local](assets/audio/scream.wav) conserva íntegro el segundo grito de la grabación original, con un ajuste de tono y ecualización. El juego añade distorsión y eco al preparar la mezcla.

---

<p align="center">
  <em>Confía en las reglas, no en lo que vean tus ojos.</em><br />
  — Señorita Luna
</p>
