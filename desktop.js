'use strict'
const {
  app,
  dialog,
  ipcMain,
  shell,
  powerSaveBlocker,
  powerMonitor,
} = require('electron')
const path = require('node:path'),
  fs = require('node:fs/promises')
const { pathToFileURL } = require('node:url')
const { Catalog, tool, videoExt } = require('./catalog')
const { Cinema } = require('./cinema')
const { Analysis } = require('./research')
module.exports = function desktop(win) {
  const home = app.getPath('userData'),
    tools = path.join(process.resourcesPath, 'tools')
  const bin = (name) =>
    app.isPackaged
      ? path.join(tools, name + (process.platform === 'win32' ? '.exe' : ''))
      : name
  let blocker,
    ready = false,
    initial = [],
    quit = false
  function send(k, v) {
    if (
      k === 'started' ||
      (k === 'prop' && v.key === 'pause' && v.value === false)
    ) {
      if (blocker == null)
        blocker = powerSaveBlocker.start('prevent-display-sleep')
    }
    if (
      (k === 'closed' || (k === 'prop' && v.key === 'pause' && v.value)) &&
      blocker != null
    ) {
      powerSaveBlocker.stop(blocker)
      blocker = null
    }
    if (!win.isDestroyed() && !quit) win.webContents.send('desktop:event', k, v)
  }
  const db = new Catalog(home, bin, send)
  const engine = new Cinema(
    db,
    process.env.FRAMEA_TEST_MPV && !app.isPackaged
      ? process.env.FRAMEA_TEST_MPV
      : path.join(
          tools,
          'engine',
          process.platform === 'win32' ? 'mpv.exe' : 'bin/mpv',
        ),
    send,
  )
  const analysis = new Analysis(db, send)
  const { Worker } = require('node:worker_threads')
  let task
  const stopTask = () => {
    task?.postMessage({ cancel: true })
    analysis.cancel()
  }
  async function study(r, d) {
    const meta = await db.info(r.id)
    if (task || analysis.proc)
      throw Error('Espera a que termine la tarea anterior.')
    const profile = db.get('options', {}).profile
    const threads =
      profile === 'max'
        ? Math.min(8, require('node:os').availableParallelism())
        : profile === 'eco' ||
            profile === 'play' ||
            (profile === 'auto' && powerMonitor.isOnBatteryPower())
          ? 1
          : 2
    return new Promise((resolve, reject) => {
      const worker = (task = new Worker(
        path.join(__dirname, 'analysis-worker.js'),
        { workerData: { binary: bin('ffmpeg'), meta, r, d, threads } },
      ))
      worker.on('message', (m) => {
        if (m.k) send(m.k, m.v)
        else {
          task = null
          if (m.error) reject(Error(m.error))
          else resolve(m.result)
        }
      })
      worker.on('error', reject)
      worker.on('exit', (code) => {
        if (task === worker) task = null
        if (code) reject(Error('El análisis se interrumpió.'))
      })
    })
  }
  const pick = async (properties) =>
    (await dialog.showOpenDialog(win, { properties })).filePaths
  async function ingest(files) {
    const ids = [],
      roots = db.get('roots', [])
    let changed = false
    for (const file of files) {
      if (!path.isAbsolute(file)) continue
      const stat = await fs.stat(file).catch(() => null)
      if (stat?.isDirectory()) {
        if (!roots.includes(file)) {
          roots.push(file)
          changed = true
        }
      } else if (
        stat?.isFile() &&
        /\.m3u8?$/i.test(file) &&
        stat.size < 4000000
      ) {
        for (const line of (await fs.readFile(file, 'utf8')).split(/\r?\n/)) {
          if (!line || line.startsWith('#') || line.includes('://')) continue
          const id = await db
            .add(path.resolve(path.dirname(file), line))
            .catch(() => null)
          if (id) ids.push(id)
        }
      } else if (stat?.isFile()) {
        const id = await db.add(file)
        if (id) ids.push(id)
      }
    }
    if (changed) {
      db.set('roots', roots)
      db.scan().catch((e) => send('error', e.message))
    }
    return ids
  }
  async function launch(args) {
    const files = args
      .filter((s) => !s.startsWith('-') && videoExt.test(s))
      .map((s) => path.resolve(s))
    if (!files.length) return
    const ids = await ingest(files)
    if (ready) send('open', ids)
    else initial = ids
  }
  app.on('second-instance', (_, argv) => {
    win.restore()
    win.focus()
    launch(argv.slice(1)).catch(() => {})
  })
  const launching = app.isPackaged
    ? launch(process.argv.slice(1)).catch(() => {})
    : Promise.resolve()
  win.on('close', () => {
    quit = true
    engine.shutdown()
    stopTask()
  })
  win.webContents.on('render-process-gone', () => {
    engine.stop()
    stopTask()
  })
  win.on('resize', () => {
    clearTimeout(win.sizeTimer)
    win.sizeTimer = setTimeout(() => {
      if (!win.isDestroyed() && !win.isFullScreen() && !win.isMaximized())
        db.set('size', win.getSize())
    }, 700)
  })
  const size = db.get('size', null)
  if (size) win.setSize(...size)
  const save = async (name, data) => {
    const { filePath } = await dialog.showSaveDialog(win, { defaultPath: name })
    if (filePath) await fs.writeFile(filePath, data)
    return !!filePath
  }
  ipcMain.handle('desktop:call', async (e, k, d = {}) => {
    if (e.senderFrame !== win.webContents.mainFrame)
      throw Error('Ventana desconocida')
    const row = () => db.row(d.id)
    switch (k) {
      case 'init':
        await launching
        ready = true
        db.trim(db.get('options', {}).cache || 512).catch(() => {})
        setTimeout(() => db.scan().catch(() => {}), 400)
        return {
          options: db.get('options', {}),
          queue: db.get('queue', []),
          lists: db.get('lists', []),
          initial,
          batch: db.get('batch', []),
          battery: powerMonitor.isOnBatteryPower(),
          home,
        }
      case 'root':
      case 'files':
      case 'drop':
        return ingest(
          k === 'drop'
            ? d
            : await pick(
                k === 'root'
                  ? ['openDirectory']
                  : ['openFile', 'multiSelections'],
              ),
        )
      case 'list':
        return { rows: db.list(), roots: db.get('roots', []) }
      case 'scan':
        return db.scan()
      case 'forget':
        db.set(
          'roots',
          db.get('roots', []).filter((r) => r !== d.root),
        )
        db.db
          .prepare('UPDATE videos SET available=0,root=NULL WHERE root=?')
          .run(d.root)
        return db.scan()
      case 'retain':
        return db.retain(d.ids)
      case 'preview': {
        const data = await tool(bin('ffmpeg'), [
          '-threads',
          '2',
          '-ss',
          String(Math.max(0, +d.time || 0)),
          '-i',
          row().file,
          '-vf',
          'scale=240:-2',
          '-frames:v',
          '1',
          '-c:v',
          'mjpeg',
          '-f',
          'image2pipe',
          'pipe:1',
        ])
        return 'data:image/jpeg;base64,' + data.toString('base64')
      }
      case 'thumb':
        return db.thumb(d.id)
      case 'info':
        return db.info(d.id, true)
      case 'save':
        if (['options', 'queue', 'lists', 'batch'].includes(d.key))
          db.set(d.key, d.value)
        return
      case 'flag':
        if (['star', 'seen'].includes(d.key))
          db.db
            .prepare('UPDATE videos SET ' + d.key + '=? WHERE id=?')
            .run(d.value ? 1 : 0, d.id)
        return
      case 'prefs':
        db.prefs(d.id, d.values)
        return
      case 'poster': {
        const [poster] = await pick(['openFile'])
        if (poster) db.prefs(d.id, { poster })
        return
      }
      case 'locate':
        return shell.showItemInFolder(row().file)
      case 'play':
        return engine.start(d.id, d.time)
      case 'control':
        return engine.control(d)
      case 'external': {
        const file = d.file || (await pick(['openFile']))[0]
        if (!file || !path.isAbsolute(file)) return
        if (d.type === 'lut' && /\.cube$/i.test(file))
          engine.command('set_property', 'lut', file)
        else if (
          d.type === 'sub' &&
          /\.(srt|ass|ssa|vtt|sub|idx|sup)$/i.test(file)
        )
          engine.command('sub-add', file, 'select')
        else if (
          d.type === 'audio' &&
          /\.(wav|flac|aac|mp3|mka|opus|m4a|ac3|ogg)$/i.test(file)
        )
          engine.command('audio-add', file, 'select')
        else throw Error('Formato de archivo no admitido')
        return
      }
      case 'dialogues': {
        const txt = await tool(
          bin('ffmpeg'),
          [
            '-i',
            row().file,
            '-map',
            '0:s:' + Number(d.index),
            '-f',
            'srt',
            'pipe:1',
          ],
          60000,
        )
        return txt.toString()
      }
      case 'backup': {
        const dest = await dialog.showSaveDialog(win, {
          defaultPath: 'Biblioteca-' + Date.now() + '.sqlite',
        })
        if (!dest.filePath) return
        if (await fs.stat(dest.filePath).catch(() => null))
          throw Error(
            'Elige un nombre nuevo para conservar las copias anteriores.',
          )
        await require('node:sqlite').backup(db.db, dest.filePath)
        return true
      }
      case 'relink': {
        const [file] = await pick(['openFile'])
        if (!file) return
        if (!videoExt.test(file))
          throw Error('Selecciona un archivo multimedia.')
        const r = row(),
          stat = await fs.stat(file)
        if (r.size !== stat.size)
          throw Error('El tamaño no coincide con el original.')
        db.db
          .prepare(
            'UPDATE videos SET file=?,root=NULL,available=1,mtime=?,meta=NULL WHERE id=?',
          )
          .run(file, Math.trunc(stat.mtimeMs), r.id)
        return
      }
      case 'openAnalysis': {
        const r = row()
        return {
          name: path.basename(r.file),
          key: [r.id, r.mtime, r.size].join('-'),
          url: pathToFileURL(r.file).href,
          metadata: await ipcMainOpen(r.file),
        }
      }
      case 'research':
        return study(row(), d)
      case 'cancel':
        return stopTask()
      case 'pause':
        if (task) return task.postMessage({ pause: d.value })
        return analysis.pause(d.value)
      case 'project':
        return JSON.parse(
          db.db.prepare('SELECT data FROM projects WHERE id=?').get(d.id)
            ?.data || '{}',
        )
      case 'store':
        row()
        db.prefs(d.id, { project: true })
        db.db
          .prepare('INSERT OR REPLACE INTO projects VALUES(?,?)')
          .run(d.id, JSON.stringify(d.data))
        return
      case 'duplicates': {
        const { createHash } = require('node:crypto')
        const candidates = db.db
          .prepare(
            'SELECT id,file,size FROM videos WHERE available=1 AND size IN (SELECT size FROM videos WHERE available=1 GROUP BY size HAVING COUNT(*)>1)',
          )
          .all()
        const groups = new Map()
        for (const r of candidates) {
          const handle = await fs.open(r.file, 'r').catch(() => null)
          if (!handle) continue
          try {
            const hash = createHash('sha256').update(String(r.size))
            const buf = Buffer.alloc(65536)
            for (const off of [
              0,
              Math.floor(r.size / 2),
              Math.max(0, r.size - buf.length),
            ]) {
              const n = await handle.read(buf, 0, buf.length, off)
              hash.update(buf.subarray(0, n.bytesRead))
            }
            const key = hash.digest('hex')
            if (!groups.has(key)) groups.set(key, [])
            groups.get(key).push(r.id)
          } finally {
            await handle.close()
          }
        }
        return [...groups.values()].filter((ids) => ids.length > 1)
      }
      case 'pdf':
        return save(
          'Informe.pdf',
          await win.webContents.printToPDF({ printBackground: true }),
        )
      case 'export':
        return save(d.name, d.data)
      case 'exportQueue':
        return save(
          'Lista.m3u8',
          '#EXTM3U\n' + d.ids.map((id) => db.row(id).file).join('\n'),
        )
      case 'frames':
        if (task) throw Error('Espera a que termine el análisis.')
        return analysis.export(row(), d, win)
      case 'wall': {
        for (const base of new Set([
          app.getPath('documents'),
          path.join(app.getPath('home'), 'Documentos'),
        ])) {
          const dir = path.join(base, 'Personalizacion', 'Discord')
          const files = (await fs.readdir(dir).catch(() => [])).filter((n) =>
            /^\d+\.(png|webp|jpe?g)$/i.test(n),
          )
          if (!files.length) continue
          const others = files.filter((x) => x !== d.name)
          const name =
            d.next && others.length
              ? others[Math.floor(Math.random() * others.length)]
              : files.includes(d.name)
                ? d.name
                : files[0]
          return { name, url: pathToFileURL(path.join(dir, name)).href }
        }
        throw Error(
          'No se encontraron fondos numerados en Personalizacion/Discord.',
        )
      }
      case 'purge':
        await fs.rm(path.join(home, 'thumbs'), { recursive: true, force: true })
        return
      case 'updates':
        return shell.openExternal(
          'https://github.com/SebastianDeJesusHdz2/Framea/releases/latest',
        )
      default:
        throw Error('Acción no disponible')
    }
  })
}
const { open: ipcMainOpen } = require('./media')
