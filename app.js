'use strict'
const byId = id => document.getElementById(id)
const video = byId('video')
const statusText = byId('status')
const pageSize = 9
let samples = [], list = [], page = 0, selected
let running = false, cancelled = false

function canvas(width,height) {
  const result = document.createElement('canvas')
  result.width = width
  result.height = height
  return result
}
const probe = canvas(64,36)
const ctx = probe.getContext('2d',{willReadFrequently:true})
function pixels(source) {
  ctx.drawImage(source,0,0,64,36)
  return ctx.getImageData(0,0,64,36).data
}
function refresh() {
  if (video.readyState < 2 || running) return
  byId('info').textContent = clock(video.currentTime)+' / '+clock(video.duration)+' · '+video.videoWidth+' × '+video.videoHeight
  const {colors} = measure(pixels(video))
  byId('colors').innerHTML = '<svg viewBox="0 0 '+colors.length+' 1">'+
    colors.map((color,i)=>rect(i,0,1,1,color).replace('/>','><title>'+color+'</title></rect>')).join('')+'</svg>'
}
function fit() {
  if (video.videoHeight) byId('preview').style.maxWidth = (innerHeight*.65*video.videoWidth/video.videoHeight)+'px'
}
window.onresize = fit
video.ontimeupdate = refresh
video.onseeked = refresh
video.onloadeddata = () => {
  if (!Number.isFinite(video.duration) || !video.videoWidth) {
    statusText.textContent = 'Se necesita un video con duración definida.'
    return
  }
  byId('studio').hidden = false
  byId('empty').hidden = true
  statusText.textContent = ''
  fit()
  refresh()
}
video.onerror = () => {
  statusText.textContent = 'No se pudo decodificar este archivo. Prueba un MP4 H.264 o WebM VP9.'
  byId('studio').hidden = true
  byId('empty').hidden = false
}
function load(file) {
  if (!file || running) return
  video.pause()
  if (video.src) URL.revokeObjectURL(video.src)
  byId('fileName').textContent = file.name
  for (const id of ['studio','results','reference']) byId(id).hidden = true
  byId('still').removeAttribute('src')
  byId('contact').replaceChildren()
  byId('chart').replaceChildren()
  samples = []
  list = []
  selected = null
  statusText.textContent = 'Abriendo video…'
  video.src = URL.createObjectURL(file)
}
byId('choose').onclick = byId('open').onclick = () => byId('file').click()
byId('file').onchange = event => {
  load(event.target.files[0])
  event.target.value = ''
}
window.ondragover = event => event.preventDefault()
window.ondrop = event => {
  event.preventDefault()
  load(event.dataTransfer.files[0])
}
byId('thirds').onchange = event => byId('grid').hidden = !event.target.checked
byId('clear').onclick = () => byId('reference').hidden = true
function capture(source,width) {
  const out = canvas(width,Math.max(1,Math.round(width*source.videoHeight/source.videoWidth)))
  out.getContext('2d').drawImage(source,0,0,out.width,out.height)
  return out
}
byId('pin').onclick = () => {
  byId('still').src = capture(video,640).toDataURL()
  byId('reference').hidden = false
}
function download(out,name) {
  out.toBlob(blob => {
    if (!blob) {
      statusText.textContent = 'No se pudo generar el PNG.'
      return
    }
    const link = document.createElement('a')
    link.download = name+'.png'
    link.href = URL.createObjectURL(blob)
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  })
}
byId('save').onclick = () => download(capture(video,video.videoWidth),'fotograma-'+Math.round(video.currentTime*1000))
async function exportPanel(id,name) {
  const svg = byId(id).firstElementChild
  const img = new Image()
  const url = URL.createObjectURL(new Blob([svg.outerHTML],{type:'image/svg+xml'}))
  try {
    img.src = url
    await img.decode()
    const out = canvas(img.width,img.height)
    out.getContext('2d').drawImage(img,0,0)
    download(out,name)
  } catch {
    statusText.textContent = 'No se pudo exportar la imagen.'
  } finally { URL.revokeObjectURL(url) }
}
byId('sheet').onclick = () => exportPanel('contact','planos-'+(page+1))
byId('report').onclick = () => exportPanel('chart','color')

function renderPage() {
  const start = page*pageSize
  byId('contact').innerHTML = contact(list.slice(start,start+pageSize),start,selected)
  byId('page').textContent = (page+1)+' / '+Math.ceil(list.length/pageSize)
  byId('previous').disabled = !page
  byId('next').disabled = start+pageSize >= list.length
}
function update() {
  if (!samples.length) return
  list = shots(samples,Number(byId('threshold').value))
  if (byId('motion').checked) list.sort((a,b)=>b.motion-a.motion)
  page = 0
  byId('results').hidden = false
  byId('chart').innerHTML = overview(samples,list,video.duration)
  renderPage()
}
byId('threshold').onchange = byId('motion').onchange = update
byId('previous').onclick = () => { page--; renderPage() }
byId('next').onclick = () => { page++; renderPage() }
byId('chart').onclick = event => {
  const box = event.currentTarget.getBoundingClientRect()
  video.currentTime = Math.min(1,Math.max(0,((event.clientX-box.left)/box.width*1200-32)/1136))*video.duration
}
function selectShot(event) {
  const target = event.target.closest('[data-index]')
  if (!target) return
  selected = list[Number(target.dataset.index)]
  video.pause()
  video.currentTime = selected.time
  renderPage()
  byId('preview').scrollIntoView({block:'center'})
}
byId('contact').onclick = selectShot
byId('contact').onkeydown = event => {
  if (event.key === 'Enter') selectShot(event)
}
function seek(source,time) {
  return new Promise((resolve,reject) => {
    const timer = setTimeout(fail,15000)
    function finish() {
      clearTimeout(timer)
      source.onseeked = source.onerror = null
    }
    function fail() { finish(); reject(new Error('No se pudo leer la muestra.')) }
    source.onseeked = () => { finish(); resolve() }
    source.onerror = fail
    source.currentTime = time
  })
}
byId('analyze').onclick = async () => {
  if (running) { cancelled = true; return }
  running = true
  cancelled = false
  video.pause()
  const progress = byId('progress')
  progress.hidden = false
  progress.value = 0
  byId('open').disabled = byId('step').disabled = true
  byId('analyze').textContent = 'Cancelar'
  const source = document.createElement('video')
  source.muted = true
  source.preload = 'auto'
  const interval = Number(byId('step').value) || Math.max(.5,video.duration/1800)
  const total = Math.min(7200,Math.ceil(video.duration/interval))
  const step = Math.max(interval,video.duration/total)
  const batch = []
  let previous
  try {
    await new Promise((resolve,reject) => {
      source.onloadeddata = resolve
      source.onerror = reject
      source.src = video.src
    })
    for (let i=0;i<total;i++) {
      const time = i*step
      if (i) await seek(source,time)
      if (cancelled) {
        statusText.textContent = 'Análisis cancelado.'
        return
      }
      const data = pixels(source)
      const image = capture(source,Math.min(368,Math.round(240*source.videoWidth/source.videoHeight)||1))
      batch.push({time,...measure(data,previous),image:image.toDataURL('image/jpeg',.78)})
      previous = data
      progress.value = (i+1)/total
      statusText.textContent = 'Analizando '+(i+1)+' de '+total+' muestras · cada '+step.toFixed(2)+' s'
    }
    samples = batch
    update()
    statusText.textContent = total+' muestras · intervalo de '+step.toFixed(2)+' s · Cortes estimados'
  } catch {
    statusText.textContent = 'No se pudo completar el análisis. Prueba otro formato de video.'
  } finally {
    source.removeAttribute('src')
    source.load()
    running = false
    progress.hidden = true
    byId('open').disabled = byId('step').disabled = false
    byId('analyze').textContent = 'Analizar video'
    refresh()
  }
}
