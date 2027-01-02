# Framea 0.5.0

Estudia el color, el ritmo de montaje y la composición de tus videos. El análisis funciona en tu equipo, sin registro, suscripciones ni servicios externos.

![Comparación de luz, contraste y saturación entre dos fotogramas](docs/comparador.png)

**Versión de desarrollo para probar.** La edición de escritorio abre vídeos en una ventana de reproducción propia y permite pasar al visor de análisis. La biblioteca y el reproductor necesitan la edición de escritorio. Los ZIP de navegador conservan las herramientas del visor clásico.

[Historial](#historial-de-versiones) · [Pruebas y limitaciones](#pruebas-y-limitaciones)

## Descarga y uso

| Plataforma | Cómo abrir |
| --- | --- |
| [Instalador de Windows x64](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.5.0/Framea-0.5.0-Setup-x64.exe) | Ejecuta el instalador y abre Framea desde Inicio. |
| [Windows x64 portátil](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.5.0/Framea-0.5.0-Windows-x64.zip) | Extrae el ZIP completo y abre **Framea.exe**. |
| [Linux x86_64 de escritorio](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.5.0/Framea-0.5.0-x86_64.AppImage) | Dale permiso de ejecución a la AppImage y ábrela con doble clic. |
| [Instalador Linux por usuario](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.5.0/Framea-0.5.0-x86_64.run) | Ejecuta `sh Framea-0.5.0-x86_64.run`. Instala el acceso al menú y la AppImage. |
| [Debian y Ubuntu AMD64](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.5.0/Framea-0.5.0-amd64.deb) | Instala el paquete DEB. Ejecuta una AppImage y necesita compatibilidad con FUSE o extracción del runtime. |
| [Windows en navegador](dist/Framea-0.5.0-Windows.zip) | Extrae todo el ZIP y abre **Framea.html** en Edge o Chrome. |
| [Linux en navegador](dist/Framea-0.5.0-Linux.zip) | Extrae todo el ZIP y abre **Framea.html** en Firefox o Chromium. |

## Biblioteca y reproducción

1. Pulsa **＋ Carpeta** para indexar los vídeos de un directorio y sus subcarpetas. También puedes arrastrar archivos o una carpeta a Inicio. No se copian los originales. Por defecto se omiten enlaces simbólicos y nombres ocultos.
2. Pulsa una miniatura para reproducir. La ventana de vídeo admite los controles de mpv. Usa Espacio para pausar, F para pantalla completa, J para recorrer subtítulos, # para cambiar audio y Q para cerrar el vídeo. El botón **Controles** de la biblioteca permite ajustar velocidad, saltos, zoom, capítulos, repetición A/B y capturas.
3. Abre **Audio y subtítulos** en la barra inferior para cambiar de idioma, seleccionar una segunda pista de subtítulos, elegir dispositivo de escucha o ajustar sincronización. La selección se guarda por archivo. Las pistas de texto incrustadas admiten búsqueda en **Diálogos**. Las pistas gráficas no contienen texto buscable.
4. Usa **•••** para cambiar el título, asignar una colección o portada, definir saltos de introducción y créditos, marcar como visto o recuperar un archivo movido. Puedes indicar idiomas de serie como `spa,es,eng`.
5. **Cola** admite orden manual, mezcla, listas locales y exportación M3U8. Esc cancela la cuenta regresiva del siguiente vídeo con la biblioteca enfocada. **Ajustes** permite seleccionar reproducción automática, decodificador, caché y apariencia.
6. Las unidades ausentes conservan los datos de catálogo. Usa **Actualizar** al volver a montarlas. La vigilancia automática está limitada a 650 carpetas. Los posibles duplicados se identifican por tamaño y muestras del contenido. Revisa los originales antes de tomar decisiones.

![Controles de audio y subtítulos con dos pistas de un MKV sintético](docs/pistas.png)

## Estudio avanzado

Abre **••• → Estudio avanzado** para elegir un intervalo en segundos. FFmpeg decodifica secuencialmente el vídeo y un hilo de trabajo procesa imágenes de 80 × 46 píxeles. El gráfico muestra color, cambio visual, amplitud y energía en siete bandas. Las estimaciones de movimiento, fundidos, escenas y pulso son orientativas. Se puede inspeccionar un instante, añadir o retirar cortes y guardar notas. Los proyectos se guardan por archivo en SQLite. En **Proyectos** se puede analizar la cola y continuar un lote desde el último archivo pendiente.

Puedes exportar un informe JSON, CSV, HTML o PDF y secuencias PNG, GIF y WebP de hasta 60 segundos a 12 FPS. JSON contiene los resultados completos. La tabla CSV contiene muestras resumidas. El PDF reproduce la vista imprimible. Las capturas del reproductor se guardan en la ruta indicada en Ajustes.

![Análisis de intervalo con señal sintética](docs/intervalo.png)

## Visor clásico y laboratorio

Pulsa **Analizar** en la tarjeta para abrir el visor clásico. **Dibujo y cebolla** superpone los fotogramas vecinos, permite dibujar, medir, obtener una paleta regional y estimar el recorrido de un punto durante hasta 24 fotogramas. Los dibujos se exportan como PNG. En el laboratorio puedes usar RGB Parade y fijar un color Lab como referencia para comparar mediante ΔE76.

1. Selecciona un video local o arrástralo a la ventana. Las ediciones de escritorio incluyen FFmpeg y FFprobe. Si el motor de reproducción falla, la app convierte el video a WebM en una carpeta temporal. También puedes pulsar **Usar FFmpeg** si falta el audio. La conversión requiere tiempo y espacio libre en disco.
2. Pausa en un encuadre. Activa la **regla de tercios** o fija una referencia para compararla con otro momento. **Exportar PNG** guarda el fotograma a la resolución del video, sin guías.
3. Pulsa **Analizar video**. El modo automático toma hasta 1 800 muestras. Para estudiar un fragmento corto con cortes rápidos, elige 0.25 s. El límite manual es de 7 200 muestras y el intervalo real aparece durante el proceso.
4. Ajusta la sensibilidad de cortes sin repetir el análisis. Selecciona una miniatura para volver al plano. Exporta la hoja visible de hasta nueve planos o la gráfica completa en PNG.

## Comparar fotogramas y fotos

1. Pulsa **Fijar referencia** y busca otro instante en la línea de tiempo. Abre **Comparar** para ver la referencia A y el fotograma actual B.
2. Añade más capturas con **＋ Fotograma** o carga fotos locales con **＋ Foto**. Puedes guardar ocho referencias por video en memoria. Al cambiar de archivo o cerrar la ventana se descartan.
3. Elige una referencia y prueba **Lado a lado**, **Deslizador**, **Superposición** o **Diferencia**. Arrastra la división sobre la imagen. En Diferencia, las zonas negras corresponden a píxeles iguales tras ajustar las imágenes al lienzo.
4. Las cuadrículas 2 × 2 y 3 × 3 incluyen el fotograma actual, la referencia seleccionada y las demás capturas disponibles. **Color e iluminación** compara paletas, luma media, contraste RMS normalizado y saturación HSL. **Exportar PNG** guarda el lienzo del comparador.

## Composición e iluminación

![Guía de espiral sobre el visor](docs/composicion.png)

En **Composición**, elige tercios, proporción áurea, espiral, simetría, diagonales, triángulos o perspectiva. Ajusta color, grosor y opacidad. Para perspectiva, pulsa sobre el video o usa **Estimar punto de fuga**. La estimación se basa en la convergencia de bordes diagonales y puede requerir ajuste manual.

Las máscaras permiten ensayar relaciones de aspecto desde 9:16 hasta 2.39:1. Cambia a blanco y negro, mapa de luminosidad, falsos colores o avisos de exposición. Los avisos marcan en azul la luma inferior al 5 % y en rojo la superior al 95 % del rango reproducido. **Exportar con guías** guarda una copia con las ayudas visibles. **Restablecer** vuelve a la vista original.

![Análisis de luma mediante falsos colores](docs/iluminacion.png)

## Laboratorio de color

![Laboratorio de color con histograma, cuentagotas y Film Barcode](docs/laboratorio.png)

Abre **Laboratorio** o pulsa **Cuentagotas** y elige un píxel del visor. Haz clic en HEX, RGB o HSL para copiar el valor. Para inspeccionar otro color puedes pulsar la imagen del laboratorio o elegir una muestra del inspector.

| Instrumento | Cómo leerlo |
| --- | --- |
| Histograma RGB | Distribución por canal de 0 a 255. El eje vertical usa escala logarítmica. |
| Histograma de luma | Frecuencia de cada nivel de brillo calculada con los coeficientes de Rec. 709. |
| Forma de onda | Posición horizontal de la imagen y luma de abajo hacia arriba. |
| Rueda cromática | El ángulo indica el tono y el radio, la saturación HSL. |
| Vectorscopio | Distribución de crominancia Cb y Cr alrededor del centro neutro. |

Los instrumentos usan una muestra de 256 × 144 píxeles del fotograma reproducido. La tendencia cálida o fría compara los promedios rojo y azul. El cuentagotas toma el píxel a la resolución del video.

### Film Barcode

Pulsa **Analizar video**. Cada franja representa una muestra en orden cronológico y su ancho refleja el tiempo hasta la siguiente. Alterna entre **Promedio** y **Dominante**, pulsa una franja para saltar a la muestra o exporta el conjunto como PNG.

### Buscar por color

Elige un color y pulsa **Buscar en video**. Cada resultado abre el momento más cercano a ese color dentro de un plano. La tolerancia controla la distancia RGB admitida como porcentaje de la distancia entre negro y blanco.

- **Colores visibles** incluye hasta 40 grupos de color por muestra. Además de la paleta, incluye grupos que ocupan al menos un 1 % de los píxeles muestreados.
- **Paleta completa** compara los cinco tonos más frecuentes.
- **Solo dominante** compara el tono más frecuente.

![Búsqueda de tonos amarillos en dos planos distintos](docs/busqueda.png)

### Exportar una paleta

En el inspector elige un formato y pulsa **Paleta ↓**. El archivo incluye hasta cinco tonos del fotograma actual, ordenados por frecuencia. PNG muestra los códigos HEX, GPL contiene una paleta de GIMP, JSON guarda una lista de colores y CSS ofrece variables. En Godot 4, copia el archivo TRES en el proyecto y úsalo como recurso **Gradient**.

## Controles de reproducción

![Visor, inspector de fotogramas y línea de tiempo con miniaturas y cortes](docs/estudio.png)

- Pulsa **Espacio** para reproducir o pausar, **M** para silenciar y **F** o el botón del visor para alternar la pantalla completa. Sal con **Esc**. Durante la reproducción, mueve el puntero para mostrar los controles y la barra de posición. Puedes variar la velocidad de 0.25× a 4×.
- Usa **←** y **→** para retroceder o avanzar un fotograma. En escritorio, el primer paso lee las marcas de tiempo del video. Si faltan, se usan los FPS como aproximación. En navegador puedes ajustar los FPS manualmente y los formatos admitidos dependen del navegador.
- Arrastra el cursor de la línea de tiempo o salta al corte anterior o siguiente. La tira inferior muestra el color más frecuente en cada muestra. Las líneas blancas señalan cortes estimados.
- Abre **Planos** o **Color y ritmo** para inspeccionar y exportar el resultado. Al seleccionar un plano o un punto de la gráfica volverás al visor.

![Hoja de contactos con seis paisajes, sus tiempos y sus paletas](docs/planos.png)

## Cómo leer la gráfica

![Evolución cromática y picos de cambio visual de seis planos](docs/color.png)

Cada columna muestra los colores más frecuentes en una muestra. Las barras miden la diferencia media entre los canales RGB de dos muestras consecutivas. Un pico puede ser un corte, un movimiento rápido o un cambio de luz. La clasificación por movimiento usa el mayor cambio dentro de cada plano, excluyendo el corte inicial.

Los planos y sus duraciones son estimaciones. Una toma más breve que el intervalo puede pasar inadvertida. Las capturas y las exportaciones se obtuvieron en Linux con un video de prueba de 24 segundos creado para esta versión.

## AppImage portátil y almacenamiento

En Linux x86_64, guarda la AppImage en una carpeta con permiso de escritura. Puedes copiar solo ese archivo a otra carpeta. Incluye Electron, FFmpeg y FFprobe. Requiere un entorno gráfico Linux compatible con AppImage. Si el sistema carece de FUSE puedes usar la opción `--appimage-extract-and-run`.

El perfil, los análisis y las vistas temporales se guardan en `.framea-data/` junto a la AppImage. Para conservar los análisis al moverla, cierra Framea y mueve también esa carpeta. Antes de mover o eliminar datos, usa **Ajustes → Copia de seguridad** y conserva el perfil. Borrar el perfil elimina el historial, los proyectos, las notas y las preferencias. Si creaste accesos en el menú, quita también sus enlaces. Las exportaciones que guardes en otro sitio y los datos de las ediciones de navegador se gestionan por separado.

## Privacidad

La caché local guarda miniaturas y mediciones de los análisis completados. Se reutilizan al abrir el mismo video con el mismo muestreo. **Caché** muestra el espacio estimado, permite borrar los resultados y desactivar el guardado. El límite inicial del visor clásico es de 256 MB y se puede ampliar. Las miniaturas de biblioteca tienen otro límite independiente que se revisa al iniciar. Las vistas temporales de FFmpeg se eliminan al cambiar de video o cerrar la aplicación normalmente. Los PNG exportados desde una vista convertida reflejan la compresión de esa vista.

## Pruebas y limitaciones

Se verificaron el instalador RUN, el contenido del DEB y la instalación del EXE con Wine. Se probaron archivos sintéticos en Linux, incluido un MKV VP9 con dos pistas Opus y subtítulos SubRip. La búsqueda sobre diez mil registros generados mide filtrado de títulos en memoria. No representa el tiempo de indexación de diez mil vídeos físicos. La aceleración, HDR, salida multicanal y formatos disponibles dependen de los controladores, la pantalla y las compilaciones incluidas.

Esta entrega aún no cubre todo el plan de la 0.5.0. Quedan pendientes la clasificación mediante modelos de encuadres y voz o música, el seguimiento avanzado de objetos, la gestión de color calibrada, los proyectos con varias fuentes, la recuperación a mitad de archivo y la validación de consumo y reproducción prolongada en 4K, 8K y Windows nativo. El tema y los fondos de biblioteca no alteran el lienzo del visor. Para probar los fondos de biblioteca se usan imágenes numeradas en `Documentos/Personalizacion/Discord`.

## Desarrollo

Abre `index.html` para la edición de navegador. Para escritorio usa `npm install` y `npm start` con Node.js 24, FFmpeg y FFprobe disponibles. Para desarrollo define `FRAMEA_TEST_MPV` con la ruta absoluta al ejecutable mpv. Ejecuta `npm test` para comprobar catálogo y análisis con datos sintéticos. `python3 package.py` genera ambos ZIP para navegador.

Para probar la AppImage en Linux x64 con sesión gráfica y Node.js 24, ejecuta lo siguiente desde el repositorio.

```sh
npm install --no-save --package-lock=false playwright-core
node tests/portable.cjs dist/Framea-0.5.0-x86_64.AppImage
```

La prueba usa FFmpeg para crear un MKV sintético. Después abre la AppImage con un perfil temporal y sin herramientas multimedia en el PATH. Comprueba la apertura al pasar un archivo como argumento, las pistas, la captura, el análisis, la exportación y el cierre del reproductor al salir con el vídeo en marcha.

Las ediciones de escritorio integran los ejecutables de [FFmpeg](https://ffmpeg.org/) y FFprobe de [BtbN, compilación LGPL de la rama 8.1](https://github.com/BtbN/FFmpeg-Builds/releases), junto con su licencia en `resources/tools`. Se usan como procesos independientes. [Código de FFmpeg](https://github.com/FFmpeg/FFmpeg/tree/fc652537fd) y [recetas de compilación](https://github.com/BtbN/FFmpeg-Builds).

La reproducción usa un proceso separado de [mpv](https://github.com/mpv-player/mpv) controlado por IPC. Las URLs exactas y sumas de las compilaciones están en [mpv-builds.txt](licenses/mpv-builds.txt). Se incluyen la [licencia GPL](licenses/mpv-GPL.txt) y enlaces a las recetas de [Linux](https://github.com/pkgforge-dev/mpv-AppImage) y [Windows](https://github.com/shinchiro/mpv-winbuild-cmake). Extrae la AppImage de mpv en `build/AppDir` y los binarios Windows en `build/winmpv`. No se utiliza el lanzador de actualización de la AppImage de mpv.

### Linux x86_64

Descomprime Electron 45.6.1 en `build/electron`, coloca los dos binarios y `LICENSE.txt` en `build/electron/resources/tools` y el runtime AppImage tipo 2 con soporte Zstandard en `build/runtime`. Con squashfs-tools instalado, ejecuta lo siguiente.

```sh
python3 package.py --electron build/electron --runtime build/runtime
bash scripts/linux.sh
```

### Windows x64 desde Linux

Usa ImageMagick, el módulo Python LIEF, el ZIP oficial de Electron 45.6.1 para Windows x64 y NSIS con `makensis` en PATH. Coloca `ffmpeg.exe`, `ffprobe.exe` y `LICENSE.txt` en `build/windows-tools`. El siguiente comando genera el ZIP de escritorio y el instalador en `dist/`.

```sh
python3 package_windows.py build/electron-v45.6.1-win32-x64.zip
```

## Historial de versiones

| Versión | Alcance |
| --- | --- |
| 0.1.0 | Abrir videos locales, detectar cortes por muestreo, extraer paletas, mostrar la hoja de contactos y la evolución cromática, fijar referencias y exportar PNG. |
| 0.2.0 | Visor central, inspector, línea de tiempo con miniaturas y cortes, reproducción por fotograma, velocidad, volumen, caché administrable, FFmpeg y FFprobe incluidos, AppImage e instalador de Windows. |
| 0.3.0 | Laboratorio de color, Film Barcode, histogramas, forma de onda, vectorscopio, rueda cromática, cuentagotas, búsqueda por color y paletas para otras herramientas. |
| 0.4.0 | Pantalla completa, comparación con fotogramas o fotos, deslizador, superposición, diferencias, cuadrículas y comparación de color. Guías de composición ajustables, máscaras de encuadre, mapas de luz y falsos colores. |
| 0.5.0 | Versión de desarrollo con biblioteca recursiva, reproductor con varias pistas, cola, miniaturas, análisis de intervalos, marcadores, informes, Lab, dibujo y papel cebolla. |
