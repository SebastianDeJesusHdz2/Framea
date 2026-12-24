'use strict'

// A is a stored reference. B always follows the playback position.
const references = []
let activeReference = 0
let importGeneration = 0
const comparison = byId('comparison')
const layout = byId('layout')
const mix = byId('mix')

function timestamp() {
  return clock(video.currentTime)+'.'+String(Math.floor(video.currentTime*1000)%1000).padStart(3,'0')
}
function resetReferences() {
  importGeneration++
  references.length = 0
  activeReference = 0
  renderReferences()
}
function renderReferences() {
  const current = references[activeReference]
  byId('reference').hidden = byId('referenceTools').hidden = !current
  if (current) byId('still').src = current.thumb
  else byId('still').removeAttribute('src')
  byId('referenceCount').textContent = 'Referencias · '+references.length+' / 8'
  byId('references').replaceChildren(...references.map((ref,index)=>{
    const button = document.createElement('button')
    button.classList.toggle('chosen',index===activeReference)
    button.title = ref.label
    const img = new Image()
    img.src = ref.thumb
    img.alt = ''
    const name = document.createElement('span')
    name.textContent = ref.label
    button.append(img,name)
    button.onclick = () => {
      activeReference = index
      renderReferences()
    }
    return button
  }))
  refreshComparison()
}
function addReference(source,label) {
  if (references.length>=8) {
    statusText.textContent = 'Ya hay ocho referencias. Quita una para añadir otra.'
    return false
  }
  const width = source.videoWidth || source.width
  const height = source.videoHeight || source.height
  const factor = Math.min(1,1920/Math.max(width,height))
  const image = canvas(Math.max(1,Math.round(width*factor)),Math.max(1,Math.round(height*factor)))
  image.getContext('2d').drawImage(source,0,0,image.width,image.height)
  const thumb = canvas(240,135)
  const brush = thumb.getContext('2d')
  brush.fillStyle = '#080a0e'
  brush.fillRect(0,0,240,135)
  fitImage(brush,image,0,0,240,135)
  references.push({image,label,thumb:thumb.toDataURL('image/jpeg',.82)})
  activeReference = references.length-1
  renderReferences()
  return true
}
function pinFrame() {
  if (video.readyState<2) return
  video.pause()
  if (addReference(video,timestamp())) statusText.textContent = 'Referencia fijada · '+timestamp()
}
byId('pin').onclick = byId('addFrame').onclick = pinFrame
byId('clear').onclick = byId('removeFrame').onclick = () => {
  references.splice(activeReference,1)
  activeReference = Math.max(0,Math.min(activeReference,references.length-1))
  renderReferences()
}
byId('still').onclick = () => view('compare')
byId('importPhoto').onclick = () => byId('importFile').click()
byId('importFile').onchange = async event => {
  const files = Array.from(event.target.files)
  event.target.value = ''
  const generation = importGeneration
  for (const file of files) {
    try {
      const image = await createImageBitmap(file)
      try {
        if (generation!==importGeneration || !addReference(image,file.name)) break
      } finally { image.close() }
    } catch {
      if (generation===importGeneration) statusText.textContent = 'No se pudo abrir una de las fotos.'
    }
  }
}

function fitImage(ctx,image,x,y,width,height) {
  const w = image.videoWidth || image.width
  const h = image.videoHeight || image.height
  const scale = Math.min(width/w,height/h)
  ctx.drawImage(image,x+(width-w*scale)/2,y+(height-h*scale)/2,w*scale,h*scale)
}
function renderTile(ctx,image,label,x,y,w,h) {
  fitImage(ctx,image,x,y,w,h-43)
  ctx.fillStyle = '#191e26'
  ctx.fillRect(x,y+h-43,w,43)
  ctx.fillStyle = '#eaf0fa'
  ctx.font = '20px system-ui'
  ctx.fillText(label,x+14,y+h-14,w-28)
}
function renderStats(ctx,source,x,width) {
  const data = pixels(source)
  const colors = measure(data).colors
  let sum = 0, squares = 0, saturation = 0
  const count = data.length/4
  for (let i=0;i<data.length;i+=4) {
    const value = luma(data,i)
    sum += value
    squares += value*value
    saturation += hslValues(data[i],data[i+1],data[i+2])[1]
  }
  const mean = sum/count
  const contrast = Math.sqrt(Math.max(0,squares/count-mean*mean))
  colors.forEach((c,index)=>{
    ctx.fillStyle = c
    ctx.fillRect(x+index*width/colors.length,500,width/colors.length+1,56)
  })
  const rows = [['Luma media',mean/255],['Contraste RMS',contrast/255],['Saturación HSL',saturation/count]]
  rows.forEach(([label,value],index)=>{
    const y = 574+index*58
    ctx.fillStyle = '#e8ebf2'
    ctx.font = '23px system-ui'
    ctx.fillText(label,x+15,y)
    ctx.fillText((value*100).toFixed(1)+'%',x+width-100,y)
    ctx.fillStyle = '#2d3544'
    ctx.fillRect(x+240,y-14,width-380,9)
    ctx.fillStyle = mint
    ctx.fillRect(x+240,y-14,(width-380)*value,9)
  })
}

function refreshComparison() {
  if (byId('compareView').hidden || video.readyState<2) return
  const ref = references[activeReference]
  const mode = layout.value
  const adjustable = mode==='split' || mode==='blend'
  byId('compareHint').hidden = Boolean(ref)
  comparison.hidden = byId('saveComparison').disabled = !ref
  byId('compareTime').textContent = timestamp()
  byId('mixLabel').hidden = !adjustable
  byId('mixName').textContent = mode==='split' ? 'División':'Opacidad de B'
  byId('mixValue').textContent = mix.value+'%'
  comparison.classList.toggle('split',mode==='split')
  if (!ref) return
  comparison.classList.toggle('compact',mode==='pair' || mode==='metrics')
  const width = comparison.width = 1600
  const height = comparison.height = mode==='pair' ? 504 : mode==='metrics' ? 730 : 900
  const brush = comparison.getContext('2d')
  brush.fillStyle = '#080a0e'
  brush.fillRect(0,0,width,height)
  const label = 'B · '+timestamp()
  if (mode==='pair' || mode==='metrics') {
    renderTile(brush,ref.image,'A · '+ref.label,0,0,794,494)
    renderTile(brush,video,label,806,0,794,494)
    if (mode==='metrics') {
      renderStats(brush,ref.image,0,794)
      renderStats(brush,video,806,794)
    }
    return
  }
  if (mode.startsWith('grid')) {
    const n = mode==='grid4' ? 2 : 3
    const items = [{image:video,label},ref,...references.filter(item=>item!==ref)]
    items.slice(0,n*n).forEach((item,i)=>{
      renderTile(brush,item.image,item.label,i%n*width/n,Math.floor(i/n)*height/n,width/n-5,height/n-5)
    })
    return
  }
  fitImage(brush,ref.image,0,0,width,height)
  const boundary = Number(mix.value)*width/100
  brush.save()
  if (mode==='difference') brush.globalCompositeOperation = 'difference'
  if (mode==='blend') brush.globalAlpha = Number(mix.value)/100
  if (mode==='split') {
    brush.beginPath()
    brush.rect(boundary,0,width-boundary,height)
    brush.clip()
  }
  brush.fillStyle = 'black'
  brush.fillRect(0,0,width,height)
  fitImage(brush,video,0,0,width,height)
  brush.restore()
  if (mode==='split') {
    brush.fillStyle = '#ffffff'
    brush.fillRect(boundary-2,0,4,height)
  }
}
function moveBoundary(event) {
  if (layout.value!=='split') return
  const rect = comparison.getBoundingClientRect()
  mix.value = 100*(event.clientX-rect.left)/rect.width
  refreshComparison()
}
comparison.onpointerdown = event => {
  comparison.setPointerCapture(event.pointerId)
  moveBoundary(event)
}
comparison.onpointermove = event => {
  if (comparison.hasPointerCapture(event.pointerId)) moveBoundary(event)
}
layout.onchange = mix.oninput = refreshComparison
byId('saveComparison').onclick = () => download(comparison,'comparacion-'+layout.value)
byId('compareBack').onclick = () => advance(-1)
byId('compareNext').onclick = () => advance(1)
