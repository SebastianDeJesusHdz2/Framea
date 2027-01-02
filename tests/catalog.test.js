const test = require('node:test'),
  assert = require('node:assert/strict')
const { Catalog, episode, norm } = require('../catalog')
const { inspect, Analysis } = require('../research')
const fs = require('node:fs/promises'),
  os = require('node:os'),
  path = require('node:path')
async function setup(t) {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'Framea prueba '))
  const db = new Catalog(
    home,
    (s) => s,
    () => {},
  )
  t.after(async () => {
    for (const w of db.watchers) w.close()
    clearTimeout(db.timer)
    db.db.close()
    await fs.rm(home, { recursive: true, force: true })
  })
  return { home, db }
}
test('Orden natural e identificación de series', () => {
  assert.equal(episode('Prueba S02E13').episode, 13)
  assert.equal(episode('Sol 1x09').season, 1)
  assert.equal(norm('Árbol'), norm('arbol'))
})
test('Carpetas, enlaces circulares, desconexión y restauración sin perder preferencias', async (t) => {
  const { home, db } = await setup(t)
  const root = path.join(home, 'Serie'),
    sub = path.join(root, 'Temporada')
  await fs.mkdir(sub, { recursive: true })
  await fs.symlink(root, path.join(sub, 'enlace'), 'junction')
  for (const name of ['Sol S01E10.MKV', 'Sol S01E02.mp4', 'nota.txt'])
    await fs.writeFile(path.join(sub, name), 'video')
  db.set('roots', [root])
  await db.scan()
  const list = db.list()
  assert.equal(list.length, 2)
  assert.equal(list[0].episode, 2)
  db.prefs(list[0].id, { tracks: { aid: 2 } })
  await fs.rename(root, root + '2')
  await db.scan()
  assert.equal(db.list()[0].available, 0)
  await fs.rename(root + '2', root)
  await db.scan()
  assert.equal(db.list()[0].available, 1)
  assert.equal(db.list()[0].prefs.tracks.aid, 2)
})
test('Detecta un corte estable e ignora un destello de un solo fotograma', () => {
  const a = inspect()
  ;[40, 40, 40, 230, 40, 40, 40, 170, 170, 170].forEach((v, i) =>
    a.frame(Buffer.alloc(80 * 46 * 3, v), i / 24),
  )
  assert.deepEqual(
    a.result().cuts.map((c) => c.time),
    [7 / 24],
  )
})
test('Base de datos de diez mil vídeos', async (t) => {
  const { db } = await setup(t)
  db.db.exec('BEGIN')
  for (let i = 0; i < 10000; i++)
    db.upsert.run('/video/Árbol ' + i + '.mkv', '/video', 1, 1, 1)
  db.db.exec('COMMIT')
  const list = db.list().map((r) => norm(r.name))
  const start = performance.now()
  assert.equal(list.filter((s) => s.includes('arbol 99')).length, 111)
  t.diagnostic(
    'Búsqueda en memoria tras cargar los títulos: ' +
      (performance.now() - start).toFixed(2) +
      ' ms',
  )
})
test('Mide un corte con marcas de tiempo reales y audio en un MKV local', async (t) => {
  const { home, db } = await setup(t)
  const file = path.join(home, 'Escena.mkv')
  require('node:child_process').execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=black:s=320x180:r=24:d=1',
    '-f',
    'lavfi',
    '-i',
    'color=white:s=320x180:r=24:d=1',
    '-f',
    'lavfi',
    '-i',
    'anullsrc=d=2',
    '-filter_complex',
    '[0:v][1:v]concat=n=2:v=1:a=0[v]',
    '-map',
    '[v]',
    '-map',
    '2:a',
    '-c:v',
    'ffv1',
    '-c:a',
    'pcm_s16le',
    file,
  ])
  const id = await db.add(file)
  const a = await new Analysis(db, () => {}).run(db.row(id), { sound: true })
  assert.equal(a.frames, 48)
  assert.equal(a.cuts[0].time, 1)
  assert.ok(a.sound.length >= 19)
})
test('Al cerrar la app se detienen los reproductores propios que aún no han terminado', () => {
  const { Cinema } = require('../cinema')
  const { EventEmitter } = require('node:events')
  const engine = new Cinema(null, null, () => {})
  const signals = []
  const active = Object.assign(new EventEmitter(), {
    exitCode: null,
    kill(signal) {
      signals.push(signal)
    },
  })
  const ended = {
    exitCode: 0,
    kill() {
      assert.fail('No se debe señalar a un proceso terminado')
    },
  }
  engine.current = { id: 7, loaded: false, proc: active }
  engine.children.add(active)
  engine.children.add(ended)
  engine.shutdown()
  active.emit('close')
  assert.equal(engine.current, null)
  assert.deepEqual(signals, ['SIGKILL'])
})
