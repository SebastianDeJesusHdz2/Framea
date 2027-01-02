// Linux x64 con sesión gráfica. El generador usa solo material sintético.
const { _electron } = require('playwright-core')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')

async function testPortable() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'Framea QA '))
  const isolated = path.join(home, 'bin')
  const profile = path.join(home, 'config')
  const source = path.join(home, 'Prueba de reproducción S01E02.mkv')
  const subtitle = path.join(home, 'texto.srt')
  let app
  try {
    fs.mkdirSync(isolated)
    for (const name of [
      'sh',
      'bash',
      'fusermount',
      'fusermount3',
      'dirname',
      'readlink',
      'realpath',
      'uname',
      'env',
      'grep',
      'sed',
      'cat',
      'head',
      'ls',
    ]) {
      const item = path.join('/usr/bin', name)
      if (fs.existsSync(item)) fs.symlinkSync(item, path.join(isolated, name))
    }
    fs.writeFileSync(
      subtitle,
      '1\n00:00:00,100 --> 00:00:04,800\nPrueba de subtítulos\n',
    )
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=s=640x360:r=24:d=15',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=d=15',
      '-i',
      subtitle,
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-map',
      '1:a',
      '-map',
      '2:s',
      '-metadata:s:a:0',
      'language=spa',
      '-metadata:s:a:1',
      'language=eng',
      '-c:v',
      'libvpx-vp9',
      '-deadline',
      'realtime',
      '-threads',
      '2',
      '-c:a',
      'libopus',
      '-c:s',
      'srt',
      source,
    ])
    app = await _electron.launch({
      executablePath: path.resolve(
        process.argv[2] || 'dist/Framea-0.5.0-x86_64.AppImage',
      ),
      args: ['--user-data-dir=' + profile, source],
      env: {
        ...process.env,
        HOME: home,
        PATH: isolated,
        XDG_CONFIG_HOME: path.join(home, '.config'),
        FRAMEA_TEST_MPV: '',
      },
    })
    const p = await app.firstWindow()
    p.setDefaultTimeout(20000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    assert.equal(await app.evaluate(({ app }) => app.isPackaged), true)
    await p.waitForFunction(
      () => Number(document.querySelector('#position')?.value) > 0.5,
    )
    assert.match(await p.innerText('#playing'), /S01E02/)
    await p.click('[data-do=tracks]')
    assert.match(await p.innerText('#p-aid'), /spa/)
    assert.match(await p.innerText('#p-aid'), /eng/)
    assert.match(await p.innerText('#p-sid'), /subrip/)
    await p.selectOption('#p-aid', '2')
    await p.selectOption('#p-sid', '1')
    await p.click('[data-do=close]')
    await p.click('[data-do=controls]')
    await p.click('[data-do=shot]')
    for (
      let i = 0;
      i < 50 && !fs.readdirSync(profile).some((f) => f.endsWith('.png'));
      i++
    )
      await delay(100)
    assert.ok(
      fs.readdirSync(profile).some((f) => f.endsWith('.png')),
      'Captura de reproducción',
    )
    await p.click('[data-do=close]')
    await p.click('[data-do=cmd][data-id=stop]')
    await p.waitForSelector('#dock', { state: 'hidden' })
    const r = await p.evaluate(
      async () => (await window.desktop.call('list')).rows[0],
    )
    assert.ok(r.pos > 0)
    assert.equal(r.prefs.tracks.aid, 2)
    assert.equal(r.prefs.tracks.sid, 1)
    const result = await p.evaluate(
      (id) => window.desktop.call('research', { id, sound: true }),
      r.id,
    )
    assert.equal(result.frames, 360)
    assert.ok(result.sound.length >= 149)
    await app.evaluate(({ dialog }, home) => {
      dialog.showOpenDialog = async () => ({ filePaths: [home] })
    }, home)
    for (const format of ['png', 'gif', 'webp']) {
      await p.evaluate(
        ([format, id]) =>
          window.desktop.call('frames', { id, format, duration: 1, time: 0 }),
        [format, r.id],
      )
      assert.equal(
        fs.readdirSync(home).filter((n) => n.endsWith('.' + format)).length,
        format === 'png' ? 12 : 1,
      )
    }
    // Close with video still playing. Only inspect direct children of this test instance.
    await p.locator('[data-do=play]').first().click()
    await p.waitForSelector('#dock:not([hidden])')
    await p.waitForTimeout(1800)
    const pid = await app.evaluate(() => process.pid)
    const children = fs
      .readFileSync('/proc/' + pid + '/task/' + pid + '/children', 'utf8')
      .trim()
      .split(/\s+/)
    const native = children.filter((n) => {
      try {
        return fs.readFileSync('/proc/' + n + '/comm', 'utf8').trim() === 'mpv'
      } catch {
        return false
      }
    })
    assert.ok(native.length, 'No se detectó el reproductor de prueba')
    await app.close()
    app = null
    for (
      let n = 0;
      n < 30 && native.some((id) => fs.existsSync('/proc/' + id));
      n++
    )
      await delay(100)
    assert.ok(
      native.every((id) => !fs.existsSync('/proc/' + id)),
      'Quedó un proceso nativo después del cierre',
    )
    assert.deepEqual(errors, [])
    console.log(
      'AppImage autónoma, apertura directa, pistas, captura, análisis y exportaciones verificados.',
    )
  } finally {
    if (app) await app.close()
    fs.rmSync(home, { recursive: true, force: true })
  }
}
testPortable().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
