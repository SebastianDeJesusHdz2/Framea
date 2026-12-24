require('./media')
const {app,BrowserWindow,session} = require('electron')
const path = require('node:path')

app.setName('framea')
app.setDesktopName('framea.desktop')
app.commandLine.appendSwitch('class','framea')
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents,_permission,reply) => reply(false))
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},
    (_details,reply) => reply({cancel:true}))
  const window = new BrowserWindow({
    width:1360, height:900, minWidth:900, minHeight:640,
    backgroundColor:'#0e1014', icon:path.join(__dirname,'icon.png'),
    title:'Estudio de video',
    webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}
  })
  window.removeMenu()
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  window.webContents.on('will-navigate',event=>event.preventDefault())
  window.loadFile('index.html')
})
app.on('window-all-closed',()=>app.quit())
