const {app,BrowserWindow,session} = require('electron')
const path = require('node:path')

app.setName('framea')
app.setDesktopName('framea.desktop')
if (process.platform === 'linux') {
  const fs = require('node:fs')
  const root = process.env.APPIMAGE ? path.dirname(process.env.APPIMAGE) : __dirname
  const profile = app.commandLine.getSwitchValue('user-data-dir') || path.join(root,'.framea-data')
  try {
    fs.mkdirSync(profile,{recursive:true,mode:0o700})
    fs.accessSync(profile,fs.constants.W_OK)
    for (const key of ['userData','sessionData','temp','crashDumps']) app.setPath(key,profile)
  } catch {
    require('electron').dialog.showErrorBox('Carpeta sin escritura','Copia la aplicación a una carpeta donde puedas guardar tus análisis.')
    app.exit(1)
  }
}
if(!app.requestSingleInstanceLock())app.exit(0)
require('./media')
app.commandLine.appendSwitch('class','framea')
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},
    (_details,reply) => reply({cancel:true}))
  const window = new BrowserWindow({
    width:1360, height:900, minWidth:900, minHeight:640,
    backgroundColor:'#0e1014', icon:path.join(__dirname,'icon.png'),
    title:'Estudio de video',
    webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}
  })
  session.defaultSession.setPermissionRequestHandler((contents,permission,reply) => {
    reply(contents === window.webContents && permission === 'fullscreen')
  })
  require('./desktop')(window)
  window.removeMenu()
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  window.webContents.on('will-navigate',event=>event.preventDefault())
  window.loadFile('index.html')
})
app.on('window-all-closed',()=>app.quit())
