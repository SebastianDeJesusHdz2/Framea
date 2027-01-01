'use strict'
;(() => {
  const dialog = document.createElement('dialog')
  dialog.id = 'sketch'
  dialog.innerHTML = `<div class="bar"><strong>Dibujo y papel cebolla</strong><button id="leaveTrace">Cerrar</button></div>
<canvas></canvas><div class="bar">
<select aria-label="Trazo"><option>Trazo</option><option>Flecha</option><option>Rectángulo</option><option>Círculo</option><option>Distancia</option><option>Región</option><option>Trayectoria</option></select>
<input type="color" value="#9df5ca" aria-label="Color">
<label>Anterior y siguiente <input type="range" min="0" max="70" value="20"></label>
<button id="undoTrace">Deshacer</button><button id="saveTrace">PNG</button></div><p></p>`
  document.body.append(dialog)
  const out = dialog.querySelector('canvas'),
    brush = out.getContext('2d'),
    opacity = dialog.querySelector('input[type=range]'),
    message = dialog.querySelector('p')
  let lines = [],
    press,
    before,
    after,
    original,
    session = 0
  function draw() {
    if (!original) return
    brush.drawImage(original, 0, 0)
    brush.globalAlpha = opacity.value / 100
    for (const img of [before, after])
      if (img) brush.drawImage(img, 0, 0, out.width, out.height)
    brush.globalAlpha = 1
    brush.lineWidth = Math.max(2, out.width / 420)
    brush.lineJoin = brush.lineCap = 'round'
    brush.font = Math.max(14, out.width / 45) + 'px sans-serif'
    for (const { color, mode, points } of lines) {
      brush.strokeStyle = brush.fillStyle = color
      const [x, y] = points[0],
        [u, v] = points.at(-1),
        dx = u - x,
        dy = v - y
      brush.beginPath()
      brush.moveTo(x, y)
      if (mode === 'Trazo' || mode === 'Trayectoria') {
        for (const p of points) brush.lineTo(...p)
      } else if (mode === 'Círculo') {
        brush.beginPath()
        brush.ellipse(
          x + dx / 2,
          y + dy / 2,
          Math.abs(dx / 2),
          Math.abs(dy / 2),
          0,
          0,
          Math.PI * 2,
        )
      } else if (mode === 'Rectángulo' || mode === 'Región') {
        brush.rect(x, y, dx, dy)
      } else {
        brush.lineTo(u, v)
        if (mode === 'Flecha') {
          const a = Math.atan2(dy, dx)
          for (const angle of [a - 0.55, a + 0.55]) {
            brush.moveTo(u, v)
            brush.lineTo(
              u - out.width * 0.025 * Math.cos(angle),
              v - out.width * 0.025 * Math.sin(angle),
            )
          }
        } else brush.fillText(Math.round(Math.hypot(dx, dy)) + ' px', x, y - 4)
      }
      brush.stroke()
    }
  }
  const pos = (e) => [
    (e.offsetX * out.width) / out.clientWidth,
    (e.offsetY * out.height) / out.clientHeight,
  ]
  out.onpointerdown = (e) => {
    out.setPointerCapture(e.pointerId)
    press = {
      mode: dialog.querySelector('select').value,
      color: dialog.querySelector('[type=color]').value,
      points: [pos(e)],
    }
    lines.push(press)
  }
  out.onpointermove = (e) => {
    if (press) {
      press.points.push(pos(e))
      draw()
    }
  }
  async function follow(line) {
    const token = session,
      src = document.createElement('video')
    src.muted = true
    src.preload = 'auto'
    src.src = video.src
    const w = 240,
      h = Math.max(20, Math.round((240 * out.height) / out.width))
    const c = canvas(w, h).getContext('2d', { willReadFrequently: true })
    const gray = () => {
      const d = c.getImageData(0, 0, w, h).data
      return Uint8Array.from(
        { length: w * h },
        (_, i) => (d[4 * i] * 54 + d[4 * i + 1] * 183 + d[4 * i + 2] * 19) >> 8,
      )
    }
    let x = Math.round((line.points[0][0] * w) / out.width),
      y = Math.round((line.points[0][1] * h) / out.height)
    if (x < 5 || x >= w - 5 || y < 5 || y >= h - 5) {
      message.textContent = 'Elige un punto más alejado del borde.'
      return
    }
    line.points.length = 1
    c.drawImage(original, 0, 0, w, h)
    let ref = gray()
    try {
      for (let i = 1; i <= 24 && token === session; i++) {
        const time = video.currentTime + i / (metadata.fps || 24)
        if (time >= video.duration) break
        await seek(src, time)
        if (token !== session) return
        c.drawImage(src, 0, 0, w, h)
        const next = gray()
        let best = Infinity,
          u = x,
          v = y
        for (let j = Math.max(5, y - 7); j <= Math.min(h - 6, y + 7); j++)
          for (let k = Math.max(5, x - 7); k <= Math.min(w - 6, x + 7); k++) {
            let err = (j - y) ** 2 + (k - x) ** 2
            for (let row = -4; row <= 4; row++)
              for (let col = -4; col <= 4; col++)
                err += Math.abs(
                  ref[(y + row) * w + x + col] - next[(j + row) * w + k + col],
                )
            if (err < best) {
              best = err
              u = k
              v = j
            }
          }
        if (best > 3600) break
        x = u
        y = v
        ref = next
        line.points.push([(x * out.width) / w, (y * out.height) / h])
        draw()
        message.textContent = 'Trayectoria aproximada · ' + i + ' fotogramas'
      }
    } finally {
      src.removeAttribute('src')
      src.load()
    }
  }
  out.onpointerup = () => {
    if (press?.mode === 'Trayectoria')
      follow(press).catch(
        () => (message.textContent = 'No se pudo seguir el punto.'),
      )
    if (press?.mode === 'Región') {
      const [x, y] = press.points[0],
        [u, v] = press.points.at(-1)
      const c = canvas(128, 128),
        ctx = c.getContext('2d')
      ctx.drawImage(
        original,
        Math.min(x, u),
        Math.min(y, v),
        Math.max(1, Math.abs(x - u)),
        Math.max(1, Math.abs(y - v)),
        0,
        0,
        128,
        128,
      )
      const data = ctx.getImageData(0, 0, 128, 128).data
      message.textContent =
        'Media ' +
        averageColor(data) +
        ' · Paleta ' +
        measure(data).colors.join('  ')
    }
    press = null
  }
  opacity.oninput = draw
  byId('leaveTrace').onclick = () => dialog.close()
  byId('undoTrace').onclick = () => {
    lines.pop()
    draw()
  }
  byId('saveTrace').onclick = () => download(out, 'Anotación-' + Date.now())
  dialog.onclose = () => {
    session++
    out.width = 1
    lines = []
    before = after = press = original = null
  }
  byId('trace').onclick = async () => {
    video.pause()
    const token = ++session
    out.width = video.videoWidth
    out.height = video.videoHeight
    original = capture(video, out.width)
    draw()
    dialog.showModal()
    message.textContent = 'Preparando fotogramas vecinos…'
    const aux = document.createElement('video')
    aux.muted = true
    aux.preload = 'auto'
    const step = 1 / (metadata.fps || Number(byId('fps').value) || 24)
    try {
      aux.src = video.src
      await seek(aux, Math.max(0, video.currentTime - step))
      if (token !== session) return
      before = capture(aux, out.width)
      await seek(
        aux,
        Math.min(video.duration - 0.001, video.currentTime + step),
      )
      if (token !== session) return
      after = capture(aux, out.width)
      draw()
      message.textContent =
        'Separación estimada de ' +
        (step * 1000).toFixed(1) +
        ' ms. Arrastra para marcar el encuadre.'
    } catch {
      message.textContent = 'No se pudieron cargar los fotogramas vecinos.'
    } finally {
      aux.removeAttribute('src')
      aux.load()
    }
  }
})()
