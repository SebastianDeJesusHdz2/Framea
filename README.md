# Framea 0.4.0

Estudia el color, el ritmo de montaje y la composición de tus videos. El análisis funciona en tu equipo, sin registro, suscripciones ni servicios externos.

![Comparación de luz, contraste y saturación entre dos fotogramas](docs/comparador.png)

[Hoja de ruta hasta la 1.0.0](#hoja-de-ruta-hasta-la-100)

## Descarga y uso

| Plataforma | Cómo abrir |
| --- | --- |
| [Instalador de Windows x64](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.4.0/Framea-0.4.0-Setup-x64.exe) | Ejecuta el instalador y abre Framea desde Inicio. |
| [Windows x64 portátil](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.4.0/Framea-0.4.0-Windows-x64.zip) | Extrae el ZIP completo y abre **Framea.exe**. |
| [Linux x86_64 de escritorio](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.4.0/Framea-0.4.0-x86_64.AppImage) | Dale permiso de ejecución a la AppImage y ábrela con doble clic. |
| [Windows en navegador](dist/Framea-0.4.0-Windows.zip) | Extrae todo el ZIP y abre **Framea.html** en Edge o Chrome. |
| [Linux en navegador](dist/Framea-0.4.0-Linux.zip) | Extrae todo el ZIP y abre **Framea.html** en Firefox o Chromium. |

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

El perfil, los análisis y las vistas temporales se guardan en `.framea-data/` junto a la AppImage. Para conservar los análisis al moverla, cierra Framea y mueve también esa carpeta. Para liberar todo su espacio, cierra la aplicación y borra su carpeta completa. Si creaste accesos en el menú, quita también sus enlaces. Las exportaciones que guardes en otro sitio y los datos de las ediciones de navegador se gestionan por separado.

## Privacidad

La caché local guarda miniaturas y mediciones de los análisis completados. Se reutilizan al abrir el mismo video con el mismo muestreo. **Caché** muestra el espacio estimado, permite borrar los resultados y desactivar el guardado. El límite es de 256 MB de datos de análisis. Las vistas temporales de FFmpeg se eliminan al cambiar de video o cerrar la aplicación normalmente. Los PNG exportados desde una vista convertida reflejan la compresión de esa vista.

## Desarrollo

Abre `index.html` para la edición de navegador. Para escritorio usa `npm install` y `npm start` con Node.js, FFmpeg y FFprobe disponibles. `python3 package.py` genera ambos ZIP para navegador.

Las ediciones de escritorio integran los ejecutables de [FFmpeg](https://ffmpeg.org/) y FFprobe de [BtbN, compilación LGPL de la rama 8.1](https://github.com/BtbN/FFmpeg-Builds/releases), junto con su licencia en `resources/tools`. Se usan como procesos independientes. [Código de FFmpeg](https://github.com/FFmpeg/FFmpeg/tree/fc652537fd) y [recetas de compilación](https://github.com/BtbN/FFmpeg-Builds).

### Linux x86_64

Descomprime Electron 45.6.1 en `build/electron`, coloca los dos binarios y `LICENSE.txt` en `build/electron/resources/tools` y el runtime AppImage tipo 2 con soporte Zstandard en `build/runtime`. Con squashfs-tools instalado, ejecuta lo siguiente.

```sh
python3 package.py --electron build/electron --runtime build/runtime
```

### Windows x64 desde Linux

Usa ImageMagick, el módulo Python LIEF, el ZIP oficial de Electron 45.6.1 para Windows x64 y el paquete NSIS 3.0.4.1 de electron-builder-binaries descomprimido en `build/nsis`. Coloca `ffmpeg.exe`, `ffprobe.exe` y `LICENSE.txt` en `build/windows-tools`. El siguiente comando genera el ZIP de escritorio y el instalador en `dist/`.

```sh
python3 package_windows.py build/electron-v45.6.1-win32-x64.zip
```

## Hoja de ruta hasta la 1.0.0

| Versión | Alcance |
| --- | --- |
| 0.1.0 | Abrir videos locales, detectar cortes por muestreo, extraer paletas, mostrar la hoja de contactos y la evolución cromática, fijar referencias y exportar PNG. |
| 0.2.0 | Visor central, inspector, línea de tiempo con miniaturas y cortes, reproducción por fotograma, velocidad, volumen, caché administrable, FFmpeg y FFprobe incluidos, AppImage e instalador de Windows. |
| 0.3.0 | Laboratorio de color, Film Barcode, histogramas, forma de onda, vectorscopio, rueda cromática, cuentagotas, búsqueda por color y paletas para otras herramientas. |
| 0.4.0 | Pantalla completa, comparación con fotogramas o fotos, deslizador, superposición, diferencias, cuadrículas y comparación de color. Guías de composición ajustables, máscaras de encuadre, mapas de luz y falsos colores. |
| 0.5.0 | Afinar los cortes a nivel de fotograma, detectar fundidos y transiciones, agrupar planos en escenas, clasificar encuadres, estimar paneos y zooms y graficar el ritmo de montaje. |
| 0.6.0 | Herramientas para animación, anime y videojuegos. Detectar fotogramas repetidos, estimar cadencia de dibujos, mostrar papel cebolla, rastrear trayectorias y exportar secuencias PNG, GIF y WebP. |
| 0.7.0 | Análisis de sonido. Forma de onda, espectrograma, silencios, intensidad, estimación de BPM y coincidencia de pulsos con cortes. Explorar clasificación local de música, voz y silencio. |
| 0.8.0 | Guardar y reabrir proyectos, analizar intervalos, procesar lotes con pausa y reanudación. Generar informes de planos, ritmo y color en PDF, PNG, CSV, JSON y HTML. |
| 0.9.0 | Candidata a estable. Revisar rendimiento con videos largos y 4K, consumo de memoria y disco, recuperación de errores, accesibilidad, atajos configurables y compatibilidad con proyectos anteriores. |
| 1.0.0 | Validar el flujo completo en Linux y Windows, corregir regresiones, estabilizar formatos de proyecto, completar documentación, ejemplos y guía de instalación y publicar la primera versión estable. |

### Continuar el desarrollo

1. Consultar la versión en `package.json`, las etiquetas de Git y la última publicación. Tomar la siguiente fila de la tabla y conservar las funciones anteriores.
2. Mantener el procesamiento gratuito y local. Mantener la AppImage instalada, el perfil, iconos, compilaciones, pruebas y temporales dentro de la carpeta del proyecto. Para la integración con Linux usar enlaces del menú e iconos. Incluir las herramientas de video en cada paquete de escritorio y comprobar su ejecución desde una carpeta vacía. Excluir de Git perfiles, credenciales, videos personales y rutas del equipo.
3. Probar los cambios con material de ejemplo, verificar la AppImage aislada y actualizar el README con capturas reales, instrucciones y limitaciones comprobadas.
4. Actualizar versiones, generar AppImage x86_64, instalador y ZIP portátil de Windows x64 y los dos ZIP para navegador. Reemplazar la AppImage instalada conservando los datos locales, el menú y el icono.
5. Publicar código, etiqueta y paquetes en GitHub Releases. Verificar las sumas de los archivos, limpiar temporales de compilación y documentar las pruebas pendientes.
