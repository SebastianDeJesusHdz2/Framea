'use strict'

function hexColor(rgb) {
  return '#' + rgb.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('')
}
function channels(hex) {
  const rgb = parseInt(hex.slice(1),16)
  return [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
}
function averageColor(data) {
  const sums = [0,0,0]
  for (let i=0;i<data.length;i+=4) {
    sums[0] += data[i]
    sums[1] += data[i+1]
    sums[2] += data[i+2]
  }
  return hexColor(sums.map(value=>value*4/data.length))
}
function hslValues(r,g,b) {
  const high = Math.max(r,g,b), low = Math.min(r,g,b)
  const diff = high-low, light = (high+low)/510
  if (!diff) return [0,0,light]
  let hue
  if (high===r) hue = (g-b)/diff
  else if (high===g) hue = 2+(b-r)/diff
  else hue = 4+(r-g)/diff
  return [(hue*60+360)%360,diff/(255-Math.abs(high+low-255)),light]
}
function labCoordinates(rgb){
  const [r,g,b]=rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  const f=v=>v>216/24389?Math.cbrt(v):(24389/27*v+16)/116
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047)
  const y=f(.2126729*r+.7151522*g+.072175*b)
  const z=f((.0193339*r+.119192*g+.9503041*b)/1.08883)
  return [116*y-16,500*(x-y),200*(y-z)]
}
let labAnchor
byId('labValue').onclick=()=>{labAnchor=labCoordinates(channels(byId('picked').value));pick(byId('picked').value)}
function pick(hex) {
  const rgb = channels(hex)
  const [h,s,l] = hslValues(...rgb)
  const lab=labCoordinates(rgb)
  byId('labValue').textContent='Lab '+lab.map(n=>n.toFixed(1)).join(' · ')
  byId('difference').textContent=labAnchor?'ΔE76 '+Math.hypot(...lab.map((v,i)=>v-labAnchor[i])).toFixed(2):'Complementario '+Math.round((h+180)%360)+'°'
  byId('picked').value = byId('targetColor').value = hex
  byId('hex').textContent = hex.toUpperCase()
  byId('rgb').textContent = 'rgb('+rgb.join(', ')+')'
  byId('hsl').textContent = 'hsl('+Math.round(h)%360+', '+Math.round(s*100)+'%, '+Math.round(l*100)+'%)'
  byId('targetHex').textContent = hex.toUpperCase()
}
pick(byId('picked').value)
byId('picked').oninput = event => pick(event.target.value)
for (const id of ['hex','rgb','hsl']) {
  const button = byId(id)
  button.title = 'Copiar '+id.toUpperCase()
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(button.textContent)
      statusText.textContent = id.toUpperCase()+' copiado'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(button)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      statusText.textContent = 'Pulsa Ctrl+C para copiar'
    }
  }
}

let currentPalette = []
function showPalette(colors) {
  if (colors.join()===currentPalette.join()) return
  currentPalette = colors
  byId('colors').replaceChildren(...colors.map(color=>{
    const swatch = document.createElement('button')
    swatch.style.backgroundColor = color
    swatch.title = color.toUpperCase()
    swatch.onclick = () => {
      pick(color)
      if (byId('searchView').hidden) view('lab')
      else searchColor()
    }
    return swatch
  }))
}
function paletteText(format,colors) {
  if (format==='JSON') return JSON.stringify(colors,null,2)
  if (format==='CSS') return ':root {\n'+colors.map((c,i)=>'  --color-'+(i+1)+': '+c+';').join('\n')+'\n}'
  if (format==='GPL') return 'GIMP Palette\nName: Paleta\nColumns: '+colors.length+'\n#\n'+
    colors.map(c=>channels(c).join(' ')+'\t'+c).join('\n')
  const offsets = colors.map((_,i)=>i/Math.max(1,colors.length-1))
  const values = colors.flatMap(c=>[...channels(c).map(n=>(n/255).toFixed(6)),1])
  return '[gd_resource type="Gradient" format=3]\n\n[resource]\noffsets = PackedFloat32Array('+
    offsets.join(', ')+')\ncolors = PackedColorArray('+values.join(', ')+')'
}
byId('paletteSave').onclick = () => {
  if (!currentPalette.length) return
  const format = byId('format').value
  const name = 'paleta-'+Math.round(video.currentTime*1000)
  if (format==='PNG') {
    const out = canvas(currentPalette.length*240,300)
    const brush = out.getContext('2d')
    brush.fillStyle = '#171a21'
    brush.fillRect(0,0,out.width,out.height)
    brush.font = '24px monospace'
    brush.textAlign = 'center'
    currentPalette.forEach((color,i)=>{
      brush.fillStyle = color
      brush.fillRect(i*240,0,240,236)
      brush.fillStyle = '#ffffff'
      brush.fillText(color.toUpperCase(),i*240+120,276)
    })
    download(out,name)
  } else {
    const content = paletteText(format,currentPalette)+'\n'
    saveFile(new Blob([content],{type:'text/plain'}),name+'.'+format.toLowerCase())
  }
}

function setDropper(enabled) {
  if (enabled) video.pause()
  video.classList.toggle('picking',enabled)
  byId('dropper').setAttribute('aria-pressed',String(enabled))
  byId('dropper').textContent = enabled ? 'Cancelar selección':'Cuentagotas'
}
byId('dropper').onclick = () => {
  view('viewer')
  setDropper(!video.classList.contains('picking'))
}
function samplePixel(event) {
  const box = event.currentTarget.getBoundingClientRect()
  const x = Math.min(video.videoWidth-1,Math.max(0,Math.floor((event.clientX-box.left)*video.videoWidth/box.width)))
  const y = Math.min(video.videoHeight-1,Math.max(0,Math.floor((event.clientY-box.top)*video.videoHeight/box.height)))
  const pixel = canvas(1,1).getContext('2d')
  pixel.drawImage(video,x,y,1,1,0,0,1,1)
  pick(hexColor([...pixel.getImageData(0,0,1,1).data.slice(0,3)]))
}
video.onclick = event => {
  if (!video.classList.contains('picking')) return togglePlay()
  samplePixel(event)
  view('lab')
}
byId('detail').onclick = samplePixel
byId('labBack').onclick = () => advance(-1)
byId('labNext').onclick = () => advance(1)
byId('match').onclick = () => view('findColor')

function plotHistogram(brush,bins,colors) {
  let peak = 1
  for (const bin of bins) peak = Math.max(peak,...bin)
  brush.globalCompositeOperation = 'screen'
  bins.forEach((bin,j)=>{
    brush.fillStyle = colors[j]
    bin.forEach((count,i)=>{
      const height = Math.log1p(count)/Math.log1p(peak)*246
      brush.fillRect(i*2,256-height,2,height)
    })
  })
}
function drawScopes() {
  if (video.readyState<2) return
  byId('labTime').textContent = byId('time').textContent
  const detail = byId('detail')
  const ratio = Math.min(1,960/video.videoWidth,720/video.videoHeight)
  detail.width = Math.max(1,Math.round(video.videoWidth*ratio))
  detail.height = Math.max(1,Math.round(video.videoHeight*ratio))
  detail.getContext('2d').drawImage(video,0,0,detail.width,detail.height)
  const mode = byId('scopeMode').value
  const legends = {
    rgb:'0 – 255 · Rojo, verde y azul · escala logarítmica',
    luma:'0 – 255 · Luma Rec. 709 · escala logarítmica',
    wave:'Posición horizontal · luma de 0 a 255',
    vector:'Cb / Cr · los tonos neutros se sitúan en el centro',
    hue:'Tono · distancia al centro según saturación'
  }
  byId('legend').textContent = mode==='parade'?'Rojo · Verde · Azul':legends[mode]
  const plot = byId('scope')
  const brush = plot.getContext('2d')
  brush.globalCompositeOperation = 'source-over'
  brush.clearRect(0,0,512,256)
  brush.fillStyle = '#0b0e15'
  brush.fillRect(0,0,512,256)
  const radial = mode==='vector' || mode==='hue'
  brush.strokeStyle = '#384251'
  for (let i=1;i<=4;i++) {
    brush.beginPath()
    if (radial) brush.arc(256,128,i*30,0,Math.PI*2)
    else {
      brush.moveTo(i*102.4,0)
      brush.lineTo(i*102.4,256)
      brush.moveTo(0,i*51.2)
      brush.lineTo(512,i*51.2)
    }
    brush.stroke()
  }
  if (mode==='vector') {
    brush.beginPath()
    brush.moveTo(136,128)
    brush.lineTo(376,128)
    brush.moveTo(256,8)
    brush.lineTo(256,248)
    brush.stroke()
    brush.font = '18px sans-serif'
    for (const [label,r,g,b] of [['R',255,0,0],['G',0,255,0],['B',0,0,255],['C',0,255,255],['M',255,0,255],['Y',255,255,0]]) {
      const y = .2126*r+.7152*g+.0722*b
      brush.fillStyle = hexColor([r,g,b])
      brush.fillText(label,250+(b-y)/1.8556*.9,134+(y-r)/1.5748*.9)
    }
  }
  if (mode==='hue') {
    for (let i=0;i<360;i++) {
      brush.fillStyle = 'hsl('+i+', 90%, 65%)'
      const angle = i*Math.PI/180
      brush.fillRect(255+123*Math.cos(angle),127+123*Math.sin(angle),4,4)
    }
  }
  const data = pixelsForScopes(detail)
  const [red,,blue] = channels(averageColor(data))
  const tint = Math.abs(red-blue)<10 ? 'neutra' : red>blue ? 'cálida' : 'fría'
  byId('warmth').textContent = 'Tendencia '+tint
  const bins = Array.from({length:3},()=>new Uint32Array(256))
  for (let i=0;i<data.length;i+=4) {
    const r=data[i], g=data[i+1], b=data[i+2]
    const y = .2126*r+.7152*g+.0722*b
    if (mode==='parade'){
      const u=i/4%256*2/3
      brush.fillStyle='#ff485b55';brush.fillRect(u,255-r,1,1)
      brush.fillStyle='#65eb9955';brush.fillRect(171+u,255-g,1,1)
      brush.fillStyle='#488aff55';brush.fillRect(342+u,255-b,1,1)
    }else if (mode==='rgb') {
      bins[0][r]++
      bins[1][g]++
      bins[2][b]++
    } else if (mode==='luma') bins[0][Math.round(y)]++
    else if (mode==='wave') {
      brush.fillStyle = '#97ffcf44'
      brush.fillRect(i/4%256*2,255-y,2,1.5)
    } else {
      let dx,dy
      if (mode==='vector') {
        dx = (b-y)/1.8556*.85
        dy = (y-r)/1.5748*.85
      } else {
        const [h,s] = hslValues(r,g,b)
        dx = Math.cos(h*Math.PI/180)*s*119
        dy = Math.sin(h*Math.PI/180)*s*119
      }
      brush.fillStyle = 'rgba('+r+','+g+','+b+',0.48)'
      brush.fillRect(255+dx,127+dy,2,2)
    }
  }
  if (mode==='rgb') plotHistogram(brush,bins,['#ff485b','#65eb99','#488aff'])
  if (mode==='luma') plotHistogram(brush,[bins[0]],['#b0fada'])
}
function pixelsForScopes(detail) {
  const preview = canvas(256,144).getContext('2d')
  preview.drawImage(detail,0,0,256,144)
  return preview.getImageData(0,0,256,144).data
}
byId('scopeMode').onchange = drawScopes

let barcodeGeneration = 0
async function drawBarcode() {
  const generation = ++barcodeGeneration
  const bar = byId('barcode')
  const hint = byId('barHint')
  const save = byId('exportBar')
  const scale = byId('barScale')
  bar.hidden = true
  hint.hidden = false
  save.disabled = true
  scale.replaceChildren()
  if (!samples.length) {
    hint.textContent = 'Analiza el video para ver su recorrido de color.'
    return
  }
  hint.textContent = 'Preparando franjas…'
  const average = byId('stripeMode').value==='average'
  const batch = samples
  bar.width = Math.max(1920,batch.length)
  bar.height = 480
  const brush = bar.getContext('2d')
  for (let i=0;i<batch.length;i++) {
    const sample = batch[i]
    if (!sample.average || !sample.visible) {
      const image = new Image()
      image.src = sample.image
      try {
        await image.decode()
        if (generation!==barcodeGeneration) return
        const data = pixels(image)
        sample.average = averageColor(data)
        sample.visible = measure(data,null,true).visible
      } catch {
        if (generation!==barcodeGeneration) return
      }
    }
    brush.fillStyle = average && sample.average ? sample.average : sample.colors[0]
    const x = Math.round(sample.time/video.duration*bar.width)
    const end = batch[i+1]?.time ?? video.duration
    brush.fillRect(x,0,Math.round(end/video.duration*bar.width)-x,bar.height)
  }
  for (let i=0;i<=4;i++) {
    const tick = document.createElement('span')
    tick.textContent = clock(video.duration*i/4)
    scale.append(tick)
  }
  if (!byId('searchView').hidden) searchColor()
  bar.hidden = false
  hint.hidden = true
  save.disabled = false
}
byId('stripeMode').onchange = drawBarcode
byId('exportBar').onclick = () => download(byId('barcode'),'film-barcode')
byId('barcode').onclick = event => {
  const rect = event.currentTarget.getBoundingClientRect()
  const time = (event.clientX-rect.left)/rect.width*video.duration
  video.currentTime = samples.findLast(sample=>sample.time<=time)?.time ?? 0
}

let matches = [], hitPage = 0
const perPage = 9
function renderMatches() {
  const start = hitPage*perPage
  byId('less').disabled = !hitPage
  byId('more').disabled = start+perPage>=matches.length
  byId('found').textContent = matches.length ? 'Planos '+(start+1)+' – '+Math.min(start+perPage,matches.length)+' de '+matches.length :
    'Sin coincidencias. Prueba con más tolerancia.'
  const cards = matches.slice(start,start+perPage).map(({sample,color})=>{
    const card = document.createElement('button')
    const image = new Image()
    image.src = sample.image
    image.alt = ''
    const caption = document.createElement('span')
    caption.style.borderLeftColor = color
    caption.textContent = clock(sample.time)+'.'+String(Math.floor(sample.time*10)%10)+' · '+color.toUpperCase()
    card.append(image,caption)
    card.onclick = () => {
      video.currentTime = sample.time
      view('viewer')
    }
    return card
  })
  byId('hits').replaceChildren(...cards)
}
function searchColor() {
  const [r,g,b] = channels(byId('targetColor').value)
  const tolerance = Number(byId('tolerance').value)
  byId('percent').textContent = tolerance+'%'
  const limit = tolerance/100*Math.sqrt(3)*255
  const range = byId('rangeMode').value
  const best = new Map()
  let shot = 0
  for (const sample of samples) {
    if (shot+1<cuts.length && sample.time>=cuts[shot+1].time) shot++
    let candidates = sample.colors
    if (range==='first') candidates = [sample.colors[0]]
    if (range==='visible' && sample.visible) candidates = sample.visible
    for (const color of candidates) {
      const [red,green,blue] = channels(color)
      const distance = Math.hypot(red-r,green-g,blue-b)
      if (distance<=limit && distance<(best.get(shot)?.distance ?? Infinity)) {
        best.set(shot,{sample,color,distance})
      }
    }
  }
  matches = [...best.values()].sort((a,b)=>a.distance-b.distance)
  hitPage = 0
  renderMatches()
}
byId('targetColor').oninput = event => {
  pick(event.target.value)
  searchColor()
}
byId('rangeMode').onchange = byId('tolerance').oninput = searchColor
byId('less').onclick = () => {hitPage--;renderMatches()}
byId('more').onclick = () => {hitPage++;renderMatches()}
function updateColorAnalysis() {
  byId('match').disabled = byId('findColor').disabled = !samples.length
  drawBarcode()
  if (!byId('searchView').hidden) searchColor()
  else {
    matches = []
    byId('hits').replaceChildren()
  }
}
