'use strict'
const { spawn } = require('node:child_process')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const W = 80,
  H = 46,
  N = W * H
function measureFrame(raw, last) {
  const gray = Buffer.allocUnsafe(N)
  let light = 0,
    diff = 0,
    black = 0,
    white = 0,
    r = 0,
    g = 0,
    b = 0,
    x = 0,
    y = 0,
    sym = 0
  for (let i = 0; i < N; i++) {
    const j = i * 3,
      R = raw[j],
      G = raw[j + 1],
      B = raw[j + 2]
    const v = (gray[i] = (54 * R + 183 * G + 19 * B) >> 8)
    light += v
    r += R
    g += G
    b += B
    if (v < 13) black++
    if (v > 242) white++
    if (last) diff += Math.abs(v - last[i])
    if (i % W >= 40) sym += Math.abs(v - gray[i + 79 - 2 * (i % W)])
    x += (i % W) * v
    y += Math.floor(i / W) * v
  }
  return {
    gray,
    light: Math.round(light / N),
    diff: diff / N,
    black: Math.round((black / N) * 100),
    white: Math.round((white / N) * 100),
    sym: Math.round(100 - (200 * sym) / (N * 255)),
    x: Math.round((100 * x) / Math.max(1, light * W)),
    y: Math.round((100 * y) / Math.max(1, light * H)),
    color:
      '#' +
      [r, g, b]
        .map((v) =>
          Math.round(v / N)
            .toString(16)
            .padStart(2, '0'),
        )
        .join(''),
  }
}
function motion(a, b) {
  if (!a) return 'Inicio'
  let min = Infinity,
    base,
    best = 'Fija'
  for (const [label, dx, dy, z, rot] of [
    ['Fija', 0, 0, 0, 0],
    ['Horizontal', 2, 0, 0, 0],
    ['Horizontal', -2, 0, 0, 0],
    ['Vertical', 0, 2, 0, 0],
    ['Vertical', 0, -2, 0, 0],
    ['Acercamiento', 0, 0, 0.055, 0],
    ['Alejamiento', 0, 0, -0.055, 0],
    ['Rotación', 0, 0, 0, 0.05],
    ['Rotación', 0, 0, 0, -0.05],
  ]) {
    let err = 0
    for (let y = 4; y < H - 4; y += 3)
      for (let x = 4; x < W - 4; x += 3) {
        const u = Math.round(x + dx + z * (x - 40) - rot * (y - 23)),
          v = Math.round(y + dy + z * (y - 23) + rot * (x - 40))
        err += Math.abs(a[y * W + x] - b[v * W + u])
      }
    if (label === 'Fija') base = err
    if (err < min) {
      min = err
      best = label
    }
  }
  return base < 1000 ? 'Fija' : min < base * 0.8 ? best : 'Variable'
}
function inspect() {
  let last,
    previous,
    anchor,
    frames = 0,
    repeats = 0,
    acc = 0,
    low = 0,
    rise = 0,
    prevTime = -1,
    black = false
  const points = [],
    cuts = [],
    transitions = []
  function frame(buf, t) {
    const m = measureFrame(buf, last)
    frames++
    if (last && m.diff < 1) repeats++
    if (previous) {
      const p = previous
      if (
        p.diff > 24 &&
        p.diff > p.before * 1.6 &&
        p.diff > m.diff * 1.4 &&
        p.t - (cuts.at(-1)?.time ?? -5) > 0.08
      )
        cuts.push({ time: p.t, change: Math.round(p.diff), color: p.color })
    }
    if (m.black > 97 !== black) {
      black = !black
      transitions.push({ time: t, type: black ? 'Negro' : 'Salida de negro' })
    }
    if (m.light > 249 && last && previous.light < 245)
      transitions.push({ time: t, type: 'Blanco' })
    if (last) {
      const d = m.light - previous.light
      if (d > 0) rise++
      else {
        if (rise >= 5 && m.light > 180)
          transitions.push({ time: t, type: 'Fundido ascendente posible' })
        rise = 0
      }
      if (d < 0) low++
      else {
        if (low >= 5 && m.light < 60)
          transitions.push({ time: t, type: 'Fundido descendente posible' })
        low = 0
      }
    }
    acc = Math.max(acc, m.diff)
    if (t - prevTime >= 0.25) {
      const { gray, ...point } = m
      points.push({
        ...point,
        time: t,
        diff: Math.round(acc),
        motion: motion(anchor, gray),
      })
      anchor = gray
      prevTime = t
      acc = 0
    }
    m.before = previous?.diff || 0
    m.t = t
    previous = m
    last = m.gray
  }
  return {
    frame,
    result: () => ({ points, cuts, transitions, frames, repeats }),
  }
}
class Analysis {
  constructor(db, send) {
    this.db = db
    this.send = send
  }
  cancel() {
    this.cancelled = true
    this.proc?.kill()
    this.proc?.stdout.resume()
  }
  pause(value) {
    if (this.proc) this.proc.stdout[value ? 'pause' : 'resume']()
  }
  pipe(args, consume, log = () => {}) {
    if (this.proc) throw Error('Ya hay un análisis en curso.')
    return new Promise((resolve, reject) => {
      const p = (this.proc = spawn(
        this.db.bin('ffmpeg'),
        [
          '-nostdin',
          '-hide_banner',
          '-protocol_whitelist',
          'file,pipe',
          '-threads',
          String(this.db.threads || 2),
          '-filter_threads',
          '1',
          ...args,
        ],
        { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
      ))
      let detail = ''
      p.stdout.on('data', consume)
      p.stderr.on('data', (chunk) => {
        log(chunk.toString())
        detail = (detail + chunk).slice(-300)
      })
      p.on('error', reject)
      p.on('close', (code) => {
        this.proc = null
        code === 0 && !this.cancelled
          ? resolve()
          : reject(
              Error(
                this.cancelled
                  ? 'Proceso cancelado'
                  : detail || 'No se pudo procesar el vídeo.',
              ),
            )
      })
    })
  }
  async run(r, d) {
    if (this.proc) throw Error('Hay otro proceso activo.')
    this.cancelled = false
    const meta = await this.db.info(r.id)
    const from = Math.max(0, +d.start || 0),
      to = Math.min(meta.duration, +d.end || meta.duration)
    if (to <= from) throw Error('Intervalo no válido.')
    const args = ['-ss', String(from), '-i', r.file, '-t', String(to - from)]
    const analysis = inspect()
    let buffer = Buffer.alloc(0),
      text = '',
      next = 0,
      last = 0
    const times = []
    const frameBytes = N * 3
    const flush = () => {
      while (buffer.length >= frameBytes && times.length) {
        const t = from + times.shift()
        analysis.frame(buffer.subarray(0, frameBytes), t)
        buffer = buffer.subarray(frameBytes)
        if (t >= next) {
          this.send('research', { time: t, from, to })
          next = t + 1
        }
        last = t
      }
    }
    await this.pipe(
      [
        ...args,
        '-map',
        '0:V:0',
        '-an',
        '-vf',
        'scale=80:46:flags=fast_bilinear,format=rgb24,showinfo=checksum=0',
        '-fps_mode',
        'passthrough',
        '-f',
        'rawvideo',
        'pipe:1',
      ],
      (chunk) => {
        buffer = Buffer.concat([buffer, chunk])
        flush()
      },
      (chunk) => {
        const lines = (text + chunk).split(/[\r\n]/)
        text = lines.pop()
        for (const line of lines) {
          const match = line.match(/pts_time:\s*([-0-9.e+]+)/)
          if (match) times.push(+match[1])
        }
        flush()
      },
    )
    if (!analysis.result().frames)
      throw Error('No se pudieron leer fotogramas.')
    const sound = []
    let audioLog = '',
      lufs = null,
      peakDB = null
    if (d.sound) {
      let remain = Buffer.alloc(0)
      await this.pipe(
        [
          '-v',
          'info',
          ...args,
          '-map',
          '0:a:' + Number(d.audio || 0),
          '-vn',
          '-af',
          'ebur128=peak=sample:framelog=verbose',
          '-ac',
          '1',
          '-ar',
          '8000',
          '-f',
          's16le',
          'pipe:1',
        ],
        (data) => {
          const b = Buffer.concat([remain, data])
          let i = 0
          for (; i + 1600 <= b.length; i += 1600) {
            let power = 0,
              peak = 0,
              cross = 0,
              prev = 0
            for (let j = 0; j < 1600; j += 2) {
              const x = b.readInt16LE(i + j) / 32768
              power += x * x
              peak = Math.max(peak, Math.abs(x))
              if (prev * x < 0) cross++
              prev = x
            }
            const bands = []
            for (const f of [60, 120, 250, 500, 1000, 2000, 3200]) {
              const coeff = 2 * Math.cos((2 * Math.PI * f) / 8000)
              let prev1 = 0,
                prev2 = 0
              for (let j = 0; j < 1600; j += 2) {
                const next =
                  b.readInt16LE(i + j) / 32768 + coeff * prev1 - prev2
                prev2 = prev1
                prev1 = next
              }
              bands.push(
                Math.max(
                  0,
                  Math.round(
                    70 +
                      10 *
                        Math.log10(
                          Math.max(
                            1e-10,
                            (prev1 * prev1 +
                              prev2 * prev2 -
                              coeff * prev1 * prev2) /
                              160000,
                          ),
                        ),
                  ),
                ),
              )
            }
            sound.push([
              Math.round(10 * Math.log10(power / 800 + 1e-10)),
              Math.round(peak * 100),
              cross,
              ...bands,
            ])
          }
          remain = b.subarray(i)
        },
        (text) => {
          audioLog = (audioLog + text).slice(-2000)
        },
      ).catch((e) => {
        if (this.cancelled) throw e
      })
      lufs = audioLog.match(/I:\s+(-?[0-9.]+) LUFS/)?.[1] || null
      peakDB = audioLog.match(/Peak:\s+(-?[0-9.]+) dBFS/)?.[1] || null
    }
    const result = analysis.result()
    const scenes = []
    for (const c of result.cuts) {
      const lastScene = scenes.at(-1)
      if (!lastScene || c.time - lastScene.end > 8 || c.change > 95)
        scenes.push({ start: c.time, end: c.time, count: 1 })
      else {
        lastScene.end = c.time
        lastScene.count++
      }
    }
    const beats = []
    let estimate = 0,
      score = 0
    if (sound.length >= 100) {
      const onset = sound.map((s, i) =>
        i ? Math.max(0, s[0] - sound[i - 1][0]) : 0,
      )
      for (let lag = 3; lag <= 10; lag++) {
        let sum = 0
        for (let i = lag; i < onset.length; i++)
          sum += onset[i] * onset[i - lag]
        if (sum > score) {
          score = sum
          estimate = Math.round(600 / lag)
        }
      }
      for (let i = 1; i < onset.length - 1; i++)
        if (onset[i] > 6 && onset[i] >= onset[i - 1] && onset[i] > onset[i + 1])
          beats.push(from + i * 0.1)
    }
    return {
      ...result,
      from,
      to,
      last,
      sound,
      scenes,
      lufs,
      peakDB,
      estimate,
      coincidences: result.cuts.filter((c) =>
        beats.some((t) => Math.abs(t - c.time) < 0.11),
      ).length,
      mtime: r.mtime,
    }
  }
  async export(r, d, win) {
    const { dialog } = require('electron')
    if (this.proc) throw Error('Espera a que termine el análisis.')
    const dir = (
      await dialog.showOpenDialog(win, {
        properties: ['openDirectory', 'createDirectory'],
      })
    ).filePaths[0]
    if (!dir) return
    const ext = ['webp', 'gif', 'png'].includes(d.format) ? d.format : 'png'
    const name = path.join(
      dir,
      'Escena-' +
        randomUUID().slice(0, 8) +
        (ext === 'png' ? '-%06d' : '') +
        '.' +
        ext,
    )
    this.cancelled = false
    const t = Math.min(60, Math.max(0.1, Number(d.duration) || 5))
    await this.pipe(
      [
        '-v',
        'error',
        '-n',
        '-ss',
        String(Math.max(0, Number(d.time) || 0)),
        '-i',
        r.file,
        '-t',
        String(t),
        '-an',
        '-vf',
        ext === 'png' ? 'fps=12' : 'fps=12,scale=640:-2',
        ...(ext === 'webp' ? ['-c:v', 'libwebp_anim', '-loop', '0'] : []),
        name,
      ],
      () => {},
    )
    return name
  }
}
module.exports = { Analysis, inspect, measureFrame, motion }
