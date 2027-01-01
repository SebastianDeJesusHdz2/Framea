'use strict'
const { DatabaseSync } = require('node:sqlite')
const fs = require('node:fs/promises'),
  path = require('node:path')
const { watch } = require('node:fs')
const { spawn } = require('node:child_process')
const { createHash } = require('node:crypto')
const videoExt =
  /\.(mkv|mp4|avi|mov|webm|m4v|flv|wmv|mpe?g|ts|mts|m2ts|vob|ogv|3gp|mxf|m2v|rmvb|divx|asf|mpv|flac|mp3|aac|ogg|m4a|wav|opus)$/i
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const sort = new Intl.Collator('es', { numeric: true, sensitivity: 'base' })
function episode(name) {
  const m = name.match(
    /(?:^|[ ._-])(?:s(\d{1,3})[ ._-]*e(\d{1,4})|(\d{1,3})x(\d{1,4})|(?:ep?|cap(?:itulo)?)\s*(\d{1,4})|[- ](\d{1,3})(?=[ ._\[]|$))/i,
  )
  if (!m) return {}
  return {
    series: name
      .slice(0, m.index)
      .replace(/[._-]+/g, ' ')
      .trim(),
    season: +(m[1] || m[3] || 1),
    episode: +(m[2] || m[4] || m[5] || m[6]),
  }
}
function tool(bin, args, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      bin,
      ['-v', 'error', '-protocol_whitelist', 'file,pipe', ...args],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout },
    )
    const chunks = []
    let size = 0
    proc.stdout.on('data', (b) => {
      if ((size += b.length) > 12 * 1024 * 1024) proc.kill()
      else chunks.push(b)
    })
    proc.on('error', reject)
    proc.on('close', (code) =>
      code
        ? reject(Error('No se pudo leer el archivo'))
        : resolve(Buffer.concat(chunks)),
    )
  })
}
class Catalog {
  constructor(home, bin, send) {
    this.home = home
    this.bin = bin
    this.send = send
    this.db = new DatabaseSync(path.join(home, 'biblioteca.sqlite'))
    this.db.exec(`PRAGMA journal_mode=WAL;PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS videos(id INTEGER PRIMARY KEY,file TEXT UNIQUE,root TEXT,size INTEGER,mtime INTEGER,available INTEGER DEFAULT 1,added INTEGER,meta TEXT,prefs TEXT DEFAULT '{}',pos REAL DEFAULT 0,played INTEGER DEFAULT 0,star INTEGER DEFAULT 0,seen INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS by_root ON videos(root);CREATE INDEX IF NOT EXISTS by_played ON videos(played);
 CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
 CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY,data TEXT);`)
    this.upsert = this.db
      .prepare(`INSERT INTO videos(file,root,size,mtime,added) VALUES(?,?,?,?,?)
 ON CONFLICT(file) DO UPDATE SET root=coalesce(excluded.root,root),available=1,
 meta=CASE WHEN size=excluded.size AND mtime=excluded.mtime THEN meta END,size=excluded.size,mtime=excluded.mtime
 WHERE available=0 OR size!=excluded.size OR mtime!=excluded.mtime OR (excluded.root IS NOT NULL AND root IS NOT excluded.root)`)
    this.find = this.db.prepare('SELECT * FROM videos WHERE id=?')
    this.watchers = []
    this.jobs = new Map()
    this.pending = []
    this.active = 0
  }
  get(k, fallback) {
    const r = this.db.prepare('SELECT value FROM settings WHERE key=?').get(k)
    return r ? JSON.parse(r.value) : fallback
  }
  set(k, v) {
    this.db
      .prepare('INSERT OR REPLACE INTO settings VALUES(?,?)')
      .run(k, JSON.stringify(v))
  }
  row(id) {
    const v = this.find.get(id)
    if (!v) throw Error('Archivo fuera del catálogo')
    return {
      ...v,
      prefs: JSON.parse(v.prefs),
      meta: JSON.parse(v.meta || '{}'),
      name: path.parse(v.file).name,
    }
  }
  prefs(id, values) {
    const r = this.row(id)
    this.db
      .prepare('UPDATE videos SET prefs=? WHERE id=?')
      .run(JSON.stringify({ ...r.prefs, ...values }), id)
  }
  async add(file, root = null) {
    if (!path.isAbsolute(file) || !videoExt.test(file)) return
    const s = await fs.stat(file)
    if (!s.isFile()) return
    this.upsert.run(file, root, s.size, Math.trunc(s.mtimeMs), Date.now())
    return this.db.prepare('SELECT id FROM videos WHERE file=?').get(file).id
  }
  async scan() {
    if (this.scanning) {
      this.again = true
      return
    }
    this.scanning = true
    let n = 0,
      offline = []
    try {
      for (const w of this.watchers) w.close()
      this.watchers = []
      for (const root of this.get('roots', [])) {
        const missing = new Set(
          this.db
            .prepare('SELECT file FROM videos WHERE root=? AND available=1')
            .all(root)
            .map((r) => r.file),
        )
        const dirs = [root],
          excluded =
            this.get('options', {})
              .exclude?.split(',')
              .map((x) => x.trim()) || []
        while (dirs.length) {
          const dir = dirs.pop()
          let entries
          try {
            entries = await fs.readdir(dir, { withFileTypes: true })
          } catch {
            offline.push(dir)
            continue
          }
          if (this.watchers.length < 650)
            try {
              const w = watch(dir, { persistent: false }, () => {
                clearTimeout(this.timer)
                this.timer = setTimeout(() => this.scan().catch(() => {}), 1800)
              })
              w.on('error', () => w.close())
              this.watchers.push(w)
            } catch {}
          const files = []
          for (const e of entries) {
            if (
              e.name.startsWith('.') ||
              excluded.includes(e.name) ||
              e.isSymbolicLink()
            )
              continue
            const file = path.join(dir, e.name)
            if (e.isDirectory()) dirs.push(file)
            else if (e.isFile() && videoExt.test(file)) files.push(file)
          }
          for (let i = 0; i < files.length; i += 48) {
            const batch = await Promise.all(
              files
                .slice(i, i + 48)
                .map(async (file) => [
                  file,
                  await fs.stat(file).catch(() => null),
                ]),
            )
            this.db.exec('BEGIN')
            try {
              for (const [file, s] of batch)
                if (s) {
                  missing.delete(file)
                  this.upsert.run(
                    file,
                    root,
                    s.size,
                    Math.trunc(s.mtimeMs),
                    Date.now(),
                  )
                  n++
                }
              this.db.exec('COMMIT')
            } catch (e) {
              this.db.exec('ROLLBACK')
              throw e
            }
            if (n % 240 < 48) this.send('scan', { n })
          }
        }
        const off = this.db.prepare(
          'UPDATE videos SET available=0 WHERE file=?',
        )
        this.db.exec('BEGIN')
        try {
          for (const file of missing) off.run(file)
          this.db.exec('COMMIT')
        } catch (e) {
          this.db.exec('ROLLBACK')
          throw e
        }
      }
    } finally {
      this.scanning = false
      this.send('scan', { n, offline, done: true })
      if (this.again) {
        this.again = false
        setImmediate(() => this.scan().catch(() => {}))
      }
    }
  }
  list() {
    return this.db
      .prepare(
        'SELECT id,file,root,size,mtime,available,added,meta,pos,played,star,seen,prefs FROM videos',
      )
      .all()
      .map((r) => {
        const prefs = JSON.parse(r.prefs),
          name = prefs.title || path.parse(r.file).name,
          ep = episode(name)
        return {
          ...r,
          ...ep,
          series: ep.episode
            ? ep.series || path.basename(path.dirname(r.file))
            : '',
          name,
          meta: JSON.parse(r.meta || '{}'),
          prefs,
          folder: path.dirname(r.file),
        }
      })
      .sort((a, b) => sort.compare(a.file, b.file))
  }
  async info(id, full = false) {
    const r = this.row(id)
    if (r.meta.format && !full) return r.meta
    const result = JSON.parse(
      await tool(this.bin('ffprobe'), [
        '-show_chapters',
        '-show_streams',
        '-show_format',
        '-of',
        'json',
        r.file,
      ]),
    )
    const v =
      result.streams.find(
        (s) => s.codec_type === 'video' && !s.disposition?.attached_pic,
      ) || {}
    const [num, den] = String(v.avg_frame_rate).split('/')
    const attached = result.streams.find((s) => s.disposition?.attached_pic)
    const nfo = path.join(
      path.dirname(r.file),
      path.parse(r.file).name + '.nfo',
    )
    let title, plot
    const nfoStat = await fs.stat(nfo).catch(() => null)
    if (nfoStat?.isFile() && nfoStat.size < 1048576) {
      const xml = await fs.readFile(nfo, 'utf8').catch(() => '')
      title = xml.match(/<title>([^<]*)<\/title>/i)?.[1]
      plot = xml.match(/<plot>([^<]*)<\/plot>/i)?.[1]
    }
    const meta = {
      plot,
      cover: attached?.index,
      format: result.format.format_name,
      duration: Number(result.format.duration) || 0,
      codec: v.codec_name,
      width: v.width,
      height: v.height,
      fps: +num / +den || 0,
      bitrate: +result.format.bit_rate || 0,
      color: v.color_space,
      title: title || result.format.tags?.title,
    }
    this.db
      .prepare('UPDATE videos SET meta=? WHERE id=? AND mtime=?')
      .run(JSON.stringify(meta), id, r.mtime)
    return full
      ? {
          ...meta,
          streams: result.streams.map((s) => ({
            index: s.index,
            type: s.codec_type,
            codec: s.codec_name,
            lang: s.tags?.language,
            title: s.tags?.title,
            channels: s.channels,
          })),
          chapters: result.chapters.map((c) => ({
            time: +c.start_time,
            title: c.tags?.title,
          })),
        }
      : meta
  }
  thumb(id) {
    if (this.jobs.has(id)) return this.jobs.get(id)
    const task = new Promise((resolve, reject) => {
      this.pending.push({ id, resolve, reject })
      this.drain()
    }).finally(() => this.jobs.delete(id))
    this.jobs.set(id, task)
    return task
  }
  drain() {
    while (
      this.active < (this.get('options', {}).profile === 'eco' ? 1 : 2) &&
      this.pending.length
    ) {
      const job = this.pending.shift()
      this.active++
      this.image(job.id)
        .then(job.resolve, job.reject)
        .finally(() => {
          this.active--
          this.drain()
        })
    }
  }
  retain(ids) {
    const visible = new Set(ids)
    this.pending = this.pending.filter((job) => {
      if (visible.has(job.id)) return true
      job.resolve(null)
      return false
    })
  }
  async trim(maxMB) {
    const dir = path.join(this.home, 'thumbs'),
      items = []
    for (const entry of await fs.readdir(dir).catch(() => [])) {
      if (!entry.endsWith('.jpg')) continue
      const file = path.join(dir, entry)
      const s = await fs.stat(file).catch(() => null)
      if (s) items.push({ file, size: s.size, time: s.mtimeMs })
    }
    let bytes = items.reduce((a, b) => a + b.size, 0)
    for (const item of items.sort((a, b) => a.time - b.time)) {
      if (bytes <= maxMB * 1048576) break
      await fs.unlink(item.file).catch(() => {})
      bytes -= item.size
    }
    return bytes
  }
  async image(id) {
    const r = this.row(id),
      dir = path.join(this.home, 'thumbs')
    const cache = path.join(
      dir,
      createHash('sha256')
        .update(JSON.stringify([r.file, r.size, r.mtime, r.prefs.poster]))
        .digest('hex') + '.jpg',
    )
    let b = await fs.readFile(cache).catch(() => null)
    if (!b) {
      if (!r.available) return
      const meta = await this.info(id).catch(() => ({}))
      let img
      for (const f of [
        r.prefs.poster,
        path.parse(r.file).name + '.jpg',
        'poster.jpg',
        'cover.jpg',
        'folder.jpg',
      ].filter(Boolean)) {
        const p = path.resolve(path.dirname(r.file), f)
        if (
          /\.(jpe?g|png|webp)$/i.test(p) &&
          (await fs.stat(p).catch(() => null))?.isFile()
        ) {
          img = p
          break
        }
      }
      const args = [
        '-threads',
        '2',
        '-frames:v',
        '1',
        '-vf',
        'scale=360:220:force_original_aspect_ratio=decrease',
        '-c:v',
        'mjpeg',
        '-f',
        'image2pipe',
        'pipe:1',
      ]
      b = await tool(this.bin('ffmpeg'), [
        '-threads',
        '2',
        ...(img || meta.cover != null
          ? []
          : ['-ss', String(Math.min(65, (meta.duration || 0) * 0.16))]),
        '-i',
        img || r.file,
        ...(!img && meta.cover != null ? ['-map', '0:' + meta.cover] : []),
        ...args,
      ])
      if (!b.length) return
      await fs.mkdir(dir, { recursive: true })
      await fs.writeFile(cache, b)
    }
    return {
      src: 'data:image/jpeg;base64,' + b.toString('base64'),
      meta: this.row(id).meta,
    }
  }
}
module.exports = { Catalog, episode, videoExt, norm, tool }
