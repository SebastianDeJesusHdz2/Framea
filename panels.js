'use strict'
function clock(seconds) {
  const value = Math.floor(seconds)
  const parts = [Math.floor(value / 60), value % 60]
  if (value >= 3600) parts.splice(0, 1, Math.floor(value / 3600), parts[0] % 60)
  return parts.map(n => String(n).padStart(2, '0')).join(':')
}

function measure(data, previous, extended=false) {
  const bins = new Map()
  let change = 0
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i+1], b = data[i+2]
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)
    if (!bins.has(key)) bins.set(key, [0, 0, 0, 0])
    const bin = bins.get(key)
    bin[0] += r
    bin[1] += g
    bin[2] += b
    bin[3]++
    if (previous) {
      for (let j = i; j < i+3; j++) change += Math.abs(data[j] - previous[j])
    }
  }
  const ranked = [...bins.values()].sort((a,b) => b[3]-a[3])
  const palette = ranked.slice(0,extended ? 40 : 5)
    .filter((bin,i) => i<5 || bin[3]>=data.length/400)
    .map(bin => '#' + bin.slice(0,3).map(n => Math.round(n/bin[3]).toString(16).padStart(2,'0')).join(''))
  return {colors:palette.slice(0,5), visible:extended ? palette : undefined, change: change / (data.length / 4 * 3 * 255)}
}

function shots(samples, threshold) {
  const result = []
  for (const sample of samples) {
    if (!result.length || sample.change >= threshold) result.push({...sample, motion:0})
    else result.at(-1).motion = Math.max(result.at(-1).motion, sample.change)
  }
  return result
}

const mint = '#a3f7cd'
function rect(x,y,w,h,color,r=0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`
}
function label(x,y,value,size=17,color='#f1f2f5',weight=500) {
  return `<text x="${x}" y="${y}" font-family="DejaVu Sans, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${value}</text>`
}
function panel(height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1200 ${height}" width="1200" height="${height}">${rect(0,0,1200,height,'#17191f',18)}${body}</svg>`
}
function overview(samples, list, duration) {
  let body = label(32,46,'Evolución del color',26,'white',700)
  body += label(680,44, list.length+' planos   /   '+(duration/list.length).toFixed(1)+' s de media   /   '+clock(duration),19,mint)
  const width = 1136/samples.length
  samples.forEach((sample,i) => {
    const x = 32+i*width
    for (let j=0;j<5;j++) {
      body += rect(x,77+j*23,width+0.3,23,sample.colors[j] || sample.colors[0])
    }
    const h = Math.max(2,Math.min(68,sample.change*220))
    body += rect(x,311-h,width*.9,h,mint)
  })
  body += label(32,228,'Cambio visual entre muestras',16,'#adb3c2')
  for (let j=0;j<=5;j++) body += label(32+j*214,341,clock(duration*j/5),15,'#adb3c2')
  return panel(365,body)
}
function contact(list, start, selected) {
  let body = label(32,45,'Hoja de contactos',26,'white',700)
  body += label(988,44,'Planos '+(start+1)+' – '+(start+list.length),16,mint)
  list.forEach((shot,i) => {
    const x = 32+(i%3)*384, y = 74+Math.floor(i/3)*274
    if (shot === selected) body += rect(x-4,y-4,376,215,mint,5)
    body += `<g role="button" tabindex="0" data-index="${i+start}" aria-label="Plano ${i+start+1}">`
    body += rect(x,y,368,207,'#08090a')
    body += `<image x="${x}" y="${y}" width="368" height="207" xlink:href="${shot.image}"/>`
    body += label(x,y+237,clock(shot.time),18)
    shot.colors.forEach((color,j)=>{body+=rect(x+188+j*37,y+221,32,18,color,3)})
    body += '</g>'
  })
  return panel(78+274*Math.ceil(list.length/3),body)
}
