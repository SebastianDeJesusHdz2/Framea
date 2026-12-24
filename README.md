# Framea 0.3.0

Estudia el color, el ritmo de montaje y la composición de tus videos. El análisis funciona en tu equipo, sin registro, suscripciones ni servicios externos.

![Laboratorio de color con histograma, cuentagotas y Film Barcode](docs/laboratorio.png)

## Descarga y uso

| Plataforma | Cómo abrir |
| --- | --- |
| [Instalador de Windows x64](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.3.0/Framea-0.3.0-Setup-x64.exe) | Ejecuta el instalador y abre Framea desde Inicio. |
| [Windows x64 portátil](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.3.0/Framea-0.3.0-Windows-x64.zip) | Extrae el ZIP completo y abre **Framea.exe**. |
| [Linux x86_64 de escritorio](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.3.0/Framea-0.3.0-x86_64.AppImage) | Dale permiso de ejecución a la AppImage y ábrela con doble clic. |
| [Windows en navegador](dist/Framea-0.3.0-Windows.zip) | Extrae todo el ZIP y abre **Framea.html** en Edge o Chrome. |
| [Linux en navegador](dist/Framea-0.3.0-Linux.zip) | Extrae todo el ZIP y abre **Framea.html** en Firefox o Chromium. |

1. Selecciona un video local o arrástralo a la ventana. Las ediciones de escritorio incluyen FFmpeg y FFprobe. Si el motor de reproducción falla, la app convierte el video a WebM en una carpeta temporal. También puedes pulsar **Usar FFmpeg** si falta el audio. La conversión requiere tiempo y espacio libre en disco.
2. Pausa en un encuadre. Activa la **regla de tercios** o fija una referencia para compararla con otro momento. **Exportar PNG** guarda el fotograma a la resolución del video, sin guías.
3. Pulsa **Analizar video**. El modo automático toma hasta 1 800 muestras. Para estudiar un fragmento corto con cortes rápidos, elige 0.25 s. El límite manual es de 7 200 muestras y el intervalo real aparece durante el proceso.
4. Ajusta la sensibilidad de cortes sin repetir el análisis. Selecciona una miniatura para volver al plano. Exporta la hoja visible de hasta nueve planos o la gráfica completa en PNG.

## Laboratorio de color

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

- Pulsa **Espacio** para reproducir o pausar, **M** para silenciar y **F** para activar la pantalla completa. Puedes variar la velocidad de 0.25× a 4×.
- Usa **←** y **→** para retroceder o avanzar un fotograma. En escritorio, el primer paso lee las marcas de tiempo del video. Si faltan, se usan los FPS como aproximación. En navegador puedes ajustar los FPS manualmente y los formatos admitidos dependen del navegador.
- Arrastra el cursor de la línea de tiempo o salta al corte anterior o siguiente. La tira inferior muestra el color más frecuente en cada muestra. Las líneas blancas señalan cortes estimados.
- Abre **Planos** o **Color y ritmo** para inspeccionar y exportar el resultado. Al seleccionar un plano o un punto de la gráfica volverás al visor.

![Hoja de contactos con seis paisajes, sus tiempos y sus paletas](docs/planos.png)

## Cómo leer la gráfica

![Evolución cromática y picos de cambio visual de seis planos](docs/color.png)

Cada columna muestra los colores más frecuentes en una muestra. Las barras miden la diferencia media entre los canales RGB de dos muestras consecutivas. Un pico puede ser un corte, un movimiento rápido o un cambio de luz. La clasificación por movimiento usa el mayor cambio dentro de cada plano, excluyendo el corte inicial.

Los planos y sus duraciones son estimaciones. Una toma más breve que el intervalo puede pasar inadvertida. Las capturas y las exportaciones se obtuvieron en Linux con un video de prueba de 24 segundos creado para esta versión.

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
