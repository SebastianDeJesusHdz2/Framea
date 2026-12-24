# Framea 0.1.0

Estudia el color, el ritmo de montaje y la composición de tus videos. El análisis funciona en tu equipo, sin registro, suscripciones ni servicios externos.

![Estudio de video con regla de tercios y paleta del fotograma](docs/estudio.png)

## Descarga y uso

| Plataforma | Cómo abrir |
| --- | --- |
| [Windows x64 de escritorio](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.1.0/Framea-0.1.0-Windows-x64.zip) | Extrae el ZIP completo y abre **Framea.exe**. |
| [Linux x86_64 de escritorio](https://github.com/SebastianDeJesusHdz2/Framea/releases/download/v0.1.0/Framea-0.1.0-x86_64.AppImage) | Dale permiso de ejecución a la AppImage y ábrela con doble clic. |
| [Windows en navegador](dist/Framea-0.1.0-Windows.zip) | Extrae todo el ZIP y abre **Framea.html** en Edge o Chrome. |
| [Linux en navegador](dist/Framea-0.1.0-Linux.zip) | Extrae todo el ZIP y abre **Framea.html** en Firefox o Chromium. |

1. Selecciona un video local o arrástralo a la ventana. Prueba con MP4 H.264 o WebM VP9. Los códecs disponibles dependen del navegador o de Electron.
2. Pausa en un encuadre. Activa la **regla de tercios** o fija una referencia para compararla con otro momento. **Exportar PNG original** guarda el fotograma a la resolución del video, sin guías.
3. Pulsa **Analizar video**. El modo automático toma hasta 1 800 muestras. Para estudiar un fragmento corto con cortes rápidos, elige 0.25 s. El límite manual es de 7 200 muestras y el intervalo real aparece durante el proceso.
4. Ajusta la sensibilidad de cortes sin repetir el análisis. Selecciona una miniatura para volver al plano. Exporta la hoja visible de hasta nueve planos o la gráfica completa en PNG.

![Hoja de contactos con seis paisajes, sus tiempos y sus paletas](docs/planos.png)

## Cómo leer la gráfica

![Evolución cromática y picos de cambio visual de seis planos](docs/color.png)

Cada columna muestra los colores más frecuentes en una muestra. Las barras miden la diferencia media entre los canales RGB de dos muestras consecutivas. Un pico puede ser un corte, un movimiento rápido o un cambio de luz. La clasificación por movimiento usa el mayor cambio dentro de cada plano, excluyendo el corte inicial.

Los planos y sus duraciones son estimaciones. Una toma más breve que el intervalo puede pasar inadvertida. La captura y las exportaciones se obtuvieron en Linux con un video de prueba de 24 segundos creado para esta versión.

## Privacidad

La aplicación procesa los fotogramas en memoria y guarda las imágenes que exportes. El navegador o el sistema pueden conservar su propio historial de descargas y archivos recientes.

## Desarrollo

Abre `index.html` directamente para trabajar en la versión web. Para el escritorio, ejecuta `npm install` y `npm start` con Node.js y npm instalados.

`python3 package.py` genera los dos ZIP portátiles. Para crear la AppImage en Linux, instala squashfs-tools y proporciona una distribución de Electron 45.6.1 para Linux x64 descomprimida y un runtime AppImage tipo 2 independiente compatible con Zstandard.

```sh
python3 package.py --electron build/electron --runtime build/runtime
```

Los paquetes se generan en `dist/`. El binario AppImage se distribuye por separado de los ZIP.

Para Windows x64 usa ImageMagick, el módulo Python LIEF y el ZIP oficial de Electron 45.6.1 para Windows x64. Ejecuta `python3 package_windows.py build/electron-v45.6.1-win32-x64.zip` desde Linux.
