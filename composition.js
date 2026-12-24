'use strict'

const overlay = byId('overlay')
const guide = byId('guide')
const light = byId('light')
const thirds = byId('thirds')
let rotation = 0
let vanishing = [.5,.5]

function luma(data,i) {
  return .2126*data[i]+.7152*data[i+1]+.0722*data[i+2]
}
function frameBounds(width,height) {
  const ratio = Number(byId('matte').value) || width/height
  const w = Math.min(width,height*ratio)
  const h = Math.min(height,width/ratio)
  return [(width-w)/2,(height-h)/2,w,h]
}
function guides(ctx,width,height) {
  const [x,y,w,h] = frameBounds(width,height)
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,.88)'
  ctx.beginPath()
  ctx.rect(0,0,width,height)
  ctx.rect(x,y,w,h)
  ctx.fill('evenodd')
  ctx.translate(x,y)
  ctx.beginPath()
  ctx.rect(0,0,w,h)
  ctx.clip()
  ctx.strokeStyle = byId('guideColor').value
  ctx.lineWidth = Number(byId('weight').value)*width/Math.max(1,video.clientWidth)
  ctx.globalAlpha = Number(byId('opacity').value)/100
  ctx.beginPath()
  function line(ax,ay,bx,by) {
    ctx.moveTo(ax,ay)
    ctx.lineTo(bx,by)
  }
  const phi = (1+Math.sqrt(5))/2
  switch (guide.value) {
    case 'symmetry':
    case 'thirds':
    case 'golden': {
      const a = guide.value==='golden' ? 1/(phi*phi) : 1/3
      for (const f of guide.value==='symmetry' ? [.5] : [a,1-a]) {
        line(w*f,0,w*f,h)
        line(0,h*f,w,h*f)
      }
      break
    }
    case 'diagonal':
      line(0,0,w,h)
      line(w,0,0,h)
      break
    case 'triangle': {
      if (rotation%2) {
        ctx.translate(w,0)
        ctx.scale(-1,1)
      }
      const t = w*w/(w*w+h*h)
      line(0,0,w,h)
      line(w,0,w*t,h*t)
      line(0,h,w*(1-t),h*(1-t))
      break
    }
    case 'spiral': {
      const landscape = w>=h
      const radius = Math.min(landscape ? w/phi : h/phi,landscape ? h : w)
      ctx.translate(w/2,h/2)
      if (!landscape) ctx.rotate(Math.PI/2)
      ctx.scale(rotation===1 || rotation===2 ? -1:1,rotation>=2 ? -1:1)
      ctx.translate(-radius*phi/2,-radius/2)
      let side = radius
      for (let i=0;i<11;i++) {
        ctx.arc(side,side,side,Math.PI,Math.PI*1.5)
        ctx.translate(side*phi,0)
        ctx.rotate(Math.PI/2)
        side /= phi
      }
      break
    }
    case 'perspective':
      for (let j=0;j<8;j++) {
        const f = j/8
        const [cx,cy] = [vanishing[0]*w,vanishing[1]*h]
        line(cx,cy,w*f,0)
        line(cx,cy,w,h*f)
        line(cx,cy,w*(1-f),h)
        line(cx,cy,0,h*(1-f))
      }
      break
  }
  ctx.stroke()
  ctx.restore()
}

const falseColors = [[42,42,138],[66,157,236],[67,186,133],[163,166,172],[240,191,71],[240,65,72]]
function renderLight(ctx,width,height,mode) {
  const pixels = ctx.getImageData(0,0,width,height)
  const data = pixels.data
  let dark = 0, bright = 0, total = 0
  for (let i=0;i<data.length;i+=4) {
    const y = luma(data,i)/255
    total += y
    if (y<.05) dark++
    if (y>.95) bright++
    if (mode==='mono') {
      data[i] = data[i+1] = data[i+2] = y*255
    } else if (mode==='heat') {
      data[i] = 255*(1.5-Math.abs(4*y-3))
      data[i+1] = 255*(1.5-Math.abs(4*y-2))
      data[i+2] = 255*(1.5-Math.abs(4*y-1))
    } else if (mode==='false') {
      const band = y<.05 ? 0 : y<.25 ? 1 : y<.45 ? 2 : y<.60 ? 3 : y<=.95 ? 4 : 5
      data.set(falseColors[band],i)
    } else if (mode==='clip') {
      if (y<.05) data.set(falseColors[1],i)
      if (y>.95) data.set(falseColors[5],i)
    }
  }
  const percent = n=>(100*n/(width*height)).toFixed(1)+'%'
  byId('lightStats').textContent = 'Luma media '+percent(total)+' · Sombras '+percent(dark)+' · Luces '+percent(bright)
  if (mode!=='normal') ctx.putImageData(pixels,0,0)
}

function refreshOverlay() {
  if (video.readyState<2 || byId('player').hidden) return
  const mode = light.value
  overlay.hidden = guide.value==='none' && mode==='normal' && byId('matte').value==='0'
  const displayWidth = Math.max(1,Math.round(video.clientWidth*devicePixelRatio))
  const maxHeight = mode==='normal' ? 1600:960
  const width = Math.min(video.videoWidth,displayWidth,maxHeight,Math.max(1,Math.round(maxHeight*video.videoWidth/video.videoHeight)))
  const height = Math.max(1,Math.round(width*video.videoHeight/video.videoWidth))
  if (overlay.width!==width || overlay.height!==height) {
    overlay.width = width
    overlay.height = height
  }
  const ctx = overlay.getContext('2d',{willReadFrequently:true})
  ctx.clearRect(0,0,width,height)
  if (mode!=='normal') {
    ctx.drawImage(video,0,0,width,height)
    renderLight(ctx,width,height,mode)
  } else if (!byId('guides').hidden) {
    pixels(video)
    renderLight(probe.getContext('2d'),probe.width,probe.height,mode)
  }
  if (!overlay.hidden) guides(ctx,width,height)
}
const lightKeys = {
  normal:'Sombras por debajo del 5 % y luces por encima del 95 % de luma.',
  mono:'Luma Rec. 709. Sombras < 5 % y luces > 95 %.',
  heat:'De azul a rojo según aumenta la luma.',
  false:'Azul oscuro < 5 %, azul 5–25 %, verde 25–45 %, gris 45–60 %, amarillo 60–95 %, rojo > 95 %.',
  clip:'Azul < 5 % de luma · Rojo > 95 %.'
}
function adjustComposition() {
  thirds.checked = guide.value==='thirds'
  byId('guideSettings').hidden = guide.value==='none'
  byId('flipGuide').hidden = !['triangle','spiral'].includes(guide.value)
  byId('perspectiveHelp').hidden = guide.value!=='perspective'
  byId('lightKey').textContent = lightKeys[light.value]
  refreshOverlay()
}
function resetComposition() {
  guide.value = 'none'
  light.value = 'normal'
  byId('matte').value = '0'
  byId('weight').value = 2
  byId('opacity').value = 80
  byId('guideColor').value = '#ffffff'
  vanishing = [.5,.5]
  rotation = 0
  adjustComposition()
}
byId('composition').onclick = () => {
  view('viewer')
  setDropper(false)
  byId('viewer').classList.remove('active')
  byId('composition').classList.add('active')
  byId('guides').hidden = false
  byId('inspector').hidden = true
  adjustComposition()
}
byId('resetGuide').onclick = resetComposition
byId('flipGuide').onclick = () => {
  rotation = (rotation+1)%4
  refreshOverlay()
}
byId('guides').oninput = adjustComposition
thirds.onchange = () => {
  guide.value = thirds.checked ? 'thirds':'none'
  view('viewer')
  adjustComposition()
}
video.addEventListener('click',event=>{
  if (guide.value!=='perspective' || byId('guides').hidden) return
  event.stopImmediatePropagation()
  const box = video.getBoundingClientRect()
  const [x,y,w,h] = frameBounds(box.width,box.height)
  const clamp = n=>Math.max(0,Math.min(1,n))
  vanishing = [clamp((event.clientX-box.x-x)/w),clamp((event.clientY-box.y-y)/h)]
  refreshOverlay()
},true)
byId('exportGuide').onclick = () => {
  const out = capture(video,video.videoWidth)
  const ctx = out.getContext('2d')
  if (light.value!=='normal') renderLight(ctx,out.width,out.height,light.value)
  guides(ctx,out.width,out.height)
  download(out,'composicion-'+Math.round(video.currentTime*1000))
}
new ResizeObserver(refreshOverlay).observe(video)
if (video.requestVideoFrameCallback) {
  const updateLight = () => {
    if (light.value!=='normal' && !video.paused) refreshOverlay()
    video.requestVideoFrameCallback(updateLight)
  }
  video.requestVideoFrameCallback(updateLight)
}

// Strong diagonal edges vote along their tangent. Require support from
// both slopes so a single straight edge cannot decide the result.
function estimateVanishingPoint(data,width,height) {
  const gray = new Float32Array(width*height)
  for (let i=0;i<gray.length;i++) gray[i] = luma(data,i*4)
  const positive = new Float32Array(gray.length)
  const negative = new Float32Array(gray.length)
  for (let y=1;y<height-1;y++) {
    for (let x=1;x<width-1;x++) {
      const i = y*width+x
      const dx = gray[i+1]-gray[i-1]
      const dy = gray[i+width]-gray[i-width]
      if (Math.abs(dx)+Math.abs(dy)<65 || Math.abs(dy)<8) continue
      const slope = -dx/dy
      if (Math.abs(slope)<.1 || Math.abs(slope)>3) continue
      const votes = slope>0 ? positive:negative
      for (let col=0;col<width;col++) {
        const row = Math.round(y+slope*(col-x))
        if (row>=0 && row<height) votes[row*width+col]++
      }
    }
  }
  let best = 0, point = null
  for (let y=2;y<height-2;y++) {
    for (let x=2;x<width-2;x++) {
      let a = 0, b = 0
      for (let j=y-2;j<=y+2;j++) {
        for (let k=x-2;k<=x+2;k++) {
          a += positive[j*width+k]
          b += negative[j*width+k]
        }
      }
      const score = Math.min(a,b)
      if (score>best && score>=80) {
        best = score
        point = [x/width,y/height]
      }
    }
  }
  return point
}
byId('estimate').onclick = () => {
  video.pause()
  const [x,y,w,h] = frameBounds(video.videoWidth,video.videoHeight)
  const preview = canvas(240,Math.max(1,Math.round(240*h/w)))
  const ctx = preview.getContext('2d')
  ctx.drawImage(video,x,y,w,h,0,0,preview.width,preview.height)
  const data = ctx.getImageData(0,0,preview.width,preview.height).data
  const point = estimateVanishingPoint(data,preview.width,preview.height)
  if (point) vanishing = point
  statusText.textContent = point ? 'Punto de fuga estimado · Pulsa para ajustar' : 'Faltan líneas convergentes · Marca el punto en el video'
  refreshOverlay()
}
