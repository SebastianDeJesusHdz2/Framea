'use strict'
const tools = window.mediaTools
const stage = byId('stage')
let fileKey, busy = false, converted = false, metadata = {}
let timestamps, cuts = [], renderId = 0

function view(id) {
  for (const [button,panel] of [['viewer','player'],['compare','compareView'],['lab','labView'],['findColor','searchView'],['showChart','graphView'],['showSheet','sheetView']]) {
    byId(button).classList.toggle('active',button===id)
    byId(panel).hidden = button!==id
  }
  byId('guides').hidden = true
  byId('inspector').hidden = false
  byId('composition').classList.remove('active')
  if (id === 'compare') refreshComparison()
  if (id !== 'viewer') video.pause()
  else {
    fit()
    refreshOverlay()
  }
  if (id === 'lab') drawScopes()
  if (id === 'findColor') searchColor()
  if (id !== 'viewer') setDropper(false)
  byId('center').scrollTop = 0
}
for (const id of ['viewer','compare','lab','findColor','showChart','showSheet']) byId(id).onclick = () => view(id)
function fit() {
  if (!video.videoHeight) return
  byId('preview').style.width = Math.min(stage.clientWidth,stage.clientHeight*video.videoWidth/video.videoHeight)+'px'
}
new ResizeObserver(fit).observe(stage)
function setBusy(value) {
  busy = value
  for (const id of ['open','convert','step','analyze']) byId(id).disabled = value
}
function resetResults() {
  clearURLs()
  samples = []
  list = []
  cuts = []
  selected = null
  view('viewer')
  byId('showChart').disabled = byId('showSheet').disabled = true
  byId('chart').replaceChildren()
  byId('contact').replaceChildren()
  drawTimeline()
  updateColorAnalysis()
  setDropper(false)
}
function cacheKey() {
  return [fileKey,converted,byId('step').value,video.duration].join('|')
}
async function restore() {
  if (!remember.checked || !fileKey) return false
  const key = cacheKey()
  const batch = await readAnalysis(key).catch(()=>null)
  if (!batch?.length || key !== cacheKey() || cancelled) return false
  useBatch(batch)
  update()
  statusText.textContent = batch.length+' muestras recuperadas de la caché'
  return true
}
byId('step').onchange = async () => {
  resetResults()
  statusText.textContent = ''
  await restore()
}
function loadSource(url) {
  return new Promise((resolve,reject) => {
    video.onloadeddata = () => {
      if (video.videoWidth && Number.isFinite(video.duration) && video.duration>0) resolve()
      else reject(new Error('Video inválido'))
    }
    video.onerror = reject
    video.src = url
  }).finally(()=>{video.onerror = video.onloadeddata = null})
}
async function convert() {
  converted = true
  byId('stop').hidden = false
  statusText.textContent = 'Preparando copia temporal con FFmpeg…'
  const url = await tools.convert()
  if (!cancelled) await loadSource(url)
}
if (tools) {
  byId('formats').textContent = 'MP4 · MKV · AVI · MOV · WebM · FFmpeg local'
  tools.progress(seconds => {
    statusText.textContent = 'FFmpeg · '+clock(seconds)+(metadata.duration ? ' / '+clock(metadata.duration):'')
  })
}
async function load(file,force=false) {
  if (busy || running || (!file && !force)) return
  setBusy(true)
  cancelled = false
  timestamps = null
  video.pause()
  const original = video.src
  try {
    if (!force) {
      byId('studio').hidden = true
      byId('fileName').textContent = file.name
      resetReferences()
      resetComposition()
      statusText.textContent = 'Leyendo video…'
      video.removeAttribute('src')
      video.load()
      if (original.startsWith('blob:')) URL.revokeObjectURL(original)
      converted = false
      fileKey = file.key || await fingerprint(file).catch(()=>null)
      metadata = file.metadata || (tools ? await tools.open(file).catch(()=>({})) : {})
      const url = file.url || URL.createObjectURL(file)
      try { await loadSource(url) }
      catch (error) {
        URL.revokeObjectURL(url)
        if (!tools) throw error
        await convert()
      }
    } else {
      await convert()
      if (!cancelled) URL.revokeObjectURL(original)
    }
    if (cancelled) throw new Error('Cancelado')
    byId('empty').hidden = true
    byId('studio').hidden = false
    byId('convert').hidden = !tools || converted
    const fps = Number.isFinite(metadata.fps) && metadata.fps>0 ? metadata.fps : 0
    byId('manual').hidden = Boolean(fps)
    byId('metadata').textContent = [clock(video.duration),metadata.codec?.toUpperCase(),
      fps ? fps.toFixed(2)+' fps':'',converted ? 'Vista FFmpeg':''].filter(Boolean).join(' · ')
    byId('scrub').max = video.duration
    video.playbackRate = parseFloat(byId('speed').value)
    statusText.textContent = ''
    resetResults()
    refresh()
    await restore()
  } catch {
    if (force) {
      converted = false
      if (video.src !== original) await loadSource(original).catch(()=>{})
    }
    else {
      byId('studio').hidden = true
      byId('empty').hidden = false
    }
    statusText.textContent = cancelled ? 'Preparación cancelada.' : 'No se pudo abrir el video. Comprueba el formato y el espacio disponible.'
  } finally {
    byId('stop').hidden = true
    setBusy(false)
  }
}
byId('convert').onclick = () => load(null,true)
byId('stop').onclick = () => {
  cancelled = true
  if (busy) tools?.cancel()
}

function syncTime() {
  if (!Number.isFinite(video.duration)) return
  const t = video.currentTime
  byId('time').textContent = clock(t)+'.'+String(Math.floor(t*1000)%1000).padStart(3,'0')+' / '+clock(video.duration)
  byId('scrub').value = t
  byId('fullSeek').value = t/video.duration
  byId('cursor').style.left = Math.min(99.85,t/video.duration*100)+'%'
}
video.ontimeupdate = refresh
video.onseeked = refresh
function togglePlay() {
  if (video.paused) video.play().catch(()=>{statusText.textContent='No se pudo reproducir.'})
  else video.pause()
}
byId('play').onclick = togglePlay
video.onplay = () => {byId('play').textContent = 'Ⅱ'}
video.onpause = () => {byId('play').textContent = '▶'}
byId('speed').onchange = event => video.playbackRate = parseFloat(event.target.value)
byId('mute').onclick = () => video.muted = !video.muted
video.onvolumechange = () => byId('mute').textContent = video.muted ? 'Sin audio':'Audio'
byId('volume').oninput = event => {
  video.volume = Number(event.target.value)
  video.muted = video.volume === 0
}
const player = byId('player')
byId('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await player.requestFullscreen()
  } catch {
    statusText.textContent = 'No se pudo cambiar la pantalla completa.'
  }
}
let idleTimer
function revealControls() {
  player.classList.remove('idle')
  clearTimeout(idleTimer)
  if (document.fullscreenElement === player && !video.paused) {
    idleTimer = setTimeout(() => player.classList.add('idle'),2300)
  }
}
player.addEventListener('pointermove',revealControls)
player.addEventListener('keydown',revealControls)
video.addEventListener('play',revealControls)
video.addEventListener('pause',revealControls)
document.addEventListener('fullscreenchange', () => {
  revealControls()
  const full = document.fullscreenElement === player
  byId('full').title = full ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa (F)'
  byId('full').setAttribute('aria-pressed',String(full))
  byId('full').textContent = full ? 'Salir' : '⛶'
  requestAnimationFrame(fit)
})
byId('fullSeek').oninput = event => {
  video.currentTime = Number(event.target.value)*video.duration
  syncTime()
}
byId('scrub').oninput = event => {
  if (byId('player').hidden && byId('labView').hidden && byId('compareView').hidden) view('viewer')
  video.currentTime = Number(event.target.value)
  syncTime()
}
async function advance(direction) {
  if (busy) return
  video.pause()
  if (!timestamps && tools) {
    const key = video.src
    const pending = tools.frames().catch(()=>[])
    timestamps = pending
    statusText.textContent = 'Leyendo tiempos de fotogramas…'
    const times = await pending
    if (video.src!==key) return
    timestamps = times
    statusText.textContent = times.length ? '' : 'Pasos estimados por FPS'
  }
  const pendingFrames = timestamps
  const times = await pendingFrames
  if (pendingFrames !== timestamps && times !== timestamps) return
  if (times?.length) {
    let low = 0, high = times.length
    while (low < high) {
      const mid = (low+high) >> 1
      if (times[mid] <= video.currentTime+.0001) low = mid+1
      else high = mid
    }
    const index = Math.max(0,Math.min(times.length-1,low-1+direction))
    video.currentTime = index === 0 ? 0 : times[index]+Math.min(.001,((times[index+1]||video.duration)-times[index])/2)
  } else {
    const fps = metadata.fps || Number(byId('fps').value) || 24
    video.currentTime = Math.max(0,Math.min(video.duration-.0001,video.currentTime+direction/fps))
  }
}
byId('back').onclick = () => advance(-1)
byId('forward').onclick = () => advance(1)
document.onkeydown = event => {
  if (document.querySelector('main').hidden || document.querySelector('dialog[open]') || byId('studio').hidden || storageDialog.open || event.ctrlKey || event.altKey || event.metaKey) return
  if (event.key==='Escape' && document.fullscreenElement) {
    document.exitFullscreen().catch(()=>{})
    return
  }
  if (event.target.matches('select,input:not(#scrub):not(#fullSeek)') && event.key.toLowerCase()!=='f') return
  if (event.key===' ' && event.target.matches('button:focus-visible') && event.target!==byId('play')) return
  const button = {' ':'play',ArrowLeft:'back',ArrowRight:'forward',f:'full',m:'mute'}[event.key.toLowerCase()]
  if (button) {
    event.preventDefault()
    if (byId('player').hidden && (!['back','forward'].includes(button) || (byId('labView').hidden && byId('compareView').hidden))) view('viewer')
    byId(button).click()
  }
}
function jump(direction) {
  video.pause()
  if (byId('player').hidden && byId('compareView').hidden) view('viewer')
  const t = video.currentTime
  const shot = direction===1 ? cuts.find(s=>s.time>t+.002) : cuts.findLast(s=>s.time<t-.002)
  video.currentTime = shot?.time ?? (direction===1 ? video.duration:0)
}
byId('prevCut').onclick = () => jump(-1)
byId('nextCut').onclick = () => jump(1)

function drawTimeline() {
  const film = byId('film')
  const width = film.clientWidth
  if (!width || !Number.isFinite(video.duration)) return
  const generation = ++renderId
  film.width = width
  film.height = 91
  const brush = film.getContext('2d')
  cuts = [...list].sort((a,b)=>a.time-b.time)
  byId('prevCut').disabled = byId('nextCut').disabled = cuts.length<2
  byId('summary').textContent = cuts.length ? cuts.length+' planos · '+(video.duration/cuts.length).toFixed(2)+' s de media':'Analiza el video para ver los cortes'
  byId('ruler').replaceChildren()
  for(let i=0;i<=8;i++) {
    const tick = document.createElement('span')
    tick.textContent = clock(video.duration*i/8)
    byId('ruler').append(tick)
  }
  if (!samples.length) return
  const count = Math.max(1,Math.round(width/122))
  const size = width/count
  for (let i=0;i<count;i++) {
    const image = new Image()
    image.onload = () => {
      if (generation!==renderId) return
      const scale = Math.max(size/image.width,72/image.height)
      brush.save()
      brush.beginPath()
      brush.rect(i*size,0,size-1,72)
      brush.clip()
      brush.drawImage(image,(i+.5)*size-image.width*scale/2,36-image.height*scale/2,image.width*scale,image.height*scale)
      brush.restore()
      brush.fillStyle = '#ffffff'
      for (const cut of cuts.slice(1)) {
        const x = cut.time/video.duration*width
        if (x>=i*size && x<(i+1)*size) brush.fillRect(x,0,1,72)
      }
    }
    image.src = samples[Math.floor((i+.5)*samples.length/count)].image
  }
  samples.forEach((sample,i)=>{
    brush.fillStyle = sample.colors[0]
    brush.fillRect(i*width/samples.length,74,width/samples.length+1,17)
  })
}
new ResizeObserver(drawTimeline).observe(byId('track'))
