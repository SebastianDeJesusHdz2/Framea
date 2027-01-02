'use strict'
const path = require('node:path'),
  net = require('node:net'),
  { spawn } = require('node:child_process'),
  { randomUUID } = require('node:crypto')
const { createInterface } = require('node:readline')
const win = process.platform === 'win32'
const observed = [
  'time-pos',
  'duration',
  'pause',
  'aid',
  'sid',
  'secondary-sid',
  'chapter',
  'speed',
  'volume',
  'mute',
  'audio-delay',
  'sub-delay',
  'fullscreen',
  'hwdec-current',
  'frame-drop-count',
  'estimated-vf-fps',
  'audio-device',
  'track-list',
  'chapter-list',
  'sub-text',
  'audio-device-list',
  'video-params',
  'ab-loop-a',
  'ab-loop-b',
  'ontop',
]
const persistent = [
  'aid',
  'sid',
  'secondary-sid',
  'audio-delay',
  'sub-delay',
  'speed',
]
const properties = new Set([
  ...persistent,
  'chapter',
  'volume',
  'sub-scale',
  'sub-pos',
  'sub-font',
  'sub-color',
  'sub-border-size',
  'sub-shadow-offset',
  'sub-back-color',
  'sub-ass-override',
  'sub-spacing',
  'audio-device',
  'video-zoom',
  'video-pan-x',
  'video-pan-y',
  'video-rotate',
  'video-aspect-override',
  'panscan',
  'deinterlace',
  'loop-file',
  'audio-pitch-correction',
  'hwdec',
  'sub-codepage',
  'audio-channels',
])
function audioFilter(settings) {
  const filters = []
  for (const [i, freq] of [
    31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
  ].entries()) {
    const db = Number(settings.bands?.[i] || 0)
    if (db && Math.abs(db) <= 12)
      filters.push('equalizer=f=' + freq + ':t=o:w=1:g=' + db)
  }
  if (settings.dialog) filters.push('equalizer=f=2500:t=o:w=2:g=4')
  if (settings.night)
    filters.push(
      'acompressor=threshold=0.08:ratio=5:attack=15:release=240:makeup=2',
    )
  if (settings.normal) filters.push('dynaudnorm=f=150:g=7')
  if (settings.limiter) filters.push('alimiter=limit=0.95')
  return filters.length ? 'lavfi=[' + filters.join(',') + ']' : ''
}
class Cinema {
  constructor(db, bin, send) {
    this.db = db
    this.bin = bin
    this.send = send
    this.children = new Set()
  }
  command(...command) {
    const s = this.current?.socket
    if (s?.writable) s.write(JSON.stringify({ command }) + '\n')
  }
  checkpoint(end = false) {
    const c = this.current
    if (!c || !c.loaded) return
    const time = Number(c.props['time-pos'] ?? c.lastTime ?? 0),
      d = Number(c.props.duration ?? c.lastDuration ?? 0)
    const seen = end || !!(d && time / d > 0.96)
    this.db.db
      .prepare('UPDATE videos SET pos=?,played=?,seen=? WHERE id=?')
      .run(seen ? 0 : time, Date.now(), seen ? 1 : 0, c.id)
    const tracks = Object.fromEntries(
      persistent.filter((k) => c.props[k] != null).map((k) => [k, c.props[k]]),
    )
    this.db.prefs(c.id, { tracks })
  }
  stop(end = false) {
    const c = this.current
    if (!c) return
    this.checkpoint(end)
    clearInterval(c.tick)
    clearTimeout(c.timeout)
    clearTimeout(c.sleep)
    this.command('quit')
    this.current = null
    c.socket?.end()
    // Keep ownership until the native video driver releases its window.
    const terminate = setTimeout(() => {
      if (this.children.has(c.proc)) c.proc.kill()
    }, 900)
    const force = setTimeout(() => {
      if (this.children.has(c.proc)) c.proc.kill('SIGKILL')
    }, 2200)
    c.proc.once('close', () => {
      clearTimeout(terminate)
      clearTimeout(force)
      c.socket?.destroy()
    })
    this.send('closed', { id: c.id, end })
  }
  shutdown() {
    this.stop()
    // Electron can leave before the timers above have fired.
    for (const proc of this.children) {
      if (proc.exitCode === null && !proc.signalCode) proc.kill('SIGKILL')
    }
  }
  async start(id, seek) {
    const r = this.db.row(id)
    if (!r.available) throw Error('Unidad desconectada o archivo retirado.')
    this.stop()
    const o = this.db.get('options', {}),
      prefs = r.prefs,
      tracks = prefs.tracks || {}
    const pipe = '\\\\.\\pipe\\framea-' + randomUUID()
    const args = [
      '--no-config',
      '--no-ytdl',
      '--video-sync=' + (o.sync ? 'display-resample' : 'audio'),
      '--input-media-keys=yes',
      '--load-scripts=no',
      '--no-terminal',
      '--osc=yes',
      '--no-resume-playback',
      '--no-save-position-on-quit',
      '--idle=yes',
      '--force-window=no',
      '--input-default-bindings=yes',
      '--volume-max=200',
      '--sub-auto=fuzzy',
      '--audio-file-auto=exact',
      '--embeddedfonts=yes',
      '--audio-pitch-correction=yes',
      '--deinterlace=auto',
      '--keep-open=no',
      '--title=${media-title}',
      '--osd-level=1',
      '--no-input-terminal',
      '--demuxer-max-bytes=' + (o.profile === 'eco' ? 32 : 128) + 'MiB',
      '--demuxer-max-back-bytes=24MiB',
      '--hwdec=' + (o.hw || 'auto-safe'),
      '--alang=' + (prefs.alang || o.alang || 'spa,es,eng,en'),
      '--slang=' + (prefs.slang || o.slang || 'spa,es,eng,en'),
      '--screenshot-directory=' + this.db.home,
      '--screenshot-format=png',
      win ? '--input-ipc-server=' + pipe : '--input-ipc-client=fd://3',
    ]
    for (const [k, v] of Object.entries({ ...o.play, ...tracks }))
      if (properties.has(k) && v != null)
        args.push(
          '--' + k + '=' + (typeof v === 'boolean' ? (v ? 'yes' : 'no') : v),
        )
    if (audioFilter(o)) args.push('--af=' + audioFilter(o))
    const at = seek ?? (o.resume === false ? 0 : r.pos)
    if (at > 0) args.push('--start=' + at)
    const env = { ...process.env }
    for (const k of ['APPDIR', 'APPIMAGE', 'ARGV0', 'LD_PRELOAD']) delete env[k]
    const proc = spawn(this.bin, args, {
      env,
      windowsHide: true,
      stdio: win
        ? ['ignore', 'ignore', 'pipe']
        : ['ignore', 'ignore', 'pipe', 'pipe'],
    })
    this.children.add(proc)
    proc.once('close', () => this.children.delete(proc))
    const c = (this.current = { proc, id, props: {}, loaded: false })
    let log = ''
    proc.stderr.on('data', (b) => {
      log = (log + b).slice(-1000)
    })
    const failed = () => {
      if (c === this.current) {
        this.stop()
        this.send(
          'error',
          'No se pudo iniciar el reproductor. Revisa el archivo o prueba sin aceleración. ' +
            log.slice(-250),
        )
      }
    }
    proc.on('error', failed)
    proc.on('exit', () => {
      if (c === this.current) c.loaded ? this.stop() : failed()
    })
    c.timeout = setTimeout(failed, 25000)
    const ready = (socket) => {
      if (c !== this.current) return socket.destroy()
      c.socket = socket
      socket.on('error', () => {})
      createInterface({ input: socket }).on('line', (line) => {
        if (this.current !== c) return
        let m
        try {
          m = JSON.parse(line)
        } catch {
          return
        }
        if (m.event === 'client-message' && m.args?.[0] === 'framea') {
          if (m.args[1] === 'next' || m.args[1] === 'prev')
            this.send('navigate', m.args[1])
          else if (m.args[1] === 'mark')
            this.send('mark', { time: c.props['time-pos'] || 0, id: c.id })
        } else if (m.event === 'property-change') {
          if (m.data == null) return
          c.props[m.name] = m.data
          if (
            !['time-pos', 'estimated-vf-fps', 'frame-drop-count'].includes(
              m.name,
            )
          )
            this.send('prop', { key: m.name, value: m.data })
        } else if (m.event === 'file-loaded') {
          clearTimeout(c.timeout)
          c.loaded = true
          this.send('started', { id, name: r.name })
          this.db.db
            .prepare('UPDATE videos SET played=? WHERE id=?')
            .run(Date.now(), id)
        } else if (m.event === 'end-file') {
          if (m.reason === 'error') failed()
          else this.stop(m.reason === 'eof')
        } else if (m.error && m.error !== 'success' && m.request_id === 42)
          failed()
      })
      observed.forEach((k, i) => this.command('observe_property', i + 1, k))
      const shortcuts = {
        next: o.nextKey || 'Ctrl+RIGHT',
        prev: o.prevKey || 'Ctrl+LEFT',
        mark: o.markKey || 'Ctrl+b',
      }
      const lines = Object.entries(shortcuts)
        .filter(([, v]) => /^[a-z0-9+_-]{1,24}$/i.test(v))
        .map(([k, v]) => v + ' script-message framea ' + k)
        .join('\n')
      this.command('define-section', 'framea', lines, 'force')
      this.command('enable-section', 'framea')
      socket.write(
        JSON.stringify({
          request_id: 42,
          command: ['loadfile', r.file, 'replace'],
        }) + '\n',
      )
      let t = 0
      c.tick = setInterval(() => {
        if (!c.loaded) return
        this.send('tick', {
          pos: c.props['time-pos'] || 0,
          fps: c.props['estimated-vf-fps'],
          drops: c.props['frame-drop-count'],
        })
        if (++t % 12 === 0) this.checkpoint()
      }, 500)
    }
    if (win) {
      const connect = () => {
        if (this.current !== c) return
        const socket = net.connect(pipe)
        socket.once('connect', () => ready(socket))
        socket.once('error', () => {
          if (!c.socket) setTimeout(connect, 120)
        })
      }
      connect()
    } else ready(proc.stdio[3])
  }
  control({ key, value }) {
    const c = this.current
    if (!c) return
    if (properties.has(key)) this.command('set_property', key, value)
    else if (
      ['pause', 'fullscreen', 'mute', 'ontop', 'sub-visibility'].includes(key)
    )
      this.command('cycle', key)
    else if (
      ['frame-step', 'frame-back-step', 'ab-loop', 'revert-seek'].includes(key)
    )
      this.command(key)
    else if (key === 'seek' || key === 'jump')
      this.command(
        'seek',
        Number(value),
        key === 'seek' ? 'absolute+exact' : 'relative+exact',
      )
    else if (key === 'audioFilter')
      this.command('af', 'set', audioFilter(value))
    else if (key === 'screenshot')
      this.command('screenshot', value ? 'subtitles' : 'video')
    else if (key === 'reverse')
      this.command(
        'set_property',
        'play-direction',
        value ? 'backward' : 'forward',
      )
    else if (key === 'flip')
      this.command('vf', 'toggle', value ? 'hflip' : 'vflip')
    else if (key === 'mini') {
      this.command('set_property', 'ontop', true)
      this.command('set_property', 'window-scale', 0.35)
    } else if (key === 'sleep') {
      clearTimeout(c.sleep)
      if (value > 0) c.sleep = setTimeout(() => this.stop(), value * 60000)
    } else if (key === 'stop') this.stop()
  }
}
module.exports = { Cinema, audioFilter }
