'use strict'
if (window.desktop)
  (async () => {
    const call = window.desktop.call,
      $ = byId,
      root = $('shelf'),
      main = document.querySelector('main'),
      head = document.querySelector('header')
    const esc = (s) =>
      String(s ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
    const norm = (s) =>
      String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    const units = (n) =>
      n > 1073741824
        ? (n / 1073741824).toFixed(1) + ' GB'
        : (n / 1048576).toFixed(1) + ' MB'
    const stamp = (s) =>
      clock(Math.max(0, s || 0)) +
      '.' +
      String(Math.floor((s || 0) * 1000) % 1000).padStart(3, '0')
    const act = (action, title, id = '', cls = '') =>
      '<button class="' +
      cls +
      '" data-do="' +
      action +
      '" data-id="' +
      id +
      '">' +
      esc(title) +
      '</button>'
    const opts = (list, val) =>
      list
        .map((x) => {
          const [v, t] = Array.isArray(x) ? x : [x, x]
          return (
            '<option value="' +
            esc(v) +
            '" ' +
            (String(val) === String(v) ? 'selected' : '') +
            '>' +
            esc(t) +
            '</option>'
          )
        })
        .join('')
    const field = (label, id, value, type = 'text') =>
      '<label>' +
      label +
      '<input id="' +
      id +
      '" type="' +
      type +
      '" value="' +
      esc(value) +
      '"></label>'
    const sel = (label, id, list, val) =>
      '<label>' +
      label +
      '<select id="' +
      id +
      '">' +
      opts(list, val) +
      '</select></label>'
    const save = (key, value) => call('save', { key, value })
    const init = await call('init')
    const o = {
      theme: 'dark',
      profile: 'auto',
      resume: true,
      next: true,
      delay: 5,
      opacity: 28,
      alang: 'spa,es,eng',
      slang: 'spa,es,eng',
      bands: Array(10).fill(0),
      limiter: true,
      play: {},
      ...init.options,
    }
    let batch = init.batch || [],
      stopBatch = false,
      queue = init.queue,
      lists = init.lists,
      rows = [],
      index = new Map(),
      roots = [],
      current,
      props = {},
      page = 'Inicio',
      limit = 36,
      filtered = [],
      focusId,
      project = {},
      query = '',
      folder = '',
      category = '',
      countdown,
      timer,
      drag,
      studyId,
      analyzing = false
    const tabs = [
      'Inicio',
      'Biblioteca',
      'Series',
      'Favoritos',
      'Historial',
      'Cola',
      'Proyectos',
    ]
    root.innerHTML = `<img id="paper" hidden alt=""><div class="topbar"><span class="mark">◩</span>${tabs.map((t) => act('tab', t, t)).join('')}<div class="spacer"></div>${act('settings', '⚙ Ajustes')}${act('files', '＋ Abrir', '', 'primary')}</div>
<div class="area"><div class="flex"><h1 id="heading"></h1><div class="spacer"></div><input id="lookup" type="search" placeholder="Buscar título o carpeta" aria-label="Buscar">
${act('root', '＋ Carpeta')}${act('scan', '↻ Actualizar')}</div>
<div id="filters" class="flex"><select id="dirs" aria-label="Carpeta"></select><select id="kind" aria-label="Filtrar"></select>
<select id="sort" aria-label="Orden">${opts(['Nombre', 'Recientes', 'Modificación', 'Duración', 'Tamaño', 'Resolución', 'FPS'], o.sort)}</select>
${act('layout', '☷ Vista')}<span id="total"></span><span id="scanText"></span></div>
<div id="listTools" class="flex"></div><div id="grid"></div><button id="more" hidden>Mostrar más</button></div>
<div id="dock" hidden><div class="flex"><strong id="playing"></strong><span id="at"></span>${act('prev', '⏮')}${act('cmd', '⏯', 'pause')}${act('next', '⏭')}${act('tracks', 'Audio y subtítulos')}${act('controls', 'Controles')}${act('cmd', '⛶', 'fullscreen')}${act('cmd', '✕', 'stop')}</div><input type="range" step=".1" id="position" min="0" max="1" value="0" aria-label="Posición"></div>`
    document.body.insertAdjacentHTML(
      'beforeend',
      '<dialog id="pop"></dialog><div id="notice" hidden role="status"></div>',
    )
    const pop = $('pop')
    const modal = (title, html) => {
      pop.innerHTML =
        '<div class="flex"><h2>' +
        esc(title) +
        '</h2><div class="spacer"></div>' +
        act('close', '✕') +
        '</div>' +
        html
      if (!pop.open) pop.showModal()
      pop.scrollTop = 0
    }
    const say = (s) => {
      clearTimeout(timer)
      $('notice').textContent = s
      $('notice').hidden = false
      timer = setTimeout(() => ($('notice').hidden = true), 5000)
    }
    const safe =
      (fn) =>
      async (...args) => {
        try {
          await fn(...args)
        } catch (e) {
          say(e.message)
          if (pop.open) {
            let out = pop.querySelector('.err')
            if (!out) {
              out = document.createElement('p')
              out.className = 'err'
              pop.prepend(out)
            }
            out.textContent = e.message
          }
        }
      }
    const ctrl = (key, value) => call('control', { key, value })
    function desktopMode(on) {
      head.hidden = main.hidden = on
      root.hidden = !on
      if (on) video.pause()
      else requestAnimationFrame(fit)
    }
    byId('file').addEventListener('change', () => {
      studyId = null
    })
    head.insertAdjacentHTML(
      'afterbegin',
      act('return', '‹ Biblioteca') + act('research', 'Estudio avanzado'),
    )
    function theme() {
      document.body.dataset.look = o.theme
      root.style.setProperty('--tile', (o.tile || 208) + 'px')
      $('paper').style.opacity = o.opacity / 100
      $('paper').hidden = !o.wall
    }
    async function wall(next) {
      const w = await call('wall', { name: o.wall, next })
      o.wall = w.name
      $('paper').src = w.url
      theme()
      await save('options', o)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            const img = entry.target
            observer.unobserve(img)
            const id = Number(img.dataset.thumb)
            call('thumb', { id })
              .then((data) => {
                if (!data || !img.isConnected) return
                img.src = data.src
                img.hidden = false
                const r = index.get(id)
                if (r) r.meta = data.meta
                img.nextElementSibling.textContent = clock(
                  data.meta.duration || 0,
                )
              })
              .catch(() => {})
          }
      },
      { rootMargin: '100px' },
    )
    function card(r, i) {
      const pct = r.seen
        ? 100
        : r.meta.duration
          ? Math.min(100, (r.pos / r.meta.duration) * 100)
          : 0
      return `<article draggable="${page === 'Cola'}" data-row="${i}">
 <button class="art" data-do="play" data-id="${r.id}" title="${esc(r.file)}"><img data-thumb="${r.id}" alt=""><small>${r.available ? clock(r.meta.duration || 0) : 'Sin conexión'}</small><i style="width:${pct}%"></i></button>
 <div class="desc"><b title="${esc(r.name)}">${esc(r.name)}</b><small>${r.episode ? 'T' + r.season + ' · E' + r.episode + ' · ' : ''}${r.seen ? 'Visto · ' : r.pos ? 'Desde ' + clock(r.pos) + ' · ' : ''}${units(r.size)}</small></div>
 <div class="flex">${act('star', r.star ? '♥' : '♡', r.id, r.star ? 'lit' : '')}${act('study', 'Analizar', r.id)}${act('detail', '•••', r.id)}${page === 'Cola' ? act('remove', '×', i) : act('add', '＋', r.id)}</div></article>`
    }
    function render(reset = false) {
      observer.disconnect()
      if (reset) limit = 36
      $('heading').textContent = page
      document
        .querySelectorAll('[data-do=tab]')
        .forEach((b) => b.classList.toggle('lit', b.dataset.id === page))
      const sorting = $('sort').value
      filtered = (
        page === 'Cola'
          ? queue.map((id) => index.get(id)).filter(Boolean)
          : rows.slice()
      ).filter((r) => {
        if (
          (page === 'Favoritos' && !r.star) ||
          (page === 'Historial' && !r.played) ||
          (page === 'Series' && !r.episode) ||
          (page === 'Proyectos' && !r.prefs.project)
        )
          return false
        if (
          folder &&
          !r.file.startsWith(folder + (folder.includes('\\') ? '\\' : '/'))
        )
          return false
        if (
          category &&
          !(category === 'seen'
            ? r.seen
            : category === 'new'
              ? !r.seen
              : category === 'ongoing'
                ? r.pos > 0
                : category === 'offline'
                  ? !r.available
                  : r.file.toLowerCase().endsWith(category))
        )
          return false
        return !query || r.search.includes(query)
      })
      if (page !== 'Cola') {
        const key =
          page === 'Historial'
            ? 'played'
            : page === 'Inicio'
              ? 'added'
              : {
                  Recientes: 'added',
                  Modificación: 'mtime',
                  Duración: 'duration',
                  Tamaño: 'size',
                  Resolución: 'height',
                  FPS: 'fps',
                }[sorting]
        if (key)
          filtered.sort(
            (a, b) =>
              (b[key] || b.meta[key] || 0) - (a[key] || a.meta[key] || 0),
          )
        if (
          page === 'Cola' &&
          filtered.length &&
          filtered.every((r) => r.meta.duration)
        )
          $('total').textContent +=
            ' · ' + clock(filtered.reduce((sum, r) => sum + r.meta.duration, 0))
        if (page === 'Series')
          filtered.sort(
            (a, b) =>
              a.series.localeCompare(b.series, 'es', { numeric: true }) ||
              a.season - b.season ||
              a.episode - b.episode,
          )
      }
      $('total').textContent =
        filtered.length === 1 ? '1 archivo' : filtered.length + ' archivos'
      $('grid').className = o.list ? 'lines' : ''
      $('listTools').innerHTML =
        page === 'Cola'
          ? act('mix', 'Mezclar') +
            act('clear', 'Vaciar') +
            act('saveList', 'Guardar lista') +
            act('m3u', 'Exportar M3U8') +
            lists.map((l, i) => act('useList', l.name, i)).join('')
          : filtered.length
            ? act('enqueue', 'Encolar selección (' + filtered.length + ')')
            : ''
      if (page === 'Biblioteca')
        for (const collection of new Set(
          rows.map((r) => r.prefs.collection).filter(Boolean),
        )) {
          const button = document.createElement('button')
          button.textContent = collection
          button.dataset.do = 'collection'
          button.dataset.id = collection
          $('listTools').append(button)
        }
      if (page === 'Cola' || page === 'Proyectos')
        $('listTools').insertAdjacentHTML(
          'beforeend',
          act(
            'batch',
            batch.length
              ? 'Continuar lote (' + batch.length + ')'
              : 'Analizar cola',
          ) + act('endBatch', 'Detener lote'),
        )
      let h = ''
      if (page === 'Inicio') {
        const recent = filtered
          .filter((r) => r.pos > 0 && r.available)
          .sort((a, b) => b.played - a.played)
          .slice(0, 4)
        if (recent.length)
          h =
            '<h2>Continuar viendo</h2>' +
            recent.map(card).join('') +
            '<h2>Añadidos recientemente</h2>'
      }
      let group = ''
      filtered.slice(0, limit).forEach((r, i) => {
        const label = r.series + ' · Temporada ' + r.season
        if (page === 'Series' && label !== group) {
          group = label
          h += '<h2>' + esc(group) + '</h2>'
        }
        h += card(r, i)
      })
      call('retain', { ids: filtered.slice(0, limit).map((r) => r.id) })
      $('grid').innerHTML =
        h ||
        `<div class="welcome"><span>▤</span><h2>${rows.length ? 'Sin resultados' : 'Tu biblioteca de vídeo'}</h2><p>${rows.length ? 'Prueba otra búsqueda o cambia los filtros.' : 'Añade una carpeta para incluir sus subcarpetas o arrastra un vídeo para reproducirlo.'}</p>${act('root', 'Elegir carpeta', '', 'primary')}${act('files', 'Abrir archivo')}</div>`
      $('more').hidden = filtered.length <= limit
      document
        .querySelectorAll('[data-thumb]')
        .forEach((img) => observer.observe(img))
    }
    async function refreshShelf() {
      const data = await call('list')
      rows = data.rows
      roots = data.roots
      index = new Map(
        rows.map((r) => {
          r.search = norm(
            r.name + ' ' + r.file + ' ' + (r.prefs.collection || ''),
          )
          return [r.id, r]
        }),
      )
      $('dirs').innerHTML = opts(
        [
          ['', 'Todas las carpetas'],
          ...new Set(rows.map((r) => r.folder).concat(roots)),
        ],
        folder,
      )
      folder = $('dirs').value
      $('kind').innerHTML = opts(
        [
          ['', 'Todos los formatos'],
          ['ongoing', 'En curso'],
          ['seen', 'Vistos'],
          ['new', 'Pendientes'],
          ['offline', 'No disponibles'],
          ...new Set(
            rows.map((r) => '.' + r.file.split('.').pop().toLowerCase()),
          ),
        ],
        category,
      )
      render()
    }
    function switchTab(t) {
      page = t
      folder = category = query = ''
      $('lookup').value = $('dirs').value = $('kind').value = ''
      render(true)
      scrollTo(0, 0)
    }
    async function setQueue(q) {
      queue = q
      await save('queue', q)
      if (page === 'Cola') render()
    }
    function cancelNext() {
      clearTimeout(countdown)
      countdown = null
    }
    async function play(id, time) {
      cancelNext()
      if (!index.get(id)?.available)
        throw Error('Comprueba el archivo o la unidad de origen.')
      if (pop.open) pop.close()
      if (!queue.includes(id)) {
        const r = index.get(id)
        const group = r.episode
          ? rows.filter(
              (x) =>
                x.series === r.series && x.folder === r.folder && x.available,
            )
          : [r]
        await setQueue(group.map((x) => x.id))
      }
      await call('play', { id, time })
      current = id
      props = {}
      $('playing').textContent = index.get(id).name
      $('dock').hidden = false
    }
    async function advanceQueue(dir, id = current) {
      const n = queue.indexOf(id) + dir
      const target =
        queue[n] ?? (o.repeat ? queue[dir === 1 ? 0 : queue.length - 1] : null)
      if (target) await play(target)
    }
    async function opened(ids) {
      await refreshShelf()
      if (!ids.length) return
      if (ids.length > 1) await setQueue(ids)
      await play(ids[0])
    }
    window.desktop.on(
      safe(async (k, d) => {
        if (k === 'prop') {
          props[d.key] = d.value
          if (d.key === 'pause' && navigator.mediaSession)
            navigator.mediaSession.playbackState = d.value
              ? 'paused'
              : 'playing'
        }
        if (k === 'started' && navigator.mediaSession)
          navigator.mediaSession.metadata = new MediaMetadata({ title: d.name })
        if (k === 'tick') {
          const pref = index.get(current)?.prefs
          if (
            pref?.intro > 0 &&
            d.pos > 0 &&
            d.pos < pref.intro &&
            pref.intro < props.duration &&
            !props.skipped
          ) {
            props.skipped = true
            await ctrl('seek', pref.intro)
          }
          if (
            pref?.credits > 0 &&
            d.pos >= pref.credits &&
            props.duration &&
            !props.ended
          ) {
            props.ended = true
            await ctrl('seek', props.duration + 1)
          }
          props.pos = d.pos
          props.fps = d.fps
          props.drops = d.drops
          $('position').max = props.duration || 1
          if (!$('position').matches(':active')) $('position').value = d.pos
          $('at').textContent =
            clock(d.pos) + ' / ' + clock(props.duration || 0)
          if ($('lineNow')) $('lineNow').textContent = props['sub-text'] || ''
        }
        if (k === 'error') say(d)
        if (k === 'open') await opened(d)
        if (k === 'navigate') await advanceQueue(d === 'next' ? 1 : -1)
        if (k === 'mark') {
          const item = await call('project', { id: d.id })
          ;(item.marks ??= []).push({
            time: d.time,
            text: 'Referencia ' + clock(d.time),
          })
          await persist(d.id, item)
          say('Referencia guardada')
        }
        if (k === 'research') {
          $('scanText').textContent =
            'Análisis ' + clock(d.time) + ' / ' + clock(d.to)
          if ($('researchStatus'))
            $('researchStatus').textContent = $('scanText').textContent
        }
        if (k === 'scan') {
          $('scanText').textContent = d.done
            ? d.offline.length
              ? 'Hay carpetas sin conexión'
              : ''
            : d.n + ' encontrados'
          if (d.done) await refreshShelf()
        }
        if (k === 'closed') {
          if (current === d.id) {
            current = null
            $('dock').hidden = true
          }
          await refreshShelf()
          if (
            d.end &&
            !current &&
            o.next &&
            queue.includes(d.id) &&
            (queue.indexOf(d.id) < queue.length - 1 || o.repeat)
          ) {
            say('Siguiente en ' + o.delay + ' s · Esc para cancelar')
            countdown = setTimeout(
              safe(() => advanceQueue(1, d.id)),
              o.delay * 1000,
            )
          }
        }
      }),
    )
    function trackSelect(k, title, type) {
      const tracks = (props['track-list'] || []).filter((t) => t.type === type)
      return sel(
        title,
        'p-' + k,
        [
          ['no', 'Desactivado'],
          ...tracks.map((t) => [
            t.id,
            [
              t.id,
              t.lang,
              t.title,
              t.codec,
              t['demux-channel-count']
                ? t['demux-channel-count'] + ' canales'
                : '',
              t.forced ? 'Forzado' : '',
            ]
              .filter(Boolean)
              .join(' · '),
          ]),
        ],
        props[k] || 'no',
      )
    }
    function range(k, title, min, max, step = 1, def = 0) {
      const v = props[k] ?? o.play[k] ?? def
      return `<label>${title} <output>${esc(v)}</output><input data-prop="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${esc(v)}"></label>`
    }
    function tracks() {
      modal(
        'Audio y subtítulos',
        `<div class="two">${trackSelect('aid', 'Audio', 'audio')}${sel(
          'Salida',
          'p-audio-device',
          (props['audio-device-list'] || []).map((a) => [
            a.name,
            a.description,
          ]),
          props['audio-device'],
        )}
 ${trackSelect('sid', 'Subtítulos', 'sub')}${trackSelect('secondary-sid', 'Segundo idioma', 'sub')}
 ${range('audio-delay', 'Retardo de audio (s)', -5, 5, 0.05)}${range('sub-delay', 'Retardo de texto (s)', -5, 5, 0.05)}
 ${range('volume', 'Volumen', 0, 200, 1, 100)}${range('sub-scale', 'Escala', 0.4, 3, 0.05, 1)}
 ${range('sub-pos', 'Posición', 0, 150, 1, 100)}${range('sub-border-size', 'Borde', 0, 10, 0.5, 3)}
 ${sel(
   'Fondo de subtítulos',
   'p-sub-back-color',
   [
     ['#00000000', 'Transparente'],
     ['#77000000', 'Semitransparente'],
     ['#ff000000', 'Negro'],
   ],
   o.play['sub-back-color'],
 )}
 ${sel('Canales', 'p-audio-channels', ['auto', 'stereo', '5.1', '7.1'], o.play['audio-channels'])}
 ${range('sub-shadow-offset', 'Sombra', 0, 10)}${range('sub-spacing', 'Espaciado', -5, 10)}
 ${field('Fuente', 'p-sub-font', o.play['sub-font'] || 'sans-serif')}${field('Color', 'p-sub-color', o.play['sub-color'] || '#ffffff', 'color')}
 ${sel('Codificación', 'p-sub-codepage', ['auto', 'UTF-8', 'ISO-8859-1', 'CP1252', 'SHIFT_JIS'], o.play['sub-codepage'])}
 ${sel(
   'Estilo ASS',
   'p-sub-ass-override',
   [
     ['no', 'Original'],
     ['scale', 'Escala'],
     ['force', 'Personalizado'],
   ],
   o.play['sub-ass-override'] || 'scale',
 )}</div>
 <div class="flex">${act('external', '＋ Audio', 'audio')}${act('external', '＋ Subtítulos', 'sub')}${act('dialogues', 'Diálogos')}${act('eq', 'Ecualizador')}</div><p id="lineNow"></p>`,
      )
    }
    function checkBox(key, title) {
      return (
        '<label class="check"><input type="checkbox" data-option="' +
        key +
        '" ' +
        (o[key] ? 'checked' : '') +
        '>' +
        title +
        '</label>'
      )
    }
    function equalizer() {
      modal(
        'Ecualizador',
        `<div class="flex">${['Plano', 'Voz', 'Graves', 'Cine'].map((v, i) => act('preset', v, i)).join('')}</div><div class="two">${o.bands.map((b, i) => '<label>' + [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000][i] + ' Hz <output>' + b + '</output><input type="range" min="-12" max="12" data-band="' + i + '" value="' + b + '"></label>').join('')}</div><div class="flex">${checkBox('dialog', 'Diálogos')}${checkBox('night', 'Nocturno')}${checkBox('normal', 'Normalizar')}${checkBox('limiter', 'Limitador')}</div>${act('tracks', 'Volver')}`,
      )
    }
    function controls() {
      modal(
        'Reproducción',
        `<div class="flex">${[-60, -30, -10, -5, 5, 10, 30, 60].map((v) => act('jump', v + ' s', v)).join('')}</div>
 <div class="flex">${[
   ['Fotograma −', 'frame-back-step'],
   ['Fotograma +', 'frame-step'],
   ['Bucle A/B', 'ab-loop'],
   ['Flotante', 'mini'],
   ['Fijar', 'ontop'],
   ['Silencio', 'mute'],
 ]
   .map(([t, k]) => act('cmd', t, k))
   .join(
     '',
   )}${act('shot', 'PNG')}${act('shot', 'PNG con texto', 1)}${act('flip', 'Espejo', 1)}${act('flip', 'Voltear', 0)}${act('external', 'LUT', 'lut')}</div>
 <div class="two">${sel(
   'Capítulo',
   'p-chapter',
   (props['chapter-list'] || []).map((c, i) => [i, c.title || clock(c.time)]),
   props.chapter,
 )}
 ${sel('Velocidad', 'p-speed', [0.05, 0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8], props.speed)}
 ${sel('Aspecto', 'p-video-aspect-override', [['-1', 'Original'], '16:9', '4:3', '2.35:1', '1:1'], o.play['video-aspect-override'])}
 ${sel('Rotación', 'p-video-rotate', [0, 90, 180, 270], o.play['video-rotate'])}
 ${sel(
   'Repetir archivo',
   'p-loop-file',
   [
     ['no', 'No'],
     ['inf', 'Sí'],
   ],
   o.play['loop-file'],
 )}
 ${sel(
   'Temporizador',
   'sleep',
   [
     [0, 'Apagado'],
     [15, '15 min'],
     [30, '30 min'],
     [60, '1 h'],
     [120, '2 h'],
   ],
   0,
 )}
 ${range('video-zoom', 'Zoom', -1, 3, 0.05)}${range('panscan', 'Relleno', 0, 1, 0.05)}${range('video-pan-x', 'Horizontal', -1, 1, 0.01)}${range('video-pan-y', 'Vertical', -1, 1, 0.01)}</div>
 <p>${esc(props['hwdec-current'] || 'Software')} · ${Number(props.fps || 0).toFixed(2)} FPS · ${props.drops || 0} omitidos</p>
 <div class="flex">${act('mark', '＋ Marcador', current)}${act('study', 'Analizar aquí', current)}${act('reverse', 'Invertir sentido')}</div>`,
      )
    }
    function settings() {
      modal(
        'Ajustes',
        `<div class="two">
 ${sel(
   'Tema',
   'opt-theme',
   [
     ['dark', 'Oscuro'],
     ['light', 'Claro'],
     ['oled', 'AMOLED'],
     ['system', 'Sistema'],
   ],
   o.theme,
 )}
 ${sel(
   'Rendimiento',
   'opt-profile',
   [
     ['auto', 'Automático'],
     ['eco', 'Ahorro'],
     ['play', 'Reproducción'],
     ['balanced', 'Equilibrado'],
     ['max', 'Máximo'],
   ],
   o.profile,
 )}
 ${sel(
   'Decodificación',
   'opt-hw',
   [
     ['auto-safe', 'Automática'],
     ['no', 'CPU'],
     ['vaapi', 'VA-API'],
     ['nvdec', 'NVDEC'],
     ['d3d11va', 'D3D11VA'],
     ['dxva2', 'DXVA2'],
     ['qsv', 'Quick Sync'],
   ],
   o.hw,
 )}
 ${sel('Caché de imágenes (MB)', 'opt-cache', [128, 256, 512, 1024, 2048], o.cache || 512)}
 ${sel(
   'Miniaturas',
   'opt-tile',
   [
     [160, 'Pequeñas'],
     [208, 'Medianas'],
     [300, 'Grandes'],
   ],
   o.tile || 208,
 )}
 ${field('Idiomas de audio por orden', 'opt-alang', o.alang)}${field('Idiomas de subtítulos', 'opt-slang', o.slang)}
 ${sel('Espera entre episodios', 'opt-delay', [0, 3, 5, 10, 15], o.delay)}
 ${field('Excluir carpetas por nombre, separadas por comas', 'opt-exclude', o.exclude || '')}
 ${field('Visibilidad del fondo (%)', 'opt-opacity', o.opacity, 'number')}
 ${field('Atajo siguiente', 'opt-nextKey', o.nextKey || 'Ctrl+RIGHT')}${field('Atajo anterior', 'opt-prevKey', o.prevKey || 'Ctrl+LEFT')}${field('Atajo marcador', 'opt-markKey', o.markKey || 'Ctrl+b')}
 ${checkBox('sync', 'Sincronizar con la pantalla')}${checkBox('resume', 'Reanudar vídeo')}${checkBox('next', 'Reproducción automática')}${checkBox('repeat', 'Repetir cola')}</div>
 <div class="flex">${act('wall', 'Cambiar fondo')}${act('clearWall', 'Quitar fondo')}${act('clean', 'Limpiar miniaturas')}${act('duplicates', 'Posibles duplicados')}${act('backup', 'Copia de seguridad')}${act('updates', 'Ver versiones')}</div>
 <h3>Carpetas de la biblioteca</h3>${roots.map((dir, i) => '<div class="flex"><span class="path">' + esc(dir) + '</span>' + act('forget', 'Desvincular', i) + '</div>').join('')}
 <p>Los cambios de decodificación e idiomas se aplican al abrir otro vídeo. Las pistas guardadas tienen prioridad.</p><p class="path">Capturas del reproductor · ${esc(init.home)}</p>`,
      )
    }
    async function details(id) {
      const r = index.get(id)
      focusId = id
      const info = await call('info', { id }).catch(() => r.meta)
      modal(
        r.name,
        `<p class="path">${esc(r.file)}</p><p>${[info.width ? info.width + ' × ' + info.height : '', info.codec, info.fps ? info.fps.toFixed(2) + ' fps' : '', info.color, clock(info.duration || 0), units(r.size)].filter(Boolean).map(esc).join(' · ')}</p>
 <div class="flex">${act('play', 'Reproducir', id, 'primary')}${act('first', 'Desde el inicio', id)}${act('nextUp', 'A continuación', id)}${act('study', 'Visor', id)}${act('research', 'Estudio avanzado', id)}${act('seen', r.seen ? 'Marcar pendiente' : 'Marcar visto', id)}${act('poster', 'Portada', id)}${act('locate', 'Carpeta', id)}${act('relink', 'Relocalizar', id)}</div>
 <p>${esc(info.title)} ${esc(info.plot)}</p>
 <div class="two">${field('Saltar introducción hasta (s)', 'introEdit', r.prefs.intro || 0, 'number')}${field('Saltar créditos desde (s)', 'creditsEdit', r.prefs.credits || 0, 'number')}</div>
 ${field('Título visible', 'titleEdit', r.name)}${field('Colección', 'collectionEdit', r.prefs.collection || '')}
 ${field('Idioma de audio de la serie', 'seriesAudio', r.prefs.alang || '')}${field('Idioma de subtítulos de la serie', 'seriesSubs', r.prefs.slang || '')}
 <div class="flex">${act('title', 'Guardar título', id)}${act('defaults', 'Olvidar pistas elegidas', id)}</div>
 ${(info.streams || []).map((s) => '<p>' + esc([s.type, s.codec, s.lang, s.title].filter(Boolean).join(' · ')) + '</p>').join('')}`,
      )
    }
    async function study(id) {
      if (!id || busy || running) return
      const file = await call('openAnalysis', { id })
      const at = current === id ? props.pos : 0
      if (current) await ctrl('stop')
      if (pop.open) pop.close()
      desktopMode(false)
      studyId = id
      await load(file)
      if (at && video.duration > at) video.currentTime = at
    }
    const persist = async (id, p) => {
      await call('store', { id, data: p })
      if (index.has(id)) index.get(id).prefs.project = true
    }
    async function research(id) {
      if (!id) return say('Elige un vídeo de la biblioteca.')
      focusId = id
      project = await call('project', { id })
      const r = index.get(id),
        a = project.analysis
      const start =
        studyId === id && !main.hidden
          ? video.currentTime
          : current === id
            ? props.pos
            : 0
      modal(
        r.name,
        `<div class="two">${field('Inicio en segundos', 'from', a?.from || 0, 'number')}${field('Fin en segundos · vacío para todo', 'to', a?.to || '', 'number')}</div>
 <div class="flex">${field('Pista de audio (desde 1)', 'audioIndex', 1, 'number')}${act('run', 'Analizar intervalo', id, 'primary')}${act('pauseScan', 'Pausar')}${act('resumeScan', 'Continuar')}${act('cancelScan', 'Cancelar')}</div><p id="researchStatus"></p>
 <div class="two">${field('Posición en segundos', 'markTime', Number(start || 0).toFixed(3), 'number')}${field('Nota o etiqueta', 'note', '')}</div>
 <div class="flex">${act('addMark', '＋ Marcador', id)}${act('insertCut', '＋ Corte', id)}${act('export', 'JSON', 'json')}${act('export', 'CSV', 'csv')}${act('export', 'HTML', 'html')}${act('export', 'PDF', 'pdf')}</div>
 <div id="results"></div><div class="flex">${field('Duración de exportación (1–60 s)', 'seconds', 5, 'number')}${['png', 'webp', 'gif'].map((ext) => act('sequence', ext.toUpperCase(), ext)).join('')}</div>`,
      )
      drawReport()
    }
    function drawReport() {
      const a = project.analysis,
        marks = project.marks || []
      let html = marks
        .map(
          (m, i) =>
            '<div class="flex">' +
            act('goto', stamp(m.time), m.time) +
            '<span>' +
            esc(m.text) +
            '</span>' +
            act('unmark', '×', i) +
            '</div>',
        )
        .join('')
      if (a) {
        const seconds = a.to - a.from,
          n = a.cuts.length + 1
        const times = [a.from, ...a.cuts.map((c) => c.time), a.to]
        const lengths = times
          .slice(1)
          .map((v, i) => v - times[i])
          .sort((a, b) => a - b)
        html += `<h3>Ritmo estimado</h3><p>${n} ${n === 1 ? 'plano' : 'planos'} · ${((a.cuts.length * 60) / seconds).toFixed(1)} cortes/min · media ${(seconds / n).toFixed(2)} s · mínimo ${lengths[0].toFixed(2)} s · máximo ${lengths.at(-1).toFixed(2)} s</p>
 <p>${a.frames} fotogramas · ${a.repeats} similares · ${((a.frames - a.repeats) / seconds).toFixed(2)} cambios/s</p>
 <canvas id="rhythm" width="900" height="270"></canvas><p id="point">Selecciona un instante en la gráfica de color, cambio visual y audio.</p>`
        const silence = a.sound.filter((s) => s[0] < -55).length / 10
        if (a.scenes)
          html +=
            '<p>' +
            a.scenes.length +
            ' grupos de cortes · ' +
            (a.estimate
              ? 'Pulso aproximado ' +
                a.estimate +
                ' BPM · ' +
                a.coincidences +
                ' coincidencias'
              : 'Sin pulso claro') +
            '</p>'
        if (a.lufs)
          html +=
            '<p>Sonoridad ' +
            a.lufs +
            ' LUFS · Pico ' +
            (a.peakDB || '—') +
            ' dBFS</p>'
        if (a.sound.length)
          html +=
            '<p>Silencio aproximado ' +
            silence.toFixed(1) +
            ' s · ' +
            (a.sound.filter((s) => s[1] >= 99).length / 10).toFixed(1) +
            ' s cerca del máximo</p>'
        html +=
          '<details><summary>Cortes y posibles transiciones</summary>' +
          a.cuts
            .slice(0, 500)
            .map(
              (c, i) =>
                '<div class="flex">' +
                act('goto', stamp(c.time), c.time) +
                '<span>' +
                esc(c.color || 'Manual') +
                '</span>' +
                act('deleteCut', 'Quitar', i) +
                '</div>',
            )
            .join('') +
          a.transitions
            .slice(0, 250)
            .map((c) => act('goto', stamp(c.time) + ' · ' + c.type, c.time))
            .join('') +
          '</details>'
      }
      $('results').innerHTML = html
      if (!a) return
      const canvas = $('rhythm'),
        ctx = canvas.getContext('2d')
      const x = (t) => ((t - a.from) / (a.to - a.from)) * 900
      for (const p of a.points) {
        ctx.fillStyle = p.color
        ctx.fillRect(x(p.time), 0, 900 / a.points.length + 1, 44)
        ctx.fillStyle = '#68d1be'
        ctx.fillRect(
          x(p.time),
          125,
          900 / a.points.length + 1,
          -Math.min(78, p.diff * 2),
        )
      }
      ctx.fillStyle = '#ddab76'
      a.sound.forEach((p, i) =>
        ctx.fillRect(
          (i / a.sound.length) * 900,
          164 - p[1] / 3,
          1 + 900 / a.sound.length,
          p[1] * 0.66,
        ),
      )
      for (let i = 0; i < a.sound.length; i++)
        for (let band = 0; band < 7; band++) {
          const v = a.sound[i][3 + band] || 0
          ctx.fillStyle =
            'hsl(' + (225 - v * 3) + ' 73% ' + Math.min(80, v) + '%)'
          ctx.fillRect(
            (i / a.sound.length) * 900,
            260 - band * 9,
            1 + 900 / a.sound.length,
            9,
          )
        }
      ctx.fillStyle = '#fff'
      for (const c of a.cuts) ctx.fillRect(x(c.time), 0, 1, 125)
      canvas.onclick = (e) => {
        const time = a.from + (e.offsetX / canvas.clientWidth) * (a.to - a.from)
        $('markTime').value = time.toFixed(3)
        const p = a.points.find((p) => p.time >= time) || a.points.at(-1)
        $('point').textContent =
          stamp(time) +
          ' · ' +
          p.motion +
          ' · simetría ' +
          p.sym +
          ' % · luma ' +
          p.light +
          ' · sombras ' +
          p.black +
          ' % · luces ' +
          p.white +
          ' %'
      }
    }
    async function doAction(k, v) {
      const id = Number(v),
        r = index.get(id)
      switch (k) {
        case 'tab':
          return switchTab(v)
        case 'close':
          return pop.close()
        case 'root':
        case 'files':
          return opened(await call(k))
        case 'batch': {
          if (analyzing) throw Error('Ya hay una tarea en curso.')
          if (!batch.length) batch = queue.slice()
          if (!batch.length)
            throw Error('Añade vídeos a la cola para analizarlos.')
          analyzing = true
          stopBatch = false
          try {
            while (batch.length && !stopBatch) {
              await save('batch', batch)
              const i = batch[0]
              const analysis = await call('research', { id: i, sound: true })
              const item = await call('project', { id: i })
              await persist(i, { ...item, analysis })
              batch.shift()
              await save('batch', batch)
            }
          } finally {
            analyzing = false
            $('scanText').textContent = ''
            await refreshShelf()
          }
          return
        }
        case 'endBatch':
          stopBatch = true
          await call('cancel')
          return
        case 'backup':
          if (await call('backup')) {
            pop.close()
            say('Copia de biblioteca guardada')
          }
          return
        case 'relink':
          await call('relink', { id })
          pop.close()
          return refreshShelf()
        case 'settings':
          return settings()
        case 'wall':
          return wall(true)
        case 'clearWall':
          o.wall = null
          theme()
          return save('options', o)
        case 'scan':
          return call('scan')
        case 'updates':
          return call('updates')
        case 'duplicates': {
          const groups = await call('duplicates')
          return modal(
            'Posibles duplicados',
            groups
              .map(
                (ids) =>
                  '<div class="flex">' +
                  ids
                    .map((i) => act('detail', index.get(i)?.file, i))
                    .join('') +
                  '</div>',
              )
              .join('') ||
              '<p>No hay coincidencias parciales por tamaño y contenido.</p>',
          )
        }
        case 'clean':
          await call('purge')
          pop.close()
          return say('Miniaturas eliminadas')
        case 'forget':
          pop.close()
          await call('forget', { root: roots[id] })
          return refreshShelf()
        case 'layout':
          o.list = !o.list
          render()
          return save('options', o)
        case 'star':
        case 'seen':
          r[k] = !r[k]
          await call('flag', { id, key: k, value: r[k] })
          if (pop.open) pop.close()
          return render()
        case 'detail':
          return details(id)
        case 'title':
        case 'defaults':
          if (k === 'title' && r.series)
            for (const target of rows.filter((x) => x.series === r.series))
              await call('prefs', {
                id: target.id,
                values: {
                  alang: $('seriesAudio').value,
                  slang: $('seriesSubs').value,
                },
              })
          await call('prefs', {
            id,
            values:
              k === 'title'
                ? {
                    title: $('titleEdit').value.trim(),
                    collection: $('collectionEdit').value.trim(),
                    intro: +$('introEdit').value,
                    credits: +$('creditsEdit').value,
                    alang: $('seriesAudio').value,
                    slang: $('seriesSubs').value,
                  }
                : { tracks: {} },
          })
          pop.close()
          return refreshShelf()
        case 'poster':
          await call('poster', { id })
          pop.close()
          return refreshShelf()
        case 'locate':
          return call('locate', { id })
        case 'play':
          return play(id)
        case 'first':
          return play(id, 0)
        case 'add':
        case 'nextUp': {
          const q = queue.filter((i) => i !== id)
          q.splice(k === 'add' ? q.length : q.indexOf(current) + 1, 0, id)
          await setQueue(q)
          return say('Añadido a la cola')
        }
        case 'collection':
          query = norm(v)
          $('lookup').value = v
          return render(true)
        case 'enqueue':
          await setQueue([...new Set([...queue, ...filtered.map((r) => r.id)])])
          return say(queue.length + ' archivos en cola')
        case 'remove':
          return setQueue(queue.filter((x) => x !== filtered[id].id))
        case 'clear':
          return setQueue([])
        case 'mix': {
          const q = queue.slice()
          for (let i = q.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            ;[q[i], q[j]] = [q[j], q[i]]
          }
          return setQueue(q)
        }
        case 'm3u':
          return call('exportQueue', { ids: queue })
        case 'saveList':
          return modal(
            'Guardar lista',
            field('Nombre', 'listName', 'Lista ' + (lists.length + 1)) +
              act('commitList', 'Guardar'),
          )
        case 'commitList':
          lists.push({ name: $('listName').value, ids: queue.slice() })
          await save('lists', lists)
          pop.close()
          return render()
        case 'useList':
          return setQueue(lists[id].ids.slice())
        case 'prev':
        case 'next':
          return advanceQueue(k === 'prev' ? -1 : 1)
        case 'cmd':
          return ctrl(v)
        case 'jump':
          return ctrl('jump', id)
        case 'flip':
          return ctrl('flip', !!id)
        case 'shot':
          await ctrl('screenshot', !!id)
          return say('Captura solicitada en ' + init.home)
        case 'reverse':
          props.rev = !props.rev
          return ctrl('reverse', props.rev)
        case 'controls':
          return controls()
        case 'tracks':
          return tracks()
        case 'eq':
          return equalizer()
        case 'preset':
          o.bands = [
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [-5, -3, -2, 0, 1, 3, 5, 3, 0, 0],
            [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
            [3, 3, 1, 0, 0, 1, 2, 1, 2, 2],
          ][id]
          await save('options', o)
          await ctrl('audioFilter', o)
          return equalizer()
        case 'external':
          await call('external', { type: v })
          pop.close()
          return
        case 'dialogues': {
          const tracks = (props['track-list'] || []).filter(
            (t) => t.type === 'sub' && !t.external,
          )
          const text = await call('dialogues', {
            id: current,
            index: Math.max(
              0,
              tracks.findIndex((t) => t.id === props.sid),
            ),
          })
          const lines = Array.from(
            text.matchAll(
              /(\d+):(\d+):(\d+),(\d+) --> [^\n]+\n([\s\S]+?)(?:\r?\n\r?\n|$)/g,
            ),
            (m) => ({
              time: +m[1] * 3600 + m[2] * 60 + Number(m[3]) + m[4] / 1000,
              text: m[5],
            }),
          )
          modal(
            'Diálogos',
            field('Buscar', 'filterText', '') + '<div id="words"></div>',
          )
          $('filterText').oninput = () => {
            $('words').innerHTML = lines
              .filter((l) => norm(l.text).includes(norm($('filterText').value)))
              .slice(0, 500)
              .map(
                (l) =>
                  '<p>' +
                  act('seek', clock(l.time), l.time) +
                  ' ' +
                  esc(l.text) +
                  '</p>',
              )
              .join('')
          }
          return $('filterText').oninput()
        }
        case 'seek':
          return ctrl('seek', id)
        case 'study':
          return study(id)
        case 'return':
          if (busy || running) return say('Cancela la tarea antes de volver.')
          desktopMode(true)
          return refreshShelf()
        case 'research':
          return research(id || studyId)
        case 'run': {
          if (analyzing) return
          analyzing = true
          const p = project
          try {
            $('researchStatus').textContent = 'Preparando…'
            p.analysis = await call('research', {
              id,
              start: +$('from').value,
              end: +$('to').value,
              sound: true,
              audio: Math.max(0, +$('audioIndex').value - 1),
            })
            await persist(id, p)
            if (project === p && $('results')) {
              drawReport()
              $('researchStatus').textContent = 'Análisis guardado'
            }
          } finally {
            analyzing = false
            $('scanText').textContent = ''
          }
          return
        }
        case 'cancelScan':
          return call('cancel')
        case 'pauseScan':
        case 'resumeScan':
          return call('pause', { value: k === 'pauseScan' })
        case 'mark':
          await research(id)
          $('note').focus()
          return
        case 'addMark':
          ;(project.marks ??= []).push({
            time: +$('markTime').value,
            text: $('note').value || 'Referencia',
          })
          $('note').value = ''
          break
        case 'unmark':
          project.marks.splice(id, 1)
          break
        case 'insertCut':
          if (project.analysis) {
            const a = project.analysis,
              time = +$('markTime').value
            if (
              time > a.from &&
              time < a.to &&
              !a.cuts.some((x) => x.time === time)
            ) {
              a.cuts.push({ time })
              a.cuts.sort((x, y) => x.time - y.time)
            }
          }
          break
        case 'deleteCut':
          project.analysis.cuts.splice(id, 1)
          break
        case 'goto':
          if (studyId === focusId && !main.hidden) {
            pop.close()
            video.currentTime = id
            return
          }
          return play(focusId, id)
        case 'export': {
          const data = project.analysis?.points || []
          if (v === 'pdf') return call('pdf')
          const csv = [
            'segundos,color,luma,cambio,movimiento,simetria',
            ...data.map((p) =>
              [p.time, p.color, p.light, p.diff, p.motion, p.sym].join(','),
            ),
          ].join('\n')
          const html =
            '<!doctype html><meta charset="utf-8"><title>Informe</title><h1>' +
            esc(index.get(focusId).name) +
            '</h1><pre>' +
            esc(JSON.stringify(project.marks || [], null, 2)) +
            '</pre><pre>' +
            esc(csv) +
            '</pre>'
          return call('export', {
            name: 'Informe.' + v,
            data:
              v === 'json' ? JSON.stringify(project) : v === 'csv' ? csv : html,
          })
        }
        case 'sequence': {
          const out = await call('frames', {
            id: focusId,
            time: +$('markTime').value,
            duration: +$('seconds').value,
            format: v,
          })
          if (out) {
            pop.close()
            say(out)
          }
          return
        }
        default:
          return
      }
      await persist(focusId, project)
      drawReport()
    }
    document.addEventListener(
      'click',
      safe((e) => {
        const b = e.target.closest('[data-do]')
        if (b) return doAction(b.dataset.do, b.dataset.id)
      }),
    )
    pop.oninput = (e) => {
      if (e.target.type === 'range')
        e.target.previousElementSibling.textContent = e.target.value
    }
    pop.onchange = safe(async (e) => {
      const f = e.target
      if (f.id === 'sleep') return ctrl('sleep', +f.value)
      if (f.dataset.option) o[f.dataset.option] = f.checked
      else if (f.id.startsWith('opt-'))
        o[f.id.slice(4)] = f.type === 'number' ? Number(f.value) : f.value
      else if (f.dataset.band != null) o.bands[+f.dataset.band] = +f.value
      else if (f.id.startsWith('p-') || f.dataset.prop) {
        const key = f.dataset.prop || f.id.slice(2),
          value = f.type === 'range' ? Number(f.value) : f.value
        if (
          ![
            'sid',
            'aid',
            'secondary-sid',
            'chapter',
            'loop-file',
            'speed',
            'sub-delay',
            'audio-delay',
          ].includes(key)
        )
          o.play[key] = value
        await ctrl(key, value)
      } else return
      if (f.id === 'opt-exclude') call('scan')
      if (
        f.dataset.band != null ||
        ['night', 'dialog', 'normal', 'limiter'].includes(f.dataset.option)
      )
        await ctrl('audioFilter', o)
      theme()
      await save('options', o)
    })
    $('lookup').oninput = (e) => {
      query = norm(e.target.value)
      render(true)
    }
    $('dirs').onchange = (e) => {
      folder = e.target.value
      render(true)
    }
    $('kind').onchange = (e) => {
      category = e.target.value
      render(true)
    }
    $('sort').onchange = (e) => {
      o.sort = e.target.value
      render(true)
      save('options', o)
    }
    $('more').onclick = () => {
      limit += 36
      render()
    }
    $('position').onchange = (e) => ctrl('seek', Number(e.target.value))
    $('grid').ondragstart = (e) => {
      if (page === 'Cola' && e.target.closest('article'))
        drag = filtered[e.target.closest('article').dataset.row].id
    }
    $('grid').ondrop = safe((e) => {
      if (!drag) return
      e.preventDefault()
      e.stopPropagation()
      const dest = e.target.closest('article')
      if (!dest) return
      const q = queue.filter((x) => x !== drag)
      q.splice(Math.max(0, q.indexOf(filtered[dest.dataset.row].id)), 0, drag)
      drag = null
      return setQueue(q)
    })
    $('grid').ondragend = () => (drag = null)
    const thumb = document.createElement('img')
    thumb.id = 'hoverImg'
    thumb.hidden = true
    root.append(thumb)
    let serial = 0,
      hoverTimer
    $('position').onpointermove = (e) => {
      clearTimeout(hoverTimer)
      const n = ++serial,
        t = (e.offsetX / e.target.clientWidth) * Number(props.duration)
      if (!current || !Number.isFinite(t)) return
      thumb.style.left =
        Math.max(8, Math.min(innerWidth - 220, e.clientX - 105)) + 'px'
      hoverTimer = setTimeout(async () => {
        const src = await call('preview', { id: current, time: t }).catch(
          () => null,
        )
        if (n === serial && src && current) {
          thumb.src = src
          thumb.hidden = false
        }
      }, 260)
    }
    $('position').onpointerleave = () => {
      clearTimeout(hoverTimer)
      serial++
      thumb.hidden = true
    }
    const oldDrop = window.ondrop
    window.ondrop = safe((e) => {
      e.preventDefault()
      if (!main.hidden) {
        studyId = null
        return oldDrop(e)
      }
      const files = window.desktop.files([...e.dataTransfer.files])
      if (current && /\.(srt|ass|ssa|vtt|sub|idx|sup)$/i.test(files[0]))
        return call('external', { type: 'sub', file: files[0] })
      return call('drop', files).then(opened)
    })
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cancelNext()
      if (!main.hidden || pop.open || e.target.matches('input,select,button'))
        return
      if (e.key === ' ' && current) {
        e.preventDefault()
        ctrl('pause')
      }
    })
    if (navigator.mediaSession) {
      for (const [name, fn] of Object.entries({
        previoustrack: () => advanceQueue(-1),
        nexttrack: () => advanceQueue(1),
        play: () => props.pause && ctrl('pause'),
        pause: () => !props.pause && ctrl('pause'),
        stop: () => ctrl('stop'),
        seekto: (e) => ctrl('seek', e.seekTime),
      })) {
        try {
          navigator.mediaSession.setActionHandler(name, safe(fn))
        } catch {}
      }
    }
    desktopMode(true)
    theme()
    if (o.wall) wall(false).catch(() => {})
    await refreshShelf()
    if (init.initial.length) await opened(init.initial)
  })().catch((e) => {
    console.error(e)
    document.getElementById('status').textContent = e.message
  })
