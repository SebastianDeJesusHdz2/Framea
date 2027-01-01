'use strict'
const budget=document.getElementById('budget')
try{budget.value=localStorage.getItem('budget')||'256'}catch{}
budget.onchange=()=>{try{localStorage.setItem('budget',budget.value)}catch{}}
const remember = document.getElementById('remember')
try { remember.checked = localStorage.getItem('remember') !== 'off' } catch {}
remember.onchange = () => {
  try { localStorage.setItem('remember',remember.checked ? 'on':'off') } catch {}
}

async function fingerprint(file) {
  const parts = [file.size,file.lastModified]
  for (const position of [0,.5,1]) {
    const start = Math.max(0,Math.floor(file.size*position)-32768)
    const buffer = await file.slice(start,start+65536).arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256',buffer)
    parts.push(Array.from(new Uint8Array(digest)).join('.'))
  }
  return parts.join(':')
}

function database(action) {
  return new Promise((resolve,reject) => {
    const open = indexedDB.open('analysis-2',1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('records')
      open.result.createObjectStore('sizes')
    }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction(['records','sizes'],'readwrite')
      const records = tx.objectStore('records')
      const sizes = tx.objectStore('sizes')
      let value
      tx.oncomplete = () => resolve(value)
      tx.onabort = () => reject(tx.error)
      const request = sizes.getAll()
      request.onsuccess = () => {
        const entries = request.result.sort((a,b)=>a.created-b.created)
        action(records,sizes,entries,result=>{value=result})
      }
      db.close()
    }
  })
}
function readAnalysis(key) {
  return database((records,sizes,entries,done) => {
    const request = records.get(key)
    request.onsuccess = () => done(request.result)
  })
}
function storeAnalysis(key,batch) {
  const cacheLimit=(+budget.value||256)*1048576
  const bytes=batch.reduce((sum,item)=>sum+(item.image?.size||item.image?.length||0)+640,0)
  if (bytes > cacheLimit) return false
  return database((records,sizes,entries,done) => {
    let total = entries.reduce((sum,item)=>sum+(item.key===key ? 0:item.bytes),bytes)
    for (const item of entries) {
      if (total <= cacheLimit) break
      if (item.key === key) continue
      total -= item.bytes
      sizes.delete(item.key)
      records.delete(item.key)
    }
    sizes.put({key,bytes,created:Date.now()},key)
    records.put(batch,key)
    done(true)
  })
}
const storageDialog = document.getElementById('storage')
async function showUsage(clear) {
  const usage = document.getElementById('usage')
  try {
    const entries = await database((records,sizes,items,done)=>{
      if (clear) {
        records.clear()
        sizes.clear()
      }
      done(clear ? [] : items)
    })
    const mb = entries.reduce((sum,item)=>sum+item.bytes,0)/1048576
    usage.textContent = entries.length+' análisis · '+mb.toFixed(2)+' MB'
  } catch {
    usage.textContent = 'El almacenamiento local no está disponible.'
  }
}
document.getElementById('cache').onclick = () => {
  storageDialog.showModal()
  showUsage(false)
}
document.getElementById('close').onclick = () => storageDialog.close()
document.getElementById('purge').onclick = () => showUsage(true)
