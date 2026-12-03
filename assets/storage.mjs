const DB='GeoStat-Lab-R-v1',STORE='local';
export const STATE_KEY='lab-r-script',PURGE_KEY='lab-r-purge';
let promise,connection,disabled=false;
function db(){if(disabled)return Promise.reject(new Error('Persistenza disattivata.'));if(!promise)promise=new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>{if(disabled){req.result.close();reject(new Error('Persistenza disattivata.'));return;}connection=req.result;connection.onversionchange=()=>{connection.close();connection=null;promise=null;};resolve(connection);};req.onerror=()=>{promise=null;reject(req.error);};req.onblocked=()=>reject(new Error('Archivio locale bloccato da un’altra scheda.'));});return promise;}
export async function getLocal(key){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction(STORE,'readonly'),r=t.objectStore(STORE).get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function setLocal(key,value){if(disabled)return;const d=await db();if(disabled)return;return new Promise((resolve,reject)=>{const t=d.transaction(STORE,'readwrite');t.objectStore(STORE).put(value,key);t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}
export function stopStorage(){disabled=true;connection?.close();connection=null;promise=null;}
export function purgeStorage(){stopStorage();return new Promise((resolve,reject)=>{const req=indexedDB.deleteDatabase(DB);let timer=setTimeout(()=>reject(new Error('Cancellazione non confermata: chiudi tutte le altre schede del laboratorio e riprova.')),8000);req.onsuccess=()=>{clearTimeout(timer);resolve();};req.onerror=()=>{clearTimeout(timer);reject(req.error);};req.onblocked=()=>{};});}
// Commit project switching and metadata as one IndexedDB transaction.
export async function setBatch(entries,remove=[]){
  if(disabled)throw Error('Persistenza disattivata.');
  const d=await db();
  if(disabled)throw Error('Persistenza disattivata.');
  return new Promise((resolve,reject)=>{
    const transaction=d.transaction(STORE,'readwrite');
    const store=transaction.objectStore(STORE);
    let failure;
    transaction.oncomplete=()=>resolve();
    transaction.onabort=()=>reject(failure??transaction.error??Error('Salvataggio annullato.'));
    try{
      for(const [key,value] of entries)store.put(value,key);
      for(const key of remove)store.delete(key);
    }catch(error){
      failure=error;
      try{transaction.abort();}catch{/* Already aborting. */}
    }
  });
}
