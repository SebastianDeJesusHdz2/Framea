const {app, ipcMain} = require('electron')
const {spawn} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')

let input, proxy, temp
const jobs = new Set()

function execute(tool, args, onProgress) {
  const name = process.platform === 'win32' ? tool+'.exe' : tool
  const bundled = path.join(process.resourcesPath,'tools',name)
  const executable = app.isPackaged || fs.existsSync(bundled) ? bundled : name
  return new Promise((resolve,reject) => {
    const child = spawn(executable, ['-v','error','-protocol_whitelist','file,pipe',...args],
      {windowsHide:true,stdio:['ignore','pipe','ignore']})
    jobs.add(child)
    let output = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      if (onProgress) {
        const match = chunk.match(/out_time_us=(\d+)/)
        if (match) onProgress(Number(match[1])/1e6)
      } else {
        output += chunk
        if (output.length > 64*1024*1024) child.kill()
      }
    })
    child.on('error',() => reject(new Error('Herramienta de video no disponible')))
    child.on('close',code => {
      jobs.delete(child)
      if (code === 0) resolve(output)
      else reject(new Error('Lectura de video interrumpida'))
    })
  })
}
function cancel() {
  for (const job of jobs) job.kill()
}
function cleanup() {
  cancel()
  if (temp) {
    try {
      fs.rmSync(temp,{recursive:true,force:true,maxRetries:5})
    } catch {
      console.warn('No se pudo eliminar la vista temporal.')
    }
  }
  temp = proxy = null
}
app.on('before-quit',cleanup)
ipcMain.on('media:cancel',cancel)
async function open(file) {
  cleanup()
  input = null
  if (!path.isAbsolute(file) || !fs.statSync(file).isFile()) throw new Error('Archivo inválido')
  input = file
  const result = await execute('ffprobe',['-select_streams','v:0','-show_entries',
    'stream=avg_frame_rate,codec_name:format=duration','-of','json',file])
  const info = JSON.parse(result)
  const stream = info.streams?.[0]
  const [num,den] = (stream?.avg_frame_rate || '0/1').split('/')
  return {fps: Number(num)/Number(den), codec:stream?.codec_name, duration:Number(info.format?.duration)}
}
module.exports={open}
ipcMain.handle('media:open',(_,file)=>open(file))
ipcMain.handle('media:frames',async () => {
  const lines = await execute('ffprobe',['-select_streams','v:0','-show_entries',
    'packet=pts_time','-of','csv=p=0',proxy || input])
  const times = lines.trim().split('\n').map(line => parseFloat(line)).filter(Number.isFinite)
  times.sort((a,b)=>a-b)
  return times.map(t => t-times[0])
})
ipcMain.handle('media:convert',async event => {
  if (!input) throw new Error('Falta el video')
  if (proxy) return pathToFileURL(proxy).href
  if (!temp) temp = fs.mkdtempSync(path.join(app.getPath('temp'),'framea-'))
  const output = path.join(temp,'preview.webm')
  try {
    await execute('ffmpeg',['-nostdin','-y','-i',input,'-map','0:v:0','-map','0:a:0?',
      '-map_metadata','-1','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime',
      '-cpu-used','6','-row-mt','1','-threads','4','-b:v','0','-crf','25','-fps_mode','passthrough',
      '-c:a','libopus','-ac','2','-progress','pipe:1',output], seconds => {
      if (!event.sender.isDestroyed()) event.sender.send('media:progress',seconds)
    })
    proxy = output
    return pathToFileURL(output).href
  } catch (error) {
    fs.rm(output,{force:true},()=>{})
    throw error
  }
})
