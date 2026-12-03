import {completionContext,completionExpression,completionText,searchScripts,dataPageExpression,parseDataPage,dataExportExpression,MAX_NOTEBOOK_IMAGES} from './workspace.mjs';
import {ROOT,BASE,VERSION,MAX_FILE,MAX_PROJECT,EXAMPLES,rQuote,validPath,safeFilename,scriptName,packageNames,selectedCode,tokenize} from './core.mjs';
import {makeZip,readZip} from './zip.mjs';
import {getLocal,setLocal,setBatch,stopStorage,purgeStorage,STATE_KEY,PURGE_KEY} from './storage.mjs';
import {MAX_SCRIPT,MAX_ENTRIES,MAX_PACKAGES,MAX_OUTPUT,MAX_LOG_ROWS,MAX_PLOT_PIXELS,MAX_PLOTS,WARN_MS,MANIFEST,WORKSPACE,checkScript,decodeScript,validPackage,checkedPackages,reservedPath,userPath,checkedSize,checkedTree,checkLocalFiles,checkedState,checkProject,textPreview,boundedText,plotAllowed} from './security.mjs';
import {availableArchiveName,draftArchive,IDE_FILE,PROFILES,PACKAGE_PROFILES,COMPLETIONS,validTitle,cleanIde,cleanRegistry,cleanArchive,catalogRows,csvExport,importExpression,notebookHTML,hashBytes,cleanVersions,markdownMarkup} from "./advanced.mjs";
const $=id=>document.getElementById(id), editor=$('editor'), name=$('script-name'), consoleInput=$('console-input');
const enc=new TextEncoder(),dec=new TextDecoder();
const manifestPath=MANIFEST,workspacePath=WORKSPACE;
let purging=false,initialized=false,sessionOnly=false,watchTimer=null,logChars=0,plotPixels=0;
let notebookRunning=false,pendingSaves=0;
const saveFailures=new Map(),saveAttempts=new Map();
try{sessionOnly=sessionStorage.getItem('lab-r-session-only')==='1';}catch{}
// Do not initialize a framed laboratory; HTTP frame-ancestors is still required for robust protection.
if(window.top!==window.self){document.body.replaceChildren(document.createTextNode('Lab_R: apri il laboratorio direttamente, non dentro un iframe.'));throw new Error('Lab_R non consente l’esecuzione in iframe.');}
let r=null, ready=false,busy=false,starting=false,filesReady=false,previewUrl=null,downloadUrl=null,localFiles=new Map(),restoredPackages=[],installed=[],basePackages=new Set(),plots=[],plotIndex=-1,history=[],historyIndex=0,autosaveTimer,saveQueue=Promise.resolve(),activeTab='console';
const errText=e=>e instanceof Error?e.message:String(e);
function status(s,error=false) {
  if (!error && !purging && saveFailures.size) {
    s = 'Modifiche non salvate nel browser: esporta il progetto. ' + s;
    error = true;
  }
  $('status').textContent=boundedText(s,4000);
  $('status').dataset.error=String(error);
}
function log(text,type='stdout'){if(purging)return;const out=$('console-output'),p=document.createElement('div');const kind=['stdout','stderr','error','warning','message','info','command'].includes(type)?type:'stdout';p.className='log-line log-'+kind;p.textContent=boundedText(text);out.append(p);logChars+=p.textContent.length;while(out.children.length>MAX_LOG_ROWS||logChars>MAX_OUTPUT){logChars-=out.firstChild.textContent.length;out.firstChild.remove();}out.scrollTop=out.scrollHeight;}
function startWatch(label){clearTimeout(watchTimer);$('watchdog').hidden=true;watchTimer=setTimeout(()=>{if(!purging&&(busy||starting)){$('watchdog').textContent=label+' dura da oltre 60 secondi. Attendi oppure usa Reset sessione per terminare il runtime ricaricando la pagina. Gli oggetti non esportati andranno persi.';$('watchdog').hidden=false;}},WARN_MS);}
function stopWatch(){clearTimeout(watchTimer);$('watchdog').hidden=true;}
function notebookStructureLocked() {
  return purging || busy || starting || projectChanging || notebookRunning;
}
function ui() {
  const locked = notebookStructureLocked();
  document.querySelectorAll('[data-ready]').forEach(x=>x.disabled=locked||!ready||x.dataset.unavailable==='true');
  document.querySelectorAll('[data-file]').forEach(x=>x.disabled=locked||!filesReady);
  document.querySelectorAll('[data-notebook-edit]').forEach(x=>x.disabled=locked);
  for (const id of ['add-text-cell','add-r-cell','project-select','project-new','project-duplicate','project-rename','project-delete']) $(id).disabled=locked;
  $('engine').textContent=purging?'SESSIONE CHIUSA':starting?'AVVIO WEBR':busy||notebookRunning?'R / IN ESECUZIONE':ready?'● R / ATTIVO':'R / NON ATTIVO';
  $('retry').hidden=purging||ready||starting;
  $('reinstall-packages').disabled=locked||!ready||!restoredPackages.length;
  $('purge-data').disabled=!initialized||purging;
  $('session-only').disabled=!initialized||purging||projectChanging;
  $('reset').disabled=purging;
}
function showTab(tab){activeTab=tab;for(const t of $('tabs').querySelectorAll('[role=tab]')){const active=t.id==='tab-'+tab;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;const panel=$(t.getAttribute('aria-controls'));panel.hidden=!active&&!panel.classList.contains('desktop-console');}}
$('tabs').addEventListener('click',e=>{const t=e.target.closest('[role=tab]');if(t)showTab(t.id.slice(4));});$('tabs').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const tabs=[...$('tabs').querySelectorAll('[role=tab]')],i=tabs.findIndex(t=>t.id==='tab-'+activeTab),n=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;showTab(tabs[n].id.slice(4));tabs[n].focus();});
function button(label,fn,requiresR=true){const b=document.createElement('button');b.type='button';b.textContent=label;if(requiresR){b.dataset.ready='';b.disabled=!ready||busy;}b.addEventListener('click',fn);return b;}
function empty(parent,message){const p=document.createElement('p');p.className='empty';p.textContent=message;parent.replaceChildren(p);}
function resource(parent,title,detail,actions=[]){if(purging)return;const row=document.createElement('div'),text=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small'),tools=document.createElement('div');row.className='resource-item';text.className='resource-text';tools.className='resource-actions';strong.textContent=boundedText(title,1000);small.textContent=boundedText(detail,2000);text.append(strong,small);tools.append(...actions);row.append(text,tools);parent.append(row);}
function dismissDownload(){if(downloadUrl){URL.revokeObjectURL(downloadUrl);downloadUrl=null;}$('download-tray').hidden=true;$('download-link').removeAttribute('href');}
$('dismiss-download').onclick=dismissDownload;
function download(data,filename,type='application/octet-stream'){if(purging)return;dismissDownload();const blob=data instanceof Blob?data:new Blob([data],{type});downloadUrl=URL.createObjectURL(blob);const a=$('download-link');a.href=downloadUrl;a.download=filename;$('download-name').textContent=filename;$('download-tray').hidden=false;a.click();}
function syncScroll(){$('highlight').scrollTop=editor.scrollTop;$('highlight').scrollLeft=editor.scrollLeft;$('line-numbers').scrollTop=editor.scrollTop;}
function cursor(){const s=editor.value.slice(0,editor.selectionStart),lines=s.split('\n');$('cursor').textContent=`Riga ${lines.length}, colonna ${lines.at(-1).length+1}`;}
function renderEditor(){const pre=$('highlight'),parts=document.createDocumentFragment();const code=editor.value;for(const [cls,t] of (code.length>50000?[['',code]]:tokenize(code))){if(cls){const span=document.createElement('span');span.className='r-'+cls;span.textContent=t;parts.append(span);}else parts.append(document.createTextNode(t));}parts.append(document.createTextNode('\n'));pre.replaceChildren(parts);$('line-numbers').textContent=editor.value.split('\n').map((_,i)=>String(i+1).padStart(2,'0')).join('\n')+'\n';syncScroll();cursor();}
function writeEmergency(snapshot){if(purging||sessionOnly||projectChanging)return;try{localStorage.setItem(STATE_KEY,JSON.stringify({project:activeProject,state:snapshot}));}catch{}}
function snapshotState(){return checkedState({name:scriptName(name.value),code:editor.value,packages:restoredPackages});}
function updateSaveStatus(message='Salvato nel browser') {
  if (purging) return;
  const labels={state:'script',files:'file',ide:'notebook e schede'};
  const failed=[...saveFailures.keys()].map(key=>labels[key]??key).join(', ');
  $('autosave').textContent=failed
    ? 'Modifiche non salvate ('+failed+'): esporta il progetto'
    : sessionOnly ? 'Salvataggio sospeso'
    : pendingSaves ? 'Salvataggio in corso…' : message;
  $('autosave').dataset.error=String(Boolean(failed));
}
function reportSaveFailure(key,error,attempt=(saveAttempts.get(key)??0)+1) {
  if (purging || attempt<(saveAttempts.get(key)??0)) return;
  saveAttempts.set(key,attempt);
  saveFailures.set(key,errText(error));
  updateSaveStatus();
  log('Salvataggio locale non riuscito: '+errText(error)+'. Esporta il progetto.','warning');
  status('Salvataggio locale non riuscito: '+errText(error),true);
}
function queueLocalSave(key,value) {
  const attempt=(saveAttempts.get(key)??0)+1;
  saveAttempts.set(key,attempt);
  pendingSaves++;
  updateSaveStatus();
  const operation=saveQueue.catch(()=>{}).then(async()=>{
    if (purging || sessionOnly) return false;
    await setLocal(key,value);
    if (purging) return false;
    if (saveAttempts.get(key)===attempt) saveFailures.delete(key);
    return true;
  });
  // Autosave callers may intentionally not await; resolve with an explicit result
  // and retain a per-resource failure until that resource is successfully saved.
  saveQueue=operation.catch(error=>{
    reportSaveFailure(key,error,attempt);
    return false;
  }).finally(()=>{pendingSaves--;updateSaveStatus();});
  return saveQueue;
}
function persistState() {
  clearTimeout(autosaveTimer);
  if (purging || sessionOnly) return Promise.resolve(false);
  let snapshot;
  try {snapshot=snapshotState();}
  catch(error) {reportSaveFailure('state',error);return Promise.resolve(false);}
  writeEmergency(snapshot);
  return queueLocalSave('state',snapshot);
}
function scheduleSave() {
  invalidateRepro();
  clearTimeout(autosaveTimer);
  updateSaveStatus('Modifiche locali…');
  if (purging || sessionOnly || projectChanging) return;
  autosaveTimer=setTimeout(()=>{persistState();saveIde();},300);
}
function persistFiles() {
  if (purging || sessionOnly) return Promise.resolve(false);
  return queueLocalSave('files',[...localFiles]);
}
function setEditor(code,filename){if(purging)return;editor.value=checkScript(code);name.value=scriptName(filename);editor.setSelectionRange(0,0);renderEditor();scheduleSave();}
function replaceEditor(code,filename){openTab(code,filename);}
editor.addEventListener('input',()=>{if(editor.value.length>MAX_SCRIPT)editor.value=editor.value.slice(0,MAX_SCRIPT);renderEditor();scheduleSave();try{writeEmergency(snapshotState());}catch{}});editor.addEventListener('scroll',syncScroll);for(const ev of ['click','keyup','select','focus'])editor.addEventListener(ev,cursor);name.addEventListener('input',scheduleSave);window.addEventListener('pagehide',()=>{try{writeEmergency(snapshotState());}catch{}});
function insert(s){if(purging)return;const a=editor.selectionStart,b=editor.selectionEnd;if(editor.value.length-(b-a)+s.length>MAX_SCRIPT){status('Limite dello script: 200.000 caratteri.',true);return;}editor.setRangeText(s,a,b,'end');editor.focus();renderEditor();scheduleSave();}
for(const s of ['<-','|>','%>%','$','~','#','(',')','[',']','{','}','==','!=','&','|','^','_','"','\'','\\',',',';','  ']){const b=button(s==='  '?'Tab':s,()=>insert(s),false);b.setAttribute('aria-label',s==='  '?'Inserisci due spazi':'Inserisci '+s);b.addEventListener('pointerdown',e=>e.preventDefault());$('symbols').append(b);}
for(const [title,code] of Object.entries(EXAMPLES))$('examples').append(button(title,()=>replaceEditor(code,'esempio.R'),false));
editor.addEventListener('keydown',e=>{if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();insert('  ');}if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();runSelected();}});
$('new-script').onclick=()=>replaceEditor('# Nuovo script R\n','analisi.R');$('save-script').onclick=()=>{try{download(editor.value,scriptName(name.value).split('/').at(-1),'text/plain;charset=utf-8');persistState();saveIde();}catch(e){status(errText(e),true);}};$('open-script').onclick=()=>$('script-picker').click();$('script-picker').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>MAX_SCRIPT*4){status('Script troppo grande.',true);return;}try{replaceEditor(decodeScript(new Uint8Array(await f.arrayBuffer())),scriptName(f.name));}catch(e){status(errText(e),true);}};
async function exclusive(label,fn){if(purging||!ready||busy||starting||projectChanging){status(ready?'Attendi la conclusione del calcolo o usa Reset sessione.':'Il motore R non è pronto.',true);return;}busy=true;status(label);ui();startWatch(label);try{const result=await fn();if(!purging&&result!==false)status('Sessione R pronta.');}catch(e){log(errText(e),'error');if(!purging)status(boundedText(errText(e)),true);}finally{stopWatch();busy=false;ui();}}
const raw=(code)=>r.evalRRaw(code,'string[]');
function absPath(path){if(!validPath(path))throw new Error('Percorso di progetto non valido.');return ROOT+'/'+path;}
async function assertNoLinks(path){const absolute=absPath(path),parts=absolute.split('/').filter(Boolean),ancestors=parts.map((_,i)=>'/'+parts.slice(0,i+1).join('/'));const code=`base::local({p<-base::c(${ancestors.map(rQuote).join(',')}); z<-base::Sys.readlink(p); if(base::any(!base::is.na(z)&base::nzchar(z))) base::stop('Collegamenti simbolici non consentiti nei file del progetto')})`;await r.evalRVoid(code);}
async function mkdirParent(path){await assertNoLinks(path);const dir=absPath(path).split('/').slice(0,-1).join('/');await r.evalRVoid(`base::dir.create(${rQuote(dir)}, recursive=TRUE, showWarnings=FALSE)`);await assertNoLinks(path);}
async function writeFile(path,data){checkedSize(data.byteLength);await mkdirParent(path);await r.FS.writeFile(absPath(path),new Uint8Array(data));}
async function readFile(path){await assertNoLinks(path);const size=await r.evalRNumber(`base::as.numeric(base::file.info(${rQuote(absPath(path))})$size)`);checkedSize(size);const data=new Uint8Array(await r.FS.readFile(absPath(path)));checkedSize(data.length);return data;}
async function listFiles(){const list=await raw(`base::local({p<-base::list.files(${rQuote(ROOT)},recursive=TRUE,all.files=TRUE,include.dirs=FALSE,no..=TRUE); if(base::length(p)>${MAX_ENTRIES}) base::stop('Troppi file nella cartella di progetto'); p})`);if(!Array.isArray(list)||list.length>MAX_ENTRIES)throw new Error('Troppi file nella cartella di progetto.');return list.filter(userPath);}
function formatSize(bytes){return bytes<1024?`${bytes} B`:bytes<1048576?`${(bytes/1024).toFixed(1)} KiB`:`${(bytes/1048576).toFixed(1)} MiB`;}
async function fileEntries(){if(!ready)return [...localFiles].map(([f,d])=>[f,d.length]);const names=await listFiles();if(!names.length)return [];const sizes=await raw(`base::local({p<-base::c(${names.map(rQuote).join(',')}); z<-base::file.info(base::file.path(${rQuote(ROOT)},p))$size; base::ifelse(base::is.na(z),'?',base::as.character(z))})`);if(!Array.isArray(sizes)||sizes.length!==names.length)throw new Error('Elenco file incoerente.');return names.map((f,i)=>[f,Number(sizes[i])]);}
async function fileBytes(f){if(!userPath(f))throw new Error('Percorso riservato o non valido.');if(ready)return await readFile(f);const data=localFiles.get(f);if(!data)throw new Error('File non disponibile.');checkedSize(data.length);return new Uint8Array(data);}
async function fileOperation(label,fn){if(purging||!filesReady||busy||starting||projectChanging||notebookRunning)return;busy=true;status(label);ui();startWatch(label);try{await fn();if(!purging)status(ready?'Sessione R pronta.':'File locali disponibili. R non è ancora attivo.');}catch(e){log(errText(e),'error');if(!purging)status(boundedText(errText(e)),true);}finally{stopWatch();busy=false;ui();}}
function fileButton(label,fn){const b=button(label,fn,false);b.dataset.file='';b.disabled=!filesReady||busy||starting;return b;}
function closeFilePreview(){if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}$('file-preview').hidden=true;$('file-preview-body').replaceChildren();}
$('close-file-preview').onclick=closeFilePreview;
async function viewFile(f,size){closeFilePreview();const body=$('file-preview-body');$('file-preview-title').textContent=f;checkedSize(size);const ext=f.split('.').at(-1).toLowerCase();if(['csv','tsv','txt','r','json','md','log','xml','yaml','yml','html','htm','svg','tex','sql','js','css','ini'].includes(ext)){const pre=document.createElement('pre');pre.textContent=textPreview(f,await fileBytes(f));body.append(pre);}else{const p=document.createElement('p');p.textContent='Anteprima binaria disattivata per sicurezza. Scarica il file e aprilo con un’applicazione fidata, oppure leggilo in R.';body.append(p);}$('file-preview').hidden=false;}
async function refreshFiles(){invalidateRepro();const list=$('file-list');const entries=await fileEntries();refreshExplorer(entries);list.replaceChildren();$('file-summary').textContent=`${entries.length} file · ${formatSize(entries.reduce((n,[,size])=>n+(Number.isFinite(size)?size:0),0))} · ${ready?'cartella R /lab-r':'archivio locale in attesa di R'}`;if(!entries.length){empty(list,'Nessun file. Carica un dataset o salva lo script.');return;}for(const [f,size] of entries){const actions=[fileButton('Anteprima',()=>fileOperation('Lettura anteprima…',()=>viewFile(f,size))),fileButton('↓ Scarica',()=>fileOperation('Download file…',async()=>{checkedSize(size);download(await fileBytes(f),f.split('/').at(-1));}))];if(/\.r$/i.test(f))actions.unshift(fileButton('Apri .R',()=>fileOperation('Apertura script…',async()=>{checkedSize(size,MAX_SCRIPT*4);replaceEditor(decodeScript(await fileBytes(f)),f);})));actions.push(fileButton('Percorso R',()=>insert(rQuote(absPath(f)))),fileButton('Elimina',()=>{if(confirm('Eliminare '+f+' dal progetto?'))fileOperation('Eliminazione file…',async()=>{if(ready){await assertNoLinks(f);await r.evalRVoid(`base::unlink(${rQuote(absPath(f))})`);}localFiles.delete(f);closeFilePreview();await persistFiles();await refreshFiles();});}));resource(list,f,Number.isFinite(size)?formatSize(size):'File',actions);}applyFileFilter();}
async function putLocalFile(n,data){if(purging||!userPath(n))throw new Error('Percorso non consentito.');checkedSize(data.byteLength);const existing=await fileEntries();checkedTree([...new Set([...existing.map(([p])=>p),...localFiles.keys(),n])]);const total=[...localFiles].reduce((s,[f,d])=>s+(f===n?0:d.length),data.length);const runtimeTotal=existing.reduce((s,[f,d])=>s+(f===n?0:checkedSize(d,MAX_PROJECT)),data.length);if(total>MAX_PROJECT||runtimeTotal>MAX_PROJECT)throw new Error('Limite archivio locale (96 MiB) raggiunto.');if(ready)await writeFile(n,data);if(purging)throw new Error('Sessione chiusa.');localFiles.set(n,data);}
async function saveActiveToProject(){const n=scriptName(name.value);const data=enc.encode(checkScript(editor.value));if(data.length>MAX_FILE)throw new Error('Script troppo grande.');await putLocalFile(n,data);await persistFiles();return n;}
$('save-to-project').onclick=()=>fileOperation('Salvataggio dello script…',async()=>{const n=scriptName(name.value);if((await fileEntries()).some(([f])=>f===n)&&!confirm('Sovrascrivere '+n+'?'))return;await saveActiveToProject();await refreshFiles();});$('refresh-files').onclick=()=>fileOperation('Aggiornamento file…',refreshFiles);for(const id of ['import-files','import-files-2'])$(id).onclick=()=>$('file-picker').click();
function importFiles(files){if(!files.length)return;if(files.length>MAX_ENTRIES){status('Troppi file selezionati.',true);return;}return fileOperation('Caricamento file sul dispositivo…',async()=>{const existing=new Set((await fileEntries()).map(([f])=>f));for(const f of files){if(!safeFilename(f.name)||f.size>profile().file){log('File saltato (nome non valido o oltre il limite del profilo): '+f.name,'warning');continue;}if(existing.has(f.name)&&!confirm('Sovrascrivere '+f.name+'?'))continue;try{await putLocalFile(f.name,new Uint8Array(await f.arrayBuffer()));existing.add(f.name);log('Caricato: '+absPath(f.name),'info');}catch(e){log(f.name+': '+errText(e),'warning');}}await persistFiles();await refreshFiles();showTab('files');});}
$('file-picker').onchange=e=>{const files=[...e.target.files];e.target.value='';importFiles(files);};const drop=$('file-drop');for(const event of ['dragenter','dragover'])drop.addEventListener(event,e=>{e.preventDefault();drop.dataset.drag='true';});drop.addEventListener('dragleave',e=>{if(!drop.contains(e.relatedTarget))drop.dataset.drag='false';});drop.addEventListener('drop',e=>{e.preventDefault();drop.dataset.drag='false';importFiles([...e.dataTransfer.files]);});
$('download-files').onclick=()=>fileOperation('Preparazione archivio file…',async()=>{let total=0;const items=[];for(const [f,size] of await fileEntries()){checkedSize(size);if(total+size>MAX_PROJECT)throw new Error('Archivio troppo grande: scarica i file singolarmente.');const d=await fileBytes(f);total+=d.length;if(d.length>MAX_FILE||total>MAX_PROJECT)throw new Error('Archivio troppo grande.');items.push([f,d]);}if(!items.length)throw new Error('Nessun file da scaricare.');download(makeZip(items),'Lab_R-file.zip');});
async function refreshEnv(){const el=$('env-list');el.replaceChildren();const rows=await raw(`local({n<-utils::head(base::ls(envir=.GlobalEnv,all.names=FALSE),500L); if(!length(n)) character() else unlist(lapply(n,function(k){x<-get(k,envir=.GlobalEnv); c(k,paste(class(x),collapse='/'),if(is.null(dim(x))) paste0('length = ',length(x)) else paste(dim(x),collapse=' × '), if(is.data.frame(x)||is.matrix(x)||is.atomic(x)) 'TRUE' else 'FALSE')}),use.names=FALSE)})`);if(!Array.isArray(rows)||rows.length>2000||rows.length%4)throw new Error('Elenco oggetti non valido.');if(!rows.length){empty(el,'Nessun oggetto in .GlobalEnv. Esegui uno script.');return;}for(let i=0;i<rows.length;i+=4){const n=rows[i];const actions=rows[i+3]==='TRUE'?[button('Visualizza',()=>exclusive('Anteprima oggetto…',async()=>{await viewObject(n);}))]:[];resource(el,n,rows[i+1]+' · '+rows[i+2],actions);}}

async function viewObject(n){
  const previousName=viewerName,previousOptions=viewerOptions;
  viewerName=n;viewerOptions={page:0,columnPage:0,sort:0,ascending:true,query:''};
  try {await loadDataPage();}catch(e){viewerName=previousName;viewerOptions=previousOptions;throw e;}
  $('viewer-filter').value='';
  $('data-viewer').hidden=false;showTab('env');
}
async function loadDataPage(){
  const page=parseDataPage(await raw(dataPageExpression(viewerName,viewerOptions)));
  viewerData=page;viewerOptions.page=page.page;viewerOptions.columnPage=page.columnPage;
  viewerRows=page.rows;viewerHead=page.head;
  $('viewer-title').textContent=viewerName;
  drawViewer();
}
$('close-viewer').onclick=()=>$('data-viewer').hidden=true;$('refresh-env').onclick=()=>exclusive('Aggiornamento oggetti…',refreshEnv);
async function refreshPackages(force=false){const a=await raw(`local({x<-utils::installed.packages(noCache=${force?'TRUE':'FALSE'}); x<-utils::head(x[!duplicated(x[,'Package']),,drop=FALSE],500L); as.character(t(cbind(x[,'Package'],x[,'Version'],ifelse(x[,'Package'] %in% .packages(),'caricato','installato'))))})`);if(!Array.isArray(a)||a.length>MAX_PACKAGES*3||a.length%3)throw new Error('Elenco pacchetti non valido.');installed=[];for(let i=0;i<a.length;i+=3){if(validPackage(a[i]))installed.push({name:a[i],version:boundedText(a[i+1],100),state:a[i+2]==='caricato'?'caricato':'installato'});}restoredPackages=[...new Set([...restoredPackages,...installed.map(p=>p.name).filter(n=>!basePackages.has(n))])].slice(0,MAX_PACKAGES);renderPackages();renderCatalog();}
function renderPackages(){const list=$('package-list'),q=$('package-filter').value.trim().toLowerCase();list.replaceChildren();const found=installed.filter(p=>p.name.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));if(!found.length){empty(list,'Nessun pacchetto corrispondente.');return;}for(const p of found)resource(list,p.name,`${p.version} · ${p.state}`,p.state==='caricato'?[]:[button('Carica',()=>execute(`library(${rQuote(p.name)})`))]);}
$('package-filter').oninput=renderPackages;$('refresh-packages').onclick=()=>exclusive('Aggiornamento pacchetti…',()=>refreshPackages(true));async function install(names){names=checkedPackages(names);const missing=names.filter(n=>!installed.some(p=>p.name===n));if(missing.length){log('Installazione: '+missing.join(', '),'info');if(libraryCacheActive&&!sessionOnly)await r.evalRVoid(`webr::install(c(${missing.map(rQuote).join(',')}),lib=${rQuote(LIBRARY_CACHE)},mount=FALSE)`);else await r.installPackages(missing);await refreshPackages();const absent=missing.filter(n=>!installed.some(p=>p.name===n));if(absent.length)throw new Error('Non installati o non disponibili per WebR: '+absent.join(', '));}else log('Pacchetti già installati.','info');await persistState();}
$('package-form').onsubmit=e=>{e.preventDefault();try{const names=packageNames($('package-name').value);exclusive('Download e installazione dei pacchetti…',()=>install(names));}catch(e){status(errText(e),true);}};$('reinstall-packages').onclick=()=>exclusive('Ripristino pacchetti compatibili…',()=>install(restoredPackages));
$('help-form').onsubmit=e=>{e.preventDefault();const topic=$('help-topic').value.trim().slice(0,200);exclusive('Ricerca documentazione R…',async()=>{$('help-output').textContent=boundedText(await r.evalRString(`local({h<-utils::help(${rQuote(topic)},try.all.packages=TRUE); if(!length(h)) 'Argomento non trovato nei pacchetti installati.' else paste(capture.output(tools::Rd2txt(utils:::.getHelpFile(h[1]))),collapse='\\n')})`),100000);});};
function renderPlot(){const el=$('plot-container');if(plotIndex<0||!plots.length){empty(el,'Nessun grafico. Prova hist(rnorm(100)).');}else el.replaceChildren(plots[plotIndex]);$('plot-count').textContent=`${plotIndex+1} / ${plots.length}`;$('prev-plot').disabled=plotIndex<=0;$('next-plot').disabled=plotIndex>=plots.length-1;$('save-plot').disabled=plotIndex<0;$('expand-plot').disabled=plotIndex<0;}
function addPlots(images,keepFigures=false){const figures=[];if(purging){for(const img of images??[])img.close?.();return;}let count=0;for(const img of images??[]){try{if(count>=MAX_PLOTS||!plotAllowed(img.width,img.height))continue;const c=document.createElement('canvas');const scale=Math.min(1,profile().width/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.setAttribute('aria-label','Grafico prodotto da R');c.getContext('2d').drawImage(img,0,0,c.width,c.height);if(keepFigures&&figures.length<4){const png=c.toDataURL('image/png');if(png.length<=512*1024)figures.push(png);else log('Figura oltre 512 KiB: disponibile nei Grafici, omessa dal notebook.','warning');}plots.push(c);plotPixels+=c.width*c.height;count++;while(plots.length>profile().plots||plotPixels>profile().pixels){const old=plots.shift();plotPixels-=old.width*old.height;old.width=old.height=0;}}finally{img.close?.();}}if(count){plotIndex=plots.length-1;renderPlot();log(`${count} grafico/i conservato/i — scheda Grafici.`,'info');}if((images?.length??0)>count)log('Alcuni grafici superano i limiti di visualizzazione.','warning');return figures;}
$('prev-plot').onclick=()=>{plotIndex=Math.max(0,plotIndex-1);renderPlot();};$('next-plot').onclick=()=>{plotIndex=Math.min(plots.length-1,plotIndex+1);renderPlot();};$('clear-plots').onclick=()=>{for(const c of plots)c.width=c.height=0;plots=[];plotPixels=0;plotIndex=-1;renderPlot();};$('save-plot').onclick=()=>plots[plotIndex]?.toBlob(blob=>{if(blob)download(blob,`grafico-${plotIndex+1}.png`);},'image/png');$('clear-console').onclick=()=>{$('console-output').replaceChildren();logChars=0;};
async function conditionMessage(data){if(typeof data==='string')return data;try{const m=await data.get('message');const js=await m.toJs();return (js.values??[]).join(' ');}catch{return String(data);}}
async function execute(code,opts={}){if(purging||projectChanging||(notebookRunning&&!opts.notebook)||!code.trim())return;try{checkScript(code);}catch(e){status(errText(e),true);return;}if(!opts.stay)showTab('console');if(!opts.onResult){for(const cell of ide.cells)if(cell.type==='r')cell.stale=true;renderNotebook();}await exclusive('R / esecuzione in corso…',async()=>{log('> '+code,'command');let shelter;let error=null, captured=[],figures=[];try{shelter=await new r.Shelter();const cap=await shelter.captureR(code,{withAutoprint:true,captureConditions:true,captureStreams:true,captureGraphics:true,throwJsException:false});
      const output = cap.output ?? [];
      const failure = output.find(item => item.type === 'error');
      if (failure) error = boundedText(await conditionMessage(failure.data)) || 'Errore R';
      let emitted = 0, capturedLength = 0;
      for (const [i,item] of output.entries()) {
        if (i >= MAX_LOG_ROWS || emitted >= MAX_OUTPUT) {
          log('Output aggiuntivo omesso dal visualizzatore.','warning');
          break;
        }
        if (item === failure) continue; // The error is always reported, even beyond the display limit.
        const message = boundedText(await conditionMessage(item.data));
        log(message,item.type);
        emitted += message.length;
        if (capturedLength < 12000) {
          const part = message.slice(0,12000 - capturedLength);
          captured.push(part);
          capturedLength += part.length + 1;
        }
      }
      if (failure) log(error,'error');
      figures=addPlots(cap.images,Boolean(opts.onResult))??[];}catch(e){error=errText(e);log(error,'error');}finally{if(shelter)try{await shelter.purge();}catch{}}try{if(ide.profile!=='lite')await refreshEnv();if(viewerName&&!$('data-viewer').hidden){try{await loadDataPage();}catch{$('data-viewer').hidden=true;viewerName='';viewerData=null;}}await refreshFiles();await refreshPackages();if(!sessionOnly&&ide.profile!=='lite'){try{localFiles=await snapshotFiles();await persistFiles();}catch(e){log('Checkpoint file non riuscito: '+errText(e),'warning');}}await persistState();await saveIde();}catch(e){log('Aggiornamento pannelli: '+errText(e),'warning');}opts.onResult?.(error!==null?[error,...captured].join('\n'):captured.join('\n'),error===null,figures);if(error){status(error,true);return false;}});}
function runSelected(){execute(selectedCode(editor.value,editor.selectionStart,editor.selectionEnd));}$('run-all').onclick=()=>execute(editor.value);$('run-selection').onclick=runSelected;$('console-form').onsubmit=e=>{e.preventDefault();if(!ready||busy)return;const code=consoleInput.value;if(!code.trim())return;if(code.length<=MAX_SCRIPT){history.push(code);while(history.length>100||history.reduce((s,x)=>s+x.length,0)>500000)history.shift();}historyIndex=history.length;consoleInput.value='';execute(code);};consoleInput.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('console-form').requestSubmit();}else if(e.key==='ArrowUp'&&!consoleInput.value.includes('\n')){e.preventDefault();historyIndex=Math.max(0,historyIndex-1);consoleInput.value=history[historyIndex]??'';}else if(e.key==='ArrowDown'&&!consoleInput.value.includes('\n')){e.preventDefault();historyIndex=Math.min(history.length,historyIndex+1);consoleInput.value=history[historyIndex]??'';}});
async function exportProject(){
  const snapshot=await projectSnapshot();
  const file=await r.evalRString("base::tempfile(pattern='lab-r-export-',fileext='.RData')");
  try {
    await r.evalRVoid('base::save.image(file='+rQuote(file)+',safe=FALSE)');
    checkedSize(await r.evalRNumber('base::as.numeric(base::file.info('+rQuote(file)+')$size)'));
    snapshot.files.set(WORKSPACE,new Uint8Array(await r.FS.readFile(file)));
    downloadProject(snapshot);
    log('Progetto esportato.','info');
  } finally {await r.evalRVoid('base::unlink('+rQuote(file)+')');}
}
function importedIde(project) {
  let imported={tabs:[],cells:[],history:[]};
  const legacy=project.files.get(IDE_FILE);
  const bytes=project.metadata??legacy;
  if(bytes){
    try{
      if(bytes.length>9*1048576)throw Error('Notebook troppo grande.');
      const parsed=JSON.parse(dec.decode(bytes));
      if(!Array.isArray(parsed.tabs)||!Array.isArray(parsed.cells))throw Error('Struttura notebook non valida.');
      imported=cleanIde(parsed);
    }catch(error){
      if(project.metadata)throw error;
      // Unmarked old archives may contain an ordinary user JSON under this name.
    }
  }
  const active={name:project.activeScript,code:project.code};
  const tabs=imported.tabs.slice();
  const index=tabs.findIndex(t=>t.name.toLowerCase()===active.name.toLowerCase());
  if(index<0)tabs.push(active);else tabs[index]=active;
  return cleanIde({...imported,tabs,title:ide.title,layout:ide.layout,profile:ide.profile,font:ide.font,width:ide.width,split:ide.split});
}
// Stage both generations in the same R session: packages and mounted libraries stay available.
async function stageProject(project,restoreObjects){
  const engine=r;
  const tmp=await engine.evalRString("base::local({p<-base::tempfile(pattern='lab-r-restore-',tmpdir='/');base::stopifnot(base::dir.create(p));p},envir=base::new.env(parent=base::baseenv()))");
  const root=rQuote(ROOT), temp=rQuote(tmp);
  let env, shelter;
  const run=code=>engine.evalRVoid(code,{env});
  let preserve=false;
  async function dispose(){
    try{if(!preserve)await engine.evalRVoid('base::unlink('+temp+',recursive=TRUE)');}
    finally{if(shelter)await shelter.purge();}
  }
  try{
    shelter=await new engine.Shelter();
    env=await shelter.evalR('base::new.env(parent=base::baseenv())');
    await run(`tmp<-${temp}; root<-${root}; staged<-file.path(tmp,'incoming'); old<-file.path(tmp,'previous');
      stopifnot(dir.create(staged),dir.exists(root),!nzchar(Sys.readlink(root)));
      oldwd<-getwd(); oldMoved<-FALSE; newMoved<-FALSE; globalsChanged<-FALSE;
      incoming<-new.env(parent=.GlobalEnv)`);
    const dirs=new Set();
    for(const [path,bytes] of project.files){
      const idx=path.lastIndexOf('/');
      if(idx>=0)dirs.add(path.slice(0,idx));
    }
    for(const dir of dirs)await run('dir.create(file.path(staged,'+rQuote(dir)+'),recursive=TRUE,showWarnings=FALSE)');
    for(const [path,bytes] of project.files)await engine.FS.writeFile(tmp+'/incoming/'+path,bytes);
    if(restoreObjects){
      await engine.FS.writeFile(tmp+'/objects.RData',project.workspace);
      await run("load(file.path(tmp,'objects.RData'),envir=incoming)");
    }
    const keys="ls(envir=.GlobalEnv,all.names=TRUE)";
    await run(`namesOld<-${keys}; stopifnot(!environmentIsLocked(.GlobalEnv));
      if(any(vapply(namesOld,bindingIsLocked,logical(1),env=.GlobalEnv)) ||
         any(vapply(namesOld,bindingIsActive,logical(1),env=.GlobalEnv)))
        stop('Binding R bloccato o attivo: il progetto corrente rimane aperto.');
      previous<-as.list(.GlobalEnv,all.names=TRUE);
      replacement<-as.list(incoming,all.names=TRUE)`);
    return {
      commit:()=>run(`setwd('/');
        stopifnot(file.rename(root,old)); oldMoved<-TRUE;
        stopifnot(file.rename(staged,root)); newMoved<-TRUE; setwd(root);
        globalsChanged<-TRUE; rm(list=namesOld,envir=.GlobalEnv); list2env(replacement,envir=.GlobalEnv)`),
      rollback:async()=>{
        try{await run(`if(globalsChanged){rm(list=${keys},envir=.GlobalEnv);list2env(previous,envir=.GlobalEnv)}
          if(newMoved){setwd('/');stopifnot(file.rename(root,staged))}
          if(oldMoved)stopifnot(file.rename(old,root))
          setwd(oldwd)`);}
        catch(error){preserve=true;throw Error('Ripristino interrotto. I file precedenti sono conservati in '+tmp+'/previous. '+errText(error));}
      },
      dispose
    };
  }catch(error){await dispose();throw error;}
}
async function openProjectFile(file){
  if(file.size>MAX_PROJECT+4*1024*1024)throw Error('Archivio troppo grande.');
  const project=checkProject(readZip(await file.arrayBuffer()));
  const nextIde=importedIde(project);
  const state=checkedState({name:project.activeScript,code:project.code,packages:project.packages});
  if(!confirm('Aprire questo progetto fidato? Sostituirà script, file e oggetti correnti. Nessuno script sarà eseguito automaticamente. Esporta prima il lavoro corrente.'))return;
  const restoreObjects=ready&&!!project.workspace&&confirm('Ripristinare anche gli oggetti RData? La deserializzazione e l’uso degli oggetti possono eseguire codice. Premi Annulla per aprire solo script e file.');
  const terminal=document.querySelector('.r-terminal');
  terminal.inert=true;projectChanging=true;clearTimeout(autosaveTimer);
  let transaction,committed=false;
  try{
    await saveQueue;
    if(ready)transaction=await stageProject(project,restoreObjects);
    if(purging)throw Error('Sessione chiusa.');
    try{
      if(transaction)await transaction.commit();
      if(purging)throw Error('Sessione chiusa.');
      if(!sessionOnly){await setBatch([['state',state],['files',[...project.files]],['ide',nextIde]]);for(const key of ['state','files','ide'])saveFailures.delete(key);updateSaveStatus();}
    }catch(error){if(transaction&&!purging)await transaction.rollback();throw error;}
    committed=true;
    localFiles=project.files;restoredPackages=project.packages;
    ide=nextIde;activeScript=project.activeScript;
    setEditor(project.code,activeScript);renderScriptTabs();renderNotebook();invalidateRepro();
    $('clear-plots').click();$('clear-console').click();$('data-viewer').hidden=true;viewerName='';viewerData=null;viewerRows=[];viewerHead=[];
    closeFilePreview();dismissDownload();history=[];historyIndex=0;consoleInput.value='';
    $('help-output').replaceChildren();$('exercise-select').value='descriptive';loadExercise('descriptive');
    if(!sessionOnly)try{localStorage.removeItem(STATE_KEY);}catch{}
    await refreshFiles();if(ready){await refreshEnv();await refreshPackages();}
    log('Progetto aperto. Per reinstallare eventuali pacchetti mancanti usa Pacchetti.','info');
  }finally{
    if(transaction)try{await transaction.dispose();}catch(error){log('Pulizia temporanei: '+errText(error),'warning');}
    terminal.inert=false;projectChanging=false;
    if(!purging){if(committed)writeEmergency(state);scheduleSave();}
  }
}
$('export-project').onclick=()=>exclusive('Esportazione progetto ZIP…',exportProject);
$('open-project').onclick=()=>$('project-picker').click();
$('project-picker').onchange=e=>{
  const file=e.target.files[0];e.target.value='';
  if(file)fileOperation('Lettura progetto ZIP…',()=>openProjectFile(file));
};
$('reset').onclick=()=>{if(purging||!confirm('Ricaricare la sessione? Gli oggetti R e i file generati non esportati possono andare persi. Lo script verrà conservato se il salvataggio è attivo e disponibile.'))return;try{writeEmergency(snapshotState());}catch{}location.reload();};
$('session-only').checked=sessionOnly;$('session-only').onchange=()=>{sessionOnly=$('session-only').checked;try{sessionStorage.setItem('lab-r-session-only',sessionOnly?'1':'0');}catch{}clearTimeout(autosaveTimer);if(sessionOnly){updateSaveStatus();status('Nuovi salvataggi sospesi. Le copie già memorizzate restano finché non scegli Cancella dati locali.');}else{persistState();persistFiles();saveIde();status('Salvataggio locale riattivato.');}};
function closeRuntime(){const engine=r;r=null;if(engine)try{Promise.resolve(engine.close()).catch(()=>{});}catch{}}
function freezeLocalSession(){purging=true;saveFailures.clear();saveAttempts.clear();ide=cleanIde();registry=cleanRegistry();for(const id of ['script-tabs','project-select','notebook-cells','explorer-files','catalog-list','repro-output','checkpoints','completion-list'])$(id).replaceChildren();for(const id of ['exercise-text','exercise-code','exercise-test','find-text','replace-text'])$(id).value='';catalog=[];viewerRows=[];viewerHead=[];closeRuntime();ready=false;filesReady=false;clearTimeout(autosaveTimer);stopWatch();stopStorage();try{localStorage.removeItem(STATE_KEY);}catch{}localFiles.clear();restoredPackages=[];installed=[];history=[];for(const c of plots)c.width=c.height=0;plots=[];plotPixels=0;plotIndex=-1;editor.value='';name.value='analisi.R';consoleInput.value='';for(const id of ['console-output','file-list','env-list','viewer-content','package-list','help-output','plot-container','file-preview-body'])$(id).replaceChildren();closeFilePreview();dismissDownload();renderEditor();document.querySelectorAll('button,input,textarea').forEach(e=>e.disabled=true);ui();}
window.addEventListener('storage',e=>{if(e.key===PURGE_KEY&&e.newValue&&!purging){freezeLocalSession();status('Cancellazione richiesta da un’altra scheda. Chiudi questa scheda; non riaprirla prima della conferma.');closeRuntime();}});
$('purge-data').onclick=async()=>{if(purging||!confirm('Cancellare script, file e dati locali di Lab_R e chiudere la sessione R? Scarica prima il lavoro. I file già scaricati non verranno cancellati.'))return;freezeLocalSession();let storageOK=true;try{localStorage.setItem(PURGE_KEY,`${Date.now()}-${Math.random()}`);localStorage.removeItem(STATE_KEY);localStorage.removeItem(PURGE_KEY);sessionStorage.setItem('lab-r-session-only','1');}catch{storageOK=false;}status('Cancellazione dei dati locali…');try{await purgeStorage();await deleteLibraryCacheDB();if('caches' in window){const prefix='lab-r-shell-'+new URL('./',location.href).pathname+':';for(const k of await caches.keys())if(k.startsWith(prefix))await caches.delete(k);}if(!storageOK)throw new Error('Non è stato possibile verificare la cancellazione di localStorage. Usa le impostazioni del browser.');closeRuntime();status('Dati locali di Lab_R cancellati. Chiudi questa scheda o ricarica per una nuova sessione senza salvataggio.');}catch(e){status('Cancellazione non confermata: '+errText(e)+' Cancella i dati del sito dal browser se necessario.',true);closeRuntime();}};
let runtimeAttempt = 0;
async function boot() {
  if (purging || starting || ready || busy) return;
  starting = true;
  ui();
  startWatch('Avvio R');
  status('Caricamento del motore R incluso nel laboratorio…');
  log('R Workbench — avvio del motore R locale.', 'info');
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Il motore non ha completato l’avvio entro due minuti.')), 120000);
  });
  try {
    const entrypoint = new URL('webr.mjs', BASE);
    if (runtimeAttempt > 0) entrypoint.searchParams.set('tentativo', String(runtimeAttempt));
    runtimeAttempt++;
    const {WebR, ChannelType} = await Promise.race([import(entrypoint.href), deadline]);
    if (purging) return;
    r = new WebR({baseUrl: BASE, channelType: ChannelType.PostMessage});
    await Promise.race([r.init(), deadline]);
    if (purging) return;
    await r.evalRVoid(`dir.create(${rQuote(ROOT)},recursive=TRUE,showWarnings=FALSE);setwd(${rQuote(ROOT)});webr::shim_install();options(webr.show_menu=FALSE)`);
    const version = await r.evalRString('R.version.string');
    $('version').textContent = version + ' / WebR ' + VERSION;
    basePackages = new Set(await raw('as.character(installed.packages()[,"Package"])'));
    for (const [path, bytes] of localFiles) {
      await writeFile(path, new Uint8Array(bytes));
    }
    if (purging) return;
    ready = true;
    await refreshFiles();
    await refreshEnv();
    await refreshPackages();
    log(version + ' — pronto.', 'info');
    status('Sessione R pronta. Scrivi ed esegui il tuo codice.');
  } catch (error) {
    ready = false;
    if (purging) return;
    closeRuntime();
    log('Avvio R non riuscito: ' + errText(error), 'error');
    status('Motore R non disponibile. Verifica i file del laboratorio e riprova. Editor e file locali sono disponibili.', true);
    await refreshFiles();
  } finally {
    clearTimeout(timer);
    stopWatch();
    starting = false;
    ui();
  }
}
$('retry').onclick=()=>{if(!busy&&!purging){if(!$('origin-warning').hidden&&!confirm('Questa origine può essere condivisa con altri siti. Avvia R solo con codice e dati non sensibili e fidati. Continuare?'))return;boot();}};
async function init(){showTab('console');ui();renderPlot();let state,initialID='initial';try{const storedID=await getLocal('active-project');if(typeof storedID==='string'&&/^(initial|[a-f0-9]{32})$/.test(storedID))initialID=storedID;const saved=await getLocal('state');if(saved!==undefined)state=checkedState(saved);const files=await getLocal('files');if(files!==undefined)localFiles=checkLocalFiles(files);}catch{$('autosave').textContent='Archivio locale non disponibile o non valido';}if(purging)return;try{const latest=localStorage.getItem(STATE_KEY);if(latest&&latest.length<MAX_SCRIPT*6+100000){const emergency=JSON.parse(latest);if(emergency.project===initialID)state=checkedState(emergency.state);else if(initialID==='initial'&&!Object.hasOwn(emergency,'project'))state=checkedState(emergency);}}catch{}restoredPackages=state?.packages??[];editor.value=state?.code??'# Analisi scientifica in R\n# Carica i dati da «Carica dati» o apri un progetto.\n';name.value=state?.name??'analisi.R';renderEditor();filesReady=true;initialized=true;await initializeIde();$('session-only').checked=sessionOnly;if(sessionOnly)$('autosave').textContent='Salvataggio sospeso';await refreshFiles();ui();const isShared=location.hostname.endsWith('.github.io')&&location.pathname.split('/').filter(Boolean).length>0&&!/^\/index\.html$/.test(location.pathname);if(isShared){$('origin-warning').textContent='Origine GitHub Pages condivisa con possibili altri siti. Per un isolamento maggiore usa un’origine web dedicata. L’avvio di R è manuale in questa configurazione.';$('origin-warning').hidden=false;status('Prima di avviare R, leggi l’avviso di sicurezza.');$('retry').textContent='Avvia R';}else boot();}
// ---- Scientific Workbench 2.0: local project state and adaptive UI ----
let ide=cleanIde(), registry=cleanRegistry(), activeProject='initial', activeScript='analisi.R', catalog=[],catalogKnown=false,catalogPage=0,viewerName='',installPrompt=null,projectChanging=false;
const profile=()=>PROFILES[ide.profile];
function rememberTab(){const n=scriptName(name.value),code=checkScript(editor.value);const i=ide.tabs.findIndex(t=>t.name===activeScript);if(ide.tabs.some((t,j)=>j!==i&&t.name.toLowerCase()===n.toLowerCase()))throw Error('Esiste già una scheda con questo nome.');const next=ide.tabs.slice();if(i>=0)next[i]={name:n,code};else next.push({name:n,code});ide.tabs=cleanIde({...ide,tabs:next}).tabs;activeScript=n;return n;}
function saveIde() {
  if (purging || sessionOnly || projectChanging || !initialized) return Promise.resolve(false);
  let snapshot;
  try {rememberTab();snapshot=cleanIde(ide);}
  catch(error) {reportSaveFailure('ide',error);return Promise.resolve(false);}
  return queueLocalSave('ide',snapshot);
}
function renderScriptTabs(){const el=$('script-tabs');el.replaceChildren();for(const t of ide.tabs){const b=button(t.name,()=>activateScript(t.name),false);b.setAttribute('aria-current',String(t.name===activeScript));el.append(b);} }
function activateScript(n){if(purging||projectChanging)return;try{rememberTab();const t=ide.tabs.find(x=>x.name===n);if(!t)throw Error('Scheda non disponibile.');activeScript=t.name;setEditor(t.code,t.name);renderScriptTabs();saveIde();}catch(e){status(errText(e),true);}}
function openTab(code,n){try{rememberTab();n=scriptName(n);const exists=ide.tabs.find(t=>t.name.toLowerCase()===n.toLowerCase());if(exists){if(exists.code!==code&&!confirm('Sostituire il contenuto della scheda '+exists.name+'?'))return;exists.code=checkScript(code);activeScript=exists.name;setEditor(exists.code,exists.name);}else{ide.tabs=cleanIde({...ide,tabs:[...ide.tabs,{name:n,code:checkScript(code)}]}).tabs;activeScript=n;setEditor(code,n);}renderScriptTabs();saveIde();}catch(e){status(errText(e),true);}}
$('tab-new').onclick=$('new-script').onclick=()=>{const n=prompt('Nome del nuovo script',`script-${ide.tabs.length+1}.R`);if(n)openTab('# Nuovo script R\n',n);};
$('tab-close').onclick=()=>{try{rememberTab();if(ide.tabs.length===1){status('Mantieni almeno una scheda aperta.');return;}if(!confirm('Chiudere la scheda? Scarica o salva lo script nel progetto per conservarlo.'))return;ide.tabs=ide.tabs.filter(t=>t.name!==activeScript);const t=ide.tabs[0];activeScript=t.name;setEditor(t.code,t.name);renderScriptTabs();saveIde();}catch(e){status(errText(e),true);}};
name.addEventListener('change',()=>{try{rememberTab();renderScriptTabs();saveIde();}catch(e){name.value=activeScript;status(errText(e),true);}});
function renderProjectSelect(){const s=$('project-select');s.replaceChildren();for(const p of registry){const o=document.createElement('option');o.value=p.id;o.textContent=p.title;s.append(o);}s.value=activeProject;$('explorer-project').textContent=ide.title;}
async function snapshotFiles(){const result=new Map();let total=0;for(const [f,size] of await fileEntries()){checkedSize(size);total+=size;if(total>MAX_PROJECT)throw Error('File del progetto oltre il limite. Scarica o elimina alcuni file.');result.set(f,await fileBytes(f));}return checkLocalFiles([...result]);}
async function archiveCurrent(){rememberTab();const files=await snapshotFiles();return cleanArchive({state:snapshotState(),files:[...files],ide});}
function newProject(title){return cleanArchive({state:{name:'analisi.R',code:'# Nuovo progetto\n',packages:[]},files:[],ide:{title,tabs:[{name:'analisi.R',code:'# Nuovo progetto\n'}],cells:[],layout:ide.layout,profile:ide.profile,font:ide.font,width:ide.width,split:ide.split}});}
function randomID(){return [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function switchProject(target,mode='open',title=''){if(purging||projectChanging||busy||starting||notebookRunning)return;if(sessionOnly){status('La gestione multiprogetto richiede il salvataggio locale. Disattiva la modalità senza salvataggi.',true);renderProjectSelect();return;}if(mode==='open'&&target===activeProject)return;if(!confirm('Cambiare progetto? Script e file saranno salvati localmente; gli oggetti in memoria R e i grafici non esportati andranno persi.')){renderProjectSelect();return;}projectChanging=true;busy=true;document.querySelector('.r-terminal').inert=true;ui();status('Salvataggio e cambio progetto…');clearTimeout(autosaveTimer);editor.disabled=true;name.disabled=true;try{await saveQueue;const old=await archiveCurrent();let next,reg=registry.slice(),id=target;if(mode==='new'||mode==='duplicate'){if(reg.length>=20)throw Error('Massimo 20 progetti.');id=randomID();next=mode==='duplicate'?cleanArchive({...old,ide:{...old.ide,title}}):newProject(title);reg.push({id,title});}else next=cleanArchive(await getLocal('project:'+id));if(!reg.some(p=>p.id===id))throw Error('Progetto non trovato.');reg=cleanRegistry(reg);await setBatch([['project:'+activeProject,old],['registry',reg],['active-project',id],['state',next.state],['files',next.files],['ide',next.ide]],['project:'+id]);try{localStorage.removeItem(STATE_KEY);localStorage.setItem('lab-r-project-change',id+'-'+Date.now());}catch{}closeRuntime();purging=true;location.reload();}catch(e){projectChanging=false;busy=false;document.querySelector('.r-terminal').inert=purging;editor.disabled=false;name.disabled=false;renderProjectSelect();status('Cambio progetto non riuscito: '+errText(e),true);ui();if(!purging)scheduleSave();}}
$('project-select').onchange=e=>switchProject(e.target.value);$('project-new').onclick=()=>{try{const title=prompt('Nome del progetto','Nuovo progetto');if(title!==null)switchProject(null,'new',validTitle(title));}catch(e){status(errText(e),true);}};$('project-duplicate').onclick=()=>{try{const title=prompt('Nome della copia',ide.title+' (copia)');if(title!==null)switchProject(null,'duplicate',validTitle(title));}catch(e){status(errText(e),true);}};
async function projectMetadataOperation(label,operation) {
  if (notebookStructureLocked() || !initialized) return;
  if (sessionOnly) {status('Salvataggio sospeso.',true);return;}
  const terminal=document.querySelector('.r-terminal');
  terminal.inert=true;
  projectChanging=true;
  busy=true;
  clearTimeout(autosaveTimer);
  ui();
  status(label);
  try {
    await saveQueue;
    if (!purging) await operation();
  } catch(error) {
    if (!purging) status(errText(error),true);
  } finally {
    projectChanging=false;
    busy=false;
    terminal.inert=purging;
    ui();
    if (!purging) scheduleSave();
  }
}
$('project-rename').onclick=()=>projectMetadataOperation('Rinomina del progetto…',async()=>{
  const answer=prompt('Nuovo nome del progetto',ide.title);
  if (answer===null) return;
  const title=validTitle(answer);
  rememberTab();
  const next=cleanRegistry(registry.map(p=>p.id===activeProject?{...p,title}:p));
  await setBatch([['registry',next],['ide',cleanIde({...ide,title})]]);
  if (purging) return;
  registry=next;
  // Never replace live cells/tabs with a snapshot taken before an async write.
  ide.title=title;
  saveFailures.delete('ide');
  updateSaveStatus();
  renderProjectSelect();
  status('Progetto rinominato.');
});
$('project-delete').onclick=()=>projectMetadataOperation('Eliminazione progetto archiviato…',async()=>{
  const other=registry.filter(p=>p.id!==activeProject);
  if (!other.length) {status('Mantieni almeno un progetto.');return;}
  const target=prompt('Nome esatto del progetto ARCHIVIATO da eliminare (non quello aperto):\n'+other.map(p=>p.title).join('\n'));
  if (target===null) return;
  const matches=other.filter(p=>p.title===target);
  if (matches.length!==1) {status('Nome non trovato o ambiguo.',true);return;}
  if (!confirm('Eliminare definitivamente '+target+' dal browser?')) return;
  const next=registry.filter(p=>p.id!==matches[0].id);
  await setBatch([['registry',next]],['project:'+matches[0].id]);
  if (purging) return;
  registry=next;
  renderProjectSelect();
  status('Progetto archiviato eliminato.');
});
window.addEventListener('storage',e=>{if(e.key==='lab-r-project-change'&&e.newValue&&!purging){freezeLocalSession();status('Progetto cambiato in un’altra scheda. Ricarica prima di continuare.');}});
async function projectSnapshot(){
  const active=rememberTab(),metadata=cleanIde(ide);
  const files=draftArchive(await snapshotFiles(),metadata.tabs,
    path=>confirm('Includere nel backup la bozza aperta al posto del file '+path+'? Il file del progetto rimarrà intatto.'));
  const ideFile=availableArchiveName(files,IDE_FILE);
  const metadataBytes=enc.encode(JSON.stringify(metadata));if(metadataBytes.length>9*1048576)throw Error('Metadati del progetto oltre 9 MiB: riduci cronologia o figure prima del backup.');files.set(ideFile,metadataBytes);
  const manifest={format:'Lab_R',version:1,activeScript:active,ideFile,packages:checkedPackages(restoredPackages),engine:VERSION};
  return {files,manifest,metadata};
}
function downloadProject({files,manifest}){
  const entries=[...files,[MANIFEST,enc.encode(JSON.stringify(manifest,null,2))]];
  download(makeZip(entries),'Lab_R-progetto.zip');
}
async function backupProject(){downloadProject(await projectSnapshot());}
$('project-backup').onclick=()=>fileOperation('Preparazione backup ZIP…',backupProject);
$('exercise-submit').onclick=()=>fileOperation('Preparazione consegna ZIP…',async()=>{
  const snapshot=await projectSnapshot();
  const exerciseFile=availableArchiveName(snapshot.files,'esercizio.json');
  snapshot.files.set(exerciseFile,enc.encode(JSON.stringify(exerciseSnapshot())));
  const reproFile=availableArchiveName(snapshot.files,'lab-r-repro.json');
  const result=await reproManifest(snapshot.files,snapshot.metadata);
  snapshot.files.set(reproFile,enc.encode(JSON.stringify(result,null,2)));
  snapshot.manifest.exerciseFile=exerciseFile;snapshot.manifest.reproFile=reproFile;
  downloadProject(snapshot);
});
async function initializeIde(){try{registry=cleanRegistry(await getLocal('registry'));const id=await getLocal('active-project');if(registry.some(p=>p.id===id))activeProject=id;const saved=await getLocal('ide');if(saved!==undefined)ide=cleanIde(saved);}catch(e){log('Progetti locali non disponibili: '+errText(e),'warning');}ide.title=registry.find(p=>p.id===activeProject)?.title??'Progetto iniziale';activeScript=scriptName(name.value);try{rememberTab();}catch{ide=cleanIde({...ide,tabs:[{name:activeScript,code:editor.value}]});}renderProjectSelect();renderScriptTabs();applyPreferences();renderNotebook();renderCatalog();loadExercise('descriptive');}
// A compact workspace preserves the site identity but keeps the coding area accessible.
$('work-mode').onclick=()=>{const v=document.body.dataset.workspace==='compact'?'full':'compact';document.body.dataset.workspace=v;$('work-mode').setAttribute('aria-pressed',String(v==='compact'));$('work-mode').textContent=v==='compact'?'Vista completa':'Modalità lavoro';};
$('quick-editor').onclick=()=>{if(document.body.dataset.focus==='results')toggleFocus('results');document.querySelector('.source-panel').scrollIntoView({block:'start'});editor.focus({preventScroll:true});};
$('quick-results').onclick=()=>{if(document.body.dataset.focus==='editor')toggleFocus('editor');document.querySelector('.inspection-panel').scrollIntoView({block:'start'});};
$('quick-run').onclick=()=>execute(editor.value);$('quick-line').onclick=runSelected;
$('quick-files').onclick=()=>{showTab('files');$('quick-results').click();};$('quick-notebook').onclick=()=>{showTab('notebook');$('quick-results').click();};
if(window.visualViewport){const check=()=>{document.body.dataset.keyboard=String(window.innerHeight-window.visualViewport.height>130);};window.visualViewport.addEventListener('resize',check);check();}
function applyPreferences(){document.body.dataset.layout=ide.layout;applySplit();if(!document.body.dataset.workspace&&matchMedia('(min-width:1180px)').matches){document.body.dataset.workspace='compact';$('work-mode').setAttribute('aria-pressed','true');$('work-mode').textContent='Vista completa';}updateWorkbenchLayout();document.body.dataset.editorFont=String(ide.font);document.body.dataset.width=ide.width;$('layout-mode').value=ide.layout;$('performance-profile').value=ide.profile;$('editor-font').value=String(ide.font);$('panel-width').value=ide.width;}
for(const [id,key] of [['layout-mode','layout'],['performance-profile','profile'],['editor-font','font'],['panel-width','width']])$(id).onchange=e=>{ide[key]=cleanIde({...ide,[key]:key==='font'?Number(e.target.value):e.target.value})[key];if(key==='width')ide.split=ide.width==='editor'?65:ide.width==='results'?40:57;applyPreferences();if(key==='profile'){while(plots.length>profile().plots||plotPixels>profile().pixels){const c=plots.shift();plotPixels-=c.width*c.height;c.width=c.height=0;}plotIndex=plots.length-1;renderPlot();}saveIde();};
function updateWorkbenchLayout(){const desktop=!document.body.dataset.focus&&ide.layout!=='tablet'&&matchMedia('(min-width:1180px)').matches;const consolePanel=$('panel-console'),inspector=document.querySelector('.inspection-panel'),grid=document.querySelector('.workbench-grid');if(desktop){if(consolePanel.parentNode!==grid)grid.append(consolePanel);consolePanel.classList.add('desktop-console');}else{if(consolePanel.parentNode!==inspector)inspector.insertBefore(consolePanel,inspector.querySelector('.tab-panel'));consolePanel.classList.remove('desktop-console');}showTab(activeTab==='console'&&desktop?'env':activeTab);}
window.addEventListener('resize',()=>{if(initialized&&!purging)updateWorkbenchLayout();});
function toggleFocus(which){const v=document.body.dataset.focus===which?'':which;document.body.dataset.focus=v;updateWorkbenchLayout();$('focus-editor').setAttribute('aria-pressed',String(v==='editor'));$('focus-results').setAttribute('aria-pressed',String(v==='results'));}
$('focus-editor').onclick=()=>toggleFocus('editor');$('focus-results').onclick=()=>toggleFocus('results');$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else status('Schermo intero non supportato: su iPad usa Aggiungi alla schermata Home.');}catch(e){status(errText(e),true);}};
$('storage-check').onclick=async()=>{try{const s=await navigator.storage.estimate();$('project-note').textContent=`Origine: ${formatSize(s.usage??0)} utilizzati / ${formatSize(s.quota??0)} stimati. Non è una quota garantita.`;}catch{$('project-note').textContent='Stima storage non disponibile. Esporta regolarmente i progetti.';}};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install-app').hidden=false;});$('install-app').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('install-app').hidden=true;}};
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{$('pwa-note').textContent+=' Cache applicazione non disponibile.';});
function refreshExplorer(entries){const list=$('explorer-files');list.replaceChildren();const folders=new Map([['',list]]);const source=$('import-source'),current=source.value;source.replaceChildren();for(const [f] of entries.slice().sort((a,b)=>a[0].localeCompare(b[0]))){const b=button(f,()=>{showTab('files');if(/\.r$/i.test(f))fileOperation('Apertura script…',async()=>openTab(decodeScript(await fileBytes(f)),f));else fileOperation('Anteprima…',async()=>viewFile(f,(await fileEntries()).find(x=>x[0]===f)?.[1]??0));},false);const parts=f.split('/');b.textContent=parts.at(-1);let parent=list,path='';for(const part of parts.slice(0,-1)){path+=(path?'/':'')+part;if(!folders.has(path)){const folder=document.createElement('details'),label=document.createElement('summary');folder.className='folder-tree';folder.open=true;label.textContent=part;folder.append(label);parent.append(folder);folders.set(path,folder);}parent=folders.get(path);}parent.append(b);if(/\.(csv|tsv|txt)$/i.test(f)){const o=document.createElement('option');o.value=f;o.textContent=f;source.append(o);}}if([...source.options].some(o=>o.value===current))source.value=current;}
$('explorer-import').onclick=()=>$('file-picker').click();for(const [id,t] of [['explorer-open-files','files'],['explorer-notebook','notebook'],['explorer-packages','packages'],['explorer-teaching','teaching']])$(id).onclick=()=>showTab(t);
function applyFileFilter(){const q=$('file-filter').value.toLowerCase();for(const el of $('file-list').querySelectorAll('.resource-item'))el.hidden=!el.querySelector('strong').textContent.toLowerCase().includes(q);}
$('file-filter').oninput=applyFileFilter;
$('move-file').onclick=()=>fileOperation('Spostamento file…',async()=>{
  const src=prompt('Percorso attuale, relativo a /lab-r');if(src===null)return;
  const dst=prompt('Nuovo percorso relativo (es. data/campioni.csv)',src);if(dst===null||dst===src)return;
  if(!userPath(src)||!userPath(dst))throw Error('Percorso non consentito.');
  const entries=await fileEntries(),paths=entries.map(([path])=>path);
  if(!paths.includes(src)||paths.some(p=>p.toLowerCase()===dst.toLowerCase()))throw Error('Origine non trovata o destinazione già esistente.');
  checkedTree([...paths.filter(p=>p!==src),dst]);
  rememberTab();
  const tab=ide.tabs.find(t=>t.name===src);
  if(tab&&ide.tabs.some(t=>t!==tab&&t.name.toLowerCase()===dst.toLowerCase()))throw Error('Una scheda aperta usa già il percorso di destinazione.');
  const bytes=await fileBytes(src);
  if(ready){
    await assertNoLinks(src);await mkdirParent(dst);
    await r.evalRVoid('base::stopifnot(base::file.rename('+rQuote(absPath(src))+','+rQuote(absPath(dst))+'))');
  }
  localFiles.delete(src);localFiles.set(dst,bytes);
  if(tab&&/\.r$/i.test(dst)){
    tab.name=dst;
    if(activeScript===src){activeScript=dst;name.value=dst;}
    for(const checkpoint of ide.history)if(checkpoint.name===src)checkpoint.name=dst;
    renderScriptTabs();await persistState();await saveIde();
  }
  await persistFiles();await refreshFiles();
});
function wizardCode(){const sep=$('import-sep').value;return importExpression($('import-source').value,sep==='tab'?'\t':sep,$('import-dec').value,$('import-header').checked,$('import-encoding').value,$('import-na').value);}
$('import-code').onclick=()=>{try{insert(wizardCode());}catch(e){status(errText(e),true);}};$('import-wizard').onclick=()=>{try{execute(wizardCode());}catch(e){status(errText(e),true);}};$('import-detect').onclick=()=>fileOperation('Analisi intestazione…',async()=>{const f=$('import-source').value;if(!f)throw Error('Carica un CSV o TXT.');const line=dec.decode((await fileBytes(f)).subarray(0,8192)).split(/\r?\n/)[0];const choices=[',',';','\t'];const score=s=>line.split(s).length-1;const sep=choices.sort((a,b)=>score(b)-score(a))[0];if(score(sep)>0){$('import-sep').value=sep==='\t'?'tab':sep;if(sep===';')$('import-dec').value=',';}status('Suggerimento basato sulla prima riga; controlla i parametri.');});
// Editor assistance is intentionally lightweight, avoids external code editors and JS eval.
$('find-toggle').onclick=()=>{const p=$('find-panel');p.hidden=!p.hidden;$('find-toggle').setAttribute('aria-expanded',String(!p.hidden));if(!p.hidden)$('find-text').focus();};$('find-next').onclick=()=>{const q=$('find-text').value;if(!q)return;let n=editor.value.indexOf(q,editor.selectionEnd);if(n<0)n=editor.value.indexOf(q);if(n<0){status('Testo non trovato.');return;}editor.focus();editor.setSelectionRange(n,n+q.length);cursor();};$('replace-all').onclick=()=>{const q=$('find-text').value;if(!q)return;const v=editor.value.split(q).join($('replace-text').value);try{checkScript(v);editor.value=v;editor.dispatchEvent(new Event('input'));}catch(e){status(errText(e),true);}};
async function complete(){
  const source=editor.value,position=editor.selectionStart,context=completionContext(source,position);
  let candidates=[...COMPLETIONS,...Array.from($('env-list').querySelectorAll('strong'),e=>e.textContent)];
  if(ready&&!busy&&!notebookRunning)await exclusive('Completamento R…',async()=>{
    try {const values=await raw(completionExpression(context));if(Array.isArray(values))candidates=context.kind==='word'?[...candidates,...values]:context.kind==='argument'?[...values,...candidates]:values;}
    catch {if(context.kind==='column'||context.kind==='namespace')candidates=[];}
  });
  else if(context.kind==='column'||context.kind==='namespace')candidates=[];
  if(editor.value!==source||editor.selectionStart!==position)return;
  const el=$('completion-list');el.replaceChildren();
  const words=[...new Set(candidates)].filter(s=>typeof s==='string'&&s.length<=200&&s.toLowerCase().startsWith(context.prefix.toLowerCase())).slice(0,30);
  for(const word of words){const b=button(word,()=>{if(editor.value!==source){el.hidden=true;return;}editor.setSelectionRange(context.start,position);insert(completionText(word,context.kind));el.hidden=true;},false);b.addEventListener('pointerdown',e=>e.preventDefault());el.append(b);}
  el.hidden=!words.length;if(!words.length)status('Nessun completamento disponibile per questo contesto.');
}
$('complete-code').onclick=complete;editor.addEventListener('keydown',e=>{if(e.ctrlKey&&e.code==='Space'){e.preventDefault();complete();}if(e.key==='Escape')$('completion-list').hidden=true;if(e.key==='Enter'&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.isComposing){const line=editor.value.slice(0,editor.selectionStart).split('\n').at(-1);e.preventDefault();insert('\n'+(line.match(/^\s*/)?.[0]??'')+(/[({]\s*$/.test(line)?'  ':''));}
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  const pairs = {'(':')','[':']','{':'}','"':'"',"'":"'"};
  if (!Object.hasOwn(pairs,e.key) && ![')',']','}'].includes(e.key)) return;
  const start = editor.selectionStart, end = editor.selectionEnd;
  if (start === end) {
    // A sentinel after the prefix is tokenised along with an open string/comment.
    const prefix = editor.value.slice(0,start);
    const [kind,token] = tokenize(prefix + '\u0001').at(-1);
    if (kind === 'comment') return;
    const inString = kind === 'string';
    const escaped = inString && ((prefix.match(/\\+$/)?.[0].length ?? 0) % 2 === 1);
    if (editor.value[start] === e.key && [')',']','}','"',"'"].includes(e.key) &&
        (!inString || (e.key === token[0] && !escaped))) {
      e.preventDefault();
      editor.setSelectionRange(start+1,start+1);
      cursor();
      return;
    }
    if (inString) return;
  }
  if (Object.hasOwn(pairs,e.key)) {
    e.preventDefault();
    insert(e.key + editor.value.slice(start,end) + pairs[e.key]);
    editor.setSelectionRange(start+1,end+1);
  }
});

$('syntax-check').onclick=()=>exclusive('Controllo sintattico…',async()=>{const code=checkScript(editor.value);const result=await r.evalRString(`base::tryCatch({base::parse(text=${rQuote(code)}); 'Sintassi R valida'}, error=function(e) base::conditionMessage(e))`);log(result,'info');$('syntax-message').hidden=false;$('syntax-message').textContent=result;if(result!=='Sintassi R valida'){const line=result.match(/:(\d+):(\d+):/);if(line)selectEditorLine(Number(line[1]));status(result,true);return false;}status(result);});$('editor-help').onclick=()=>{const t=editor.value.slice(0,editor.selectionStart).match(/[A-Za-z.][A-Za-z0-9._]*$/)?.[0]??'';$('help-topic').value=t;showTab('help');if(t&&ready&&!busy)$('help-form').requestSubmit();};
$('checkpoint').onclick=()=>{try{rememberTab();ide.history=cleanIde({...ide,history:[...ide.history,{name:activeScript,code:editor.value,time:new Date().toISOString()}]}).history;saveIde();status('Checkpoint creato.');}catch(e){status(errText(e),true);}};$('history-list').onclick=()=>{const el=$('checkpoints');el.replaceChildren();for(const h of [...ide.history].reverse())resource(el,h.name,h.time,[button('Ripristina',()=>openTab(h.code,h.name),false)]);if(!ide.history.length)empty(el,'Nessun checkpoint.');};
// Catalog retrieved using the exact WebR 0.6.0 binary repository convention.
function newerPackageVersion(candidate, current) {
  // R package versions compare dot- or hyphen-separated integers.
  const pattern = /^[0-9]+(?:[.-][0-9]+)*$/;
  if (!pattern.test(candidate) || !pattern.test(current)) return false;
  const left = candidate.split(/[.-]/).map(Number);
  const right = current.split(/[.-]/).map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] || 0) - (right[i] || 0);
    if (difference) return difference > 0;
  }
  return false;
}
// webR 0.6.0 skips installed packages. Stage a fresh binary, validate it and
// switch directories on the same filesystem only after the download succeeds.
async function updatePackage(pkg) {
  if (!confirm('Aggiornare '+pkg.name+' alla versione '+pkg.version+'?')) return;
  const destination = libraryCacheActive && !sessionOnly ? rQuote(LIBRARY_CACHE) : "file.path(tempdir(), 'lab-r-updates')";
  await r.evalRVoid(`base::evalq((function() {
    pkg <- ${rQuote(pkg.name)}
    expected <- ${rQuote(pkg.version)}
    if (pkg %in% loadedNamespaces())
      stop('Pacchetto in uso: riavvia la sessione e aggiorna prima di caricarlo.')
    current <- utils::packageVersion(pkg)
    if (package_version(expected) <= current)
      stop('La versione in catalogo non è più recente di quella installata.')
    lib <- ${destination}
    if (!dir.exists(lib) && !dir.create(lib, recursive=TRUE))
      stop('Libreria di aggiornamento non disponibile.')
    repos <- getOption('webr_pkg_repos', 'https://repo.r-wasm.org/')
    minor <- paste(R.version$major, strsplit(R.version$minor,'[.]')[[1]][1],sep='.')
    urls <- sprintf('%s/bin/emscripten/contrib/%s', sub('/$','',repos), minor)
    info <- utils::available.packages(contriburl=urls)
    if (!(pkg %in% rownames(info)) || !identical(unname(info[pkg,'Version']),expected))
      stop('Il catalogo è cambiato. Aggiorna il catalogo e riprova.')
    stage <- tempfile(pattern='.lab-r-stage-', tmpdir=lib)
    if (!dir.create(stage)) stop('Spazio temporaneo non disponibile.')
    on.exit(unlink(stage, recursive=TRUE), add=TRUE)
    deps <- tools::package_dependencies(pkg, info, which=c('Depends','Imports'))[[pkg]]
    if (length(deps)) {
      webr::install(deps, info=info, lib=lib, mount=FALSE)
      if (any(!vapply(deps, function(p) length(find.package(p, lib.loc=c(lib,.libPaths()), quiet=TRUE)) > 0L, logical(1))))
        stop('Dipendenze richieste non disponibili.')
    }
    webr:::install_tgz(sub('^file:', '', info[pkg,'Repository']),stage,pkg,expected)
    desc <- utils::packageDescription(pkg,lib.loc=stage)
    if (!identical(desc$Package,pkg) || !identical(desc$Version,expected))
      stop('Pacchetto scaricato incompleto o versione inattesa.')
    target <- file.path(lib,pkg)
    previous <- tempfile(pattern='.lab-r-old-', tmpdir=lib)
    existed <- dir.exists(target)
    if (existed && !file.rename(target,previous))
      stop('La copia installata è in uso.')
    if (!file.rename(file.path(stage,pkg),target)) {
      if (existed && !file.rename(previous,target))
        stop(paste('Ripristino manuale necessario. Copia precedente:',previous))
      stop('Impossibile attivare la versione scaricata.')
    }
    .libPaths(c(lib,.libPaths()))
    if (existed) unlink(previous,recursive=TRUE)
  })(), envir=baseenv())`);
  await refreshPackages(true);
  if (installed.find(p=>p.name===pkg.name)?.version!==pkg.version)
    throw Error('Versione attiva diversa da quella richiesta. Controlla i percorsi di libreria.');
  log(pkg.name+' aggiornato a '+pkg.version+'.','info');
}
function renderCatalog(){const el=$('catalog-list'),q=$('catalog-query').value.toLowerCase().trim(),f=$('catalog-filter').value,byName=new Map(installed.map(p=>[p.name,p]));let rows=catalog.filter(p=>p.name.toLowerCase().includes(q));if(f==='available')rows=rows.filter(p=>!byName.has(p.name));if(f==='installed')rows=rows.filter(p=>byName.has(p.name));if(f==='updates')rows=rows.filter(p=>byName.has(p.name)&&newerPackageVersion(p.version,byName.get(p.name).version));const count=Math.ceil(rows.length/30);catalogPage=Math.max(0,Math.min(catalogPage,count-1));el.replaceChildren();for(const p of rows.slice(catalogPage*30,(catalogPage+1)*30)){const current=byName.get(p.name);const detail=p.version+' · '+(current?current.state+' ('+current.version+')':'binario a catalogo')+(p.deps||p.imports?' · '+[p.deps,p.imports].filter(Boolean).join('; '):'');const actions=current?[button('Carica',()=>execute(`library(${rQuote(p.name)})`))]:[button('Installa',()=>exclusive('Installazione '+p.name+'…',()=>install([p.name])))];if(current&&newerPackageVersion(p.version,current.version))actions.push(button('Aggiorna',()=>exclusive('Aggiornamento '+p.name+'…',()=>updatePackage(p))));resource(el,p.name,detail,actions);}if(!rows.length)empty(el,catalogKnown?'Nessun risultato nel catalogo. Non equivale a incompatibilità definitiva.':'Carica il catalogo WebAssembly per verificare la disponibilità.');$('catalog-page').textContent=`${count?catalogPage+1:0} / ${count}`;$('catalog-prev').disabled=catalogPage<=0;$('catalog-next').disabled=catalogPage>=count-1;}
$('catalog-refresh').onclick=()=>exclusive('Consultazione catalogo binari WebR…',async()=>{try{const a=await raw(`base::local({repos<-base::getOption('webr_pkg_repos'); if(is.null(repos)||!length(repos)) repos<-'https://repo.r-wasm.org/'; ver<-paste(R.version$major,strsplit(R.version$minor,'[.]')[[1]][1],sep='.'); u<-sprintf('%s/bin/emscripten/contrib/%s',sub('/$','',repos),ver); x<-utils::available.packages(contriburl=u); if(!nrow(x)) stop('Catalogo vuoto o non raggiungibile'); if(nrow(x)>30000) stop('Catalogo troppo grande'); v<-x[,c('Package','Version','Depends','Imports'),drop=FALSE]; v[is.na(v)]<-''; as.character(t(v))})`);catalog=catalogRows(a);if(!catalog.length)throw Error('Catalogo vuoto.');catalogKnown=true;$('catalog-status').textContent=`${catalog.length} binari elencati · ${new Date().toLocaleString('it-IT')} · disponibilità non equivale a test funzionale.`;renderCatalog();}catch(e){catalogKnown=false;catalog=[];$('catalog-status').textContent='Catalogo non disponibile: '+errText(e);renderCatalog();throw e;}});
for(const id of ['catalog-query','catalog-filter'])$(id).addEventListener('input',()=>{catalogPage=0;renderCatalog();});$('catalog-prev').onclick=()=>{catalogPage--;renderCatalog();};$('catalog-next').onclick=()=>{catalogPage++;renderCatalog();};$('install-profile').onclick=()=>{const names=PACKAGE_PROFILES[$('package-profile').value];if(!names)return;if(confirm('Installare i binari disponibili del profilo '+names.join(', ')+'? Può richiedere memoria e traffico.'))exclusive('Installazione profilo…',async()=>{for(const n of names){try{if(catalogKnown&&!catalog.some(p=>p.name===n)&&!installed.some(p=>p.name===n)){log(n+': non presente nel catalogo corrente.','warning');continue;}await install([n]);}catch(e){log(n+': '+errText(e),'warning');}}});};
$('dependencies-export').onclick=()=>exclusive('Esportazione dipendenze…',async()=>{await refreshPackages();download(JSON.stringify({format:'Lab_R-packages',engine:VERSION,r:$('version').textContent,packages:cleanVersions(installed.filter(p=>!basePackages.has(p.name)))},null,2),'packages.json','application/json');});$('dependencies-import').onclick=()=>$('dependencies-picker').click();$('dependencies-picker').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>131072)throw Error('Manifesto troppo grande.');const d=JSON.parse(await f.text());if(d.format!=='Lab_R-packages'||!Array.isArray(d.packages))throw Error('Manifesto dipendenze non valido.');const names=checkedPackages(d.packages.map(p=>p.name));if(!confirm('Installare le versioni attualmente disponibili? Il manifesto non esegue codice.'))return;exclusive('Ripristino dipendenze…',async()=>{await install(names);for(const p of d.packages){const v=installed.find(x=>x.name===p.name)?.version;if(v!==p.version)log(`${p.name}: richiesta ${boundedText(p.version,100)}, disponibile ${v??'non installata'}`,'warning');}});}catch(e){status(errText(e),true);}};
// Optional library cache; explicit mount and flush, no automatic package code loading.
const LIBRARY_CACHE='/lab-r-library-v060';let libraryCacheActive=false;
function dedicatedOrigin(){return location.protocol==='https:'&&!(location.hostname.endsWith('.github.io')&&location.pathname.split('/').filter(Boolean).length>0&&!/^\/index\.html$/.test(location.pathname));}
function deleteLibraryCacheDB(){if(!dedicatedOrigin())return Promise.resolve();return new Promise((resolve,reject)=>{let req;try{req=indexedDB.deleteDatabase(LIBRARY_CACHE);}catch(e){reject(e);return;}const timer=setTimeout(()=>reject(Error('Cache libreria non cancellata: chiudi tutte le schede e cancella i dati del sito.')),8000);req.onsuccess=()=>{clearTimeout(timer);resolve();};req.onerror=()=>{clearTimeout(timer);reject(req.error);};});}
// IDBFS keeps a browser connection open until the worker exits. During an R
// session, sync an empty mount to erase stored files. Full session purge also
// deletes the database after terminating the worker.
async function mountLibraryCache() {
  await r.evalRVoid(`if (!base::dir.exists(${rQuote(LIBRARY_CACHE)}) && !base::dir.create(${rQuote(LIBRARY_CACHE)})) base::stop('Impossibile preparare la cache.')`);
  await r.FS.mount('IDBFS',{},LIBRARY_CACHE);
}
$('library-cache-open').onclick=()=>exclusive('Montaggio libreria locale…',async()=>{
  if (!dedicatedOrigin() || sessionOnly) throw Error('La cache richiede HTTPS, origine dedicata e salvataggio attivo.');
  if (libraryCacheActive) return;
  if (!confirm('Ripristinare la libreria locale fidata? I pacchetti sono codice eseguibile; non usare cache di origine sconosciuta.')) return;
  if (typeof r.FS.mount!=='function' || typeof r.FS.syncfs!=='function' || typeof r.FS.unmount!=='function')
    throw Error('API filesystem persistente non disponibile.');
  await mountLibraryCache();
  try {
    await r.FS.syncfs(true);
    await r.evalRVoid(`base::.libPaths(c(${rQuote(LIBRARY_CACHE)},base::.libPaths()))`);
    libraryCacheActive=true;
    await refreshPackages(true);
  } catch (error) {
    await r.evalRVoid(`base::.libPaths(setdiff(base::.libPaths(),${rQuote(LIBRARY_CACHE)}))`);
    await r.FS.unmount(LIBRARY_CACHE);
    libraryCacheActive=false;
    $('library-cache-status').textContent='Cache disattivata dopo il mancato ripristino.';
    throw error;
  }
  $('library-cache-status').textContent='Cache montata. Installa dal Package Manager e scegli Salva cache.';
});
$('library-cache-save').onclick=()=>exclusive('Sincronizzazione cache pacchetti…',async()=>{if(!libraryCacheActive||sessionOnly)throw Error('Cache non attiva o salvataggio sospeso.');const max=ide.profile==='lite'?64*1048576:ide.profile==='standard'?160*1048576:256*1048576;const size=await r.evalRNumber(`base::local({p<-base::list.files(${rQuote(LIBRARY_CACHE)},recursive=TRUE,all.files=TRUE,full.names=TRUE); if(length(p)>60000) stop('Troppi file cache'); z<-base::Sys.readlink(p); if(any(!is.na(z)&nzchar(z))) stop('Link simbolici nella cache'); sum(base::file.info(p)$size,na.rm=TRUE)})`);checkedSize(size,max);await r.FS.syncfs(false);$('library-cache-status').textContent='Cache sincronizzata ('+formatSize(size)+'). Versioni non garantite per il futuro.';});
$('library-cache-clear').onclick=()=>fileOperation('Cancellazione cache libreria…',async()=>{
  if (!dedicatedOrigin()) throw Error('Cache non abilitabile in questa origine.');
  if (!confirm('Eliminare i pacchetti conservati nella cache?')) return;
  if (!ready) {
    await deleteLibraryCacheDB();
  } else {
    const active=libraryCacheActive;
    if (!active) await mountLibraryCache();
    try {
      // A fresh mount is already empty; syncing it removes remote files.
      if (active) {
        await r.evalRVoid(`base::local({
          files <- list.files(${rQuote(LIBRARY_CACHE)}, all.files=TRUE, no..=TRUE, full.names=TRUE)
          if (length(files) && unlink(files,recursive=TRUE) != 0L) stop('Cancellazione incompleta.')
        }, envir=new.env(parent=baseenv()))`);
      }
      await r.FS.syncfs(false);
      await r.evalRVoid(`base::.libPaths(setdiff(base::.libPaths(),${rQuote(LIBRARY_CACHE)}))`);
    } catch (error) {
      if (!active) await r.FS.unmount(LIBRARY_CACHE);
      $('library-cache-status').textContent='Svuotamento non confermato. Riprova oppure cancella i dati del sito.';
      throw error;
    }
    await r.FS.unmount(LIBRARY_CACHE);
    libraryCacheActive=false;
    $('library-cache-status').textContent='Cache svuotata e disattivata.';
    await refreshPackages(true);
  }
  $('library-cache-status').textContent='Cache svuotata e disattivata. Puoi riaprirla in questa sessione.';
});
$('plot-to-file').onclick=()=>fileOperation('Salvataggio grafico PNG…',async()=>{const canvas=plots[plotIndex];if(!canvas)throw Error('Nessun grafico selezionato.');const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('Esportazione grafico non riuscita.');const path=`grafico-${Date.now()}.png`;await putLocalFile(path,new Uint8Array(await blob.arrayBuffer()));await persistFiles();await refreshFiles();});
// R applies filters and ordering to the full object, then sends one bounded page.
let viewerRows=[],viewerHead=[],viewerData=null,viewerOptions={page:0,columnPage:0,sort:0,ascending:true,query:''};
function queryViewer(changes){
  if(!ready||busy||notebookRunning)return;
  const previous={...viewerOptions};
  exclusive('Lettura dati…',async()=>{
    viewerOptions={...viewerOptions,...changes};
    try{await loadDataPage();}catch(e){viewerOptions=previous;throw e;}
  });
}
function drawViewer(){
  if(!viewerData)return;
  const table=document.createElement('table'),header=table.createTHead().insertRow();
  viewerHead.forEach((label,i)=>{
    const th=document.createElement('th'),column=viewerData.columnPage*30+i+1;
    th.scope='col';if(column===viewerOptions.sort)th.setAttribute('aria-sort',viewerOptions.ascending?'ascending':'descending');
    th.append(button(label,()=>queryViewer({sort:column,ascending:column===viewerOptions.sort?!viewerOptions.ascending:true,page:0})));
    const info=document.createElement('small');info.textContent=viewerData.types[i]+' · NA '+viewerData.missing[i];th.append(info);header.append(th);
  });
  const body=table.createTBody();for(const row of viewerRows){const tr=body.insertRow();for(const cell of row)tr.insertCell().textContent=cell;}
  $('viewer-content').replaceChildren(table);
  const {total,columns,filtered,page,columnPage}=viewerData;
  $('viewer-info').textContent=`${filtered} / ${total} righe · pagina ${page+1} / ${Math.max(1,Math.ceil(filtered/100))} · colonne ${columns?columnPage*30+1:0}–${columnPage*30+viewerHead.length} / ${columns}. Filtri e ordinamento sull’intero oggetto; celle visualizzate fino a 500 caratteri. NA calcolati prima del filtro.`;
  for(const [id,unavailable] of [['viewer-prev',page===0],['viewer-next',(page+1)*100>=filtered],['viewer-columns-prev',columnPage===0],['viewer-columns-next',(columnPage+1)*30>=columns]]) {
    $(id).dataset.unavailable=String(unavailable);$(id).disabled=unavailable||busy||!ready;
  }
}
$('viewer-apply').onclick=()=>queryViewer({query:$('viewer-filter').value,page:0});
$('viewer-filter').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('viewer-apply').click();}};
$('viewer-prev').onclick=()=>queryViewer({page:Math.max(0,viewerOptions.page-1)});
$('viewer-next').onclick=()=>queryViewer({page:viewerOptions.page+1});
$('viewer-columns-prev').onclick=()=>queryViewer({columnPage:Math.max(0,viewerOptions.columnPage-1)});
$('viewer-columns-next').onclick=()=>queryViewer({columnPage:viewerOptions.columnPage+1});
$('viewer-csv').onclick=()=>download(csvExport([viewerHead,...viewerRows]),'pagina.csv','text/csv;charset=utf-8');
$('viewer-stats').onclick=()=>execute(`summary(base::get(${rQuote(viewerName)},envir=.GlobalEnv))`);
$('viewer-export').onclick=()=>exclusive('Esportazione dati filtrati…',async()=>{
  const file=await r.evalRString("base::tempfile(fileext='.csv')");
  try {
    await r.evalRVoid(dataExportExpression(viewerName,viewerOptions,file));
    checkedSize(await r.evalRNumber('base::as.numeric(base::file.info('+rQuote(file)+')$size)'));
    download(new Uint8Array(await r.FS.readFile(file)),'dati.csv','text/csv;charset=utf-8');
  }finally{await r.evalRVoid('base::unlink('+rQuote(file)+')');}
});
// Notebook cells are plain text and trusted explicit R execution. No arbitrary HTML or JS.
function renderMarkup(host,source){const parsed=new DOMParser().parseFromString('<div xmlns="http://www.w3.org/1999/xhtml">'+markdownMarkup(source)+'</div>','application/xml');const tags=new Set(['p','h2','h3','h4','strong','code','math','mrow','mi','mn','mo','mtext','mspace','mfrac','msqrt','msub','msup','msubsup','mover']);const fragment=document.createDocumentFragment();function copy(n,parent){if(n.nodeType===3){parent.append(document.createTextNode(n.textContent));return;}if(n.nodeType!==1||!tags.has(n.localName))return;const el=n.namespaceURI==='http://www.w3.org/1998/Math/MathML'?document.createElementNS(n.namespaceURI,n.localName):document.createElement(n.localName);if(n.localName==='mspace')el.setAttribute('width','0.2em');if(n.localName==='p'&&n.getAttribute('class')==='formula')el.className='formula';for(const c of n.childNodes)copy(c,el);parent.append(el);}if(parsed.querySelector('parsererror')){host.textContent=source;return;}for(const n of parsed.documentElement.childNodes)copy(n,fragment);host.replaceChildren(fragment);}
function notebookEditButton(label,action,accessibleName) {
  const control=button(label,action,false);
  control.dataset.notebookEdit='';
  control.disabled=notebookStructureLocked();
  control.setAttribute('aria-label',accessibleName);
  return control;
}
function renderNotebook(){const host=$('notebook-cells');host.replaceChildren();ide.cells.forEach((cell,i)=>{const article=document.createElement('article');article.className='notebook-cell';const h=document.createElement('div');h.className='cell-head';const strong=document.createElement('strong');strong.textContent=`${String(i+1).padStart(2,'0')} / ${cell.type==='r'?'Codice R':'Testo / Markdown e LaTeX'}`;h.append(strong);if(cell.type==='r')h.append(button('▶ Esegui',()=>runCell(i)));for(const [label,delta] of [['↑',-1],['↓',1]])h.append(notebookEditButton(label,()=>{if(notebookStructureLocked())return;const j=i+delta;if(j<0||j>=ide.cells.length)return;[ide.cells[i],ide.cells[j]]=[ide.cells[j],ide.cells[i]];for(const c of ide.cells)if(c.type==='r')c.stale=true;renderNotebook();saveIde();},label==='↑'?'Sposta cella in alto':'Sposta cella in basso'));h.append(notebookEditButton('Elimina',()=>{if(notebookStructureLocked())return;if(confirm('Eliminare la cella?')){ide.cells.splice(i,1);for(const c of ide.cells.slice(i))if(c.type==='r')c.stale=true;renderNotebook();saveIde();}},'Elimina cella'));const ta=document.createElement('textarea');ta.value=cell.source;ta.rows=cell.type==='r'?5:4;ta.maxLength=50000;ta.spellcheck=cell.type!=='r';ta.setAttribute('aria-label',`Cella ${i+1}`);ta.oninput=()=>{cell.source=ta.value;for(const following of ide.cells.slice(i))if(following.type==='r')following.stale=true;const note=article.querySelector('.cell-stale');if(note)note.textContent='Risultati da aggiornare: codice o celle precedenti modificati.';for(const [j,row] of Array.from(host.children).entries()){const status=row.querySelector('.cell-stale');if(status&&ide.cells[j]?.stale)status.textContent='Risultati da aggiornare: codice o celle precedenti modificati.';}saveIde();};article.append(h,ta);if(cell.type==='text'){const preview=document.createElement('div');preview.className='notebook-preview';renderMarkup(preview,cell.source);article.append(preview);ta.addEventListener('input',()=>renderMarkup(preview,ta.value));}if(cell.type==='r'){const printed=document.createElement('pre');printed.className='print-code';printed.textContent=cell.source;ta.addEventListener('input',()=>printed.textContent=ta.value);article.append(printed);const out=document.createElement('pre');out.className='cell-output';out.textContent=cell.output||'Non eseguita';const note=document.createElement('p');note.className='cell-stale';note.textContent=cell.stale?'Risultati da aggiornare: codice o celle precedenti modificati.':'';article.append(note,out);const figures=document.createElement('div');figures.className='cell-figures';for(const [j,src] of (cell.images??[]).entries()){const figure=document.createElement('figure'),image=document.createElement('img'),caption=document.createElement('figcaption');image.src=src;image.alt='Figura '+(i+1)+'.'+(j+1);caption.textContent=image.alt;figure.append(image,caption);figures.append(figure);}article.append(figures);}host.append(article);});ui();}
function addCell(type){if(notebookStructureLocked())return;try{ide=cleanIde({...ide,cells:[...ide.cells,{type,source:type==='r'?'# Scrivi codice R\n':'# Titolo\n',output:''}]});renderNotebook();saveIde();}catch(e){status(errText(e),true);}}
$('add-text-cell').onclick=()=>addCell('text');
$('add-r-cell').onclick=()=>addCell('r');
async function runCell(i,sequence=false) {
  if (!ready || busy || purging || starting || projectChanging || (notebookRunning && !sequence)) return false;
  const cell=ide.cells[i];
  if (!cell || cell.type!=='r') return false;
  if (!cell.source.trim()) return true;
  let text='',ok=false,figures=[];
  const code=cell.source;
  await execute(code,{stay:true,notebook:sequence,onResult:(s,success,images=[])=>{text=s;ok=success;figures=images;}});
  if (purging) return false;
  if (cell.source===code && ide.cells.includes(cell)) {cell.output=boundedText(text,12000);cell.stale=false;let used=ide.cells.filter(c=>c!==cell).reduce((n,c)=>n+(c.images??[]).reduce((m,x)=>m+x.length,0),0);cell.images=figures.filter(src=>{if(used+src.length>MAX_NOTEBOOK_IMAGES){log('Limite figure notebook raggiunto: esporta le figure dal pannello Grafici.','warning');return false;}used+=src.length;return true;});for(const following of ide.cells.slice(ide.cells.indexOf(cell)+1))if(following.type==='r')following.stale=true;}
  renderNotebook();
  saveIde();
  return ok;
}
async function runNotebook() {
  if (!ready || notebookStructureLocked()) return;
  notebookRunning=true;
  ui();
  // The run owns its original sequence; structural edits stay disabled until
  // every awaited cell finishes, including the gaps between executions.
  const sequence=ide.cells.filter(cell=>cell.type==='r');
  try {
    for (const cell of sequence) {
      if (!await runCell(ide.cells.indexOf(cell),true)) break;
    }
  } finally {
    notebookRunning=false;
    ui();
  }
}
$('run-notebook').onclick=runNotebook;
$('save-notebook').onclick=()=>fileOperation('Salvataggio notebook…',async()=>{if((await fileEntries()).some(([path])=>path===IDE_FILE)&&!confirm('Sovrascrivere '+IDE_FILE+' con il notebook?'))return;await putLocalFile(IDE_FILE,enc.encode(JSON.stringify(cleanIde(ide))));await persistFiles();await refreshFiles();});$('notebook-html').onclick=()=>download(notebookHTML(ide.title,ide.cells),'notebook.html','text/html;charset=utf-8');$('notebook-r').onclick=()=>download(ide.cells.filter(c=>c.type==='r').map(c=>c.source).join('\n\n'),'notebook.R','text/plain;charset=utf-8');$('print-notebook').onclick=()=>{showTab('notebook');window.print();};
const exercises={descriptive:{text:'Statistica descrittiva. Calcola media, deviazione standard e istogramma di x. Salva la media in m.',code:'x <- c(12, 15, 18, 21, 24)\n# Completa qui\n',test:'exists("m") && isTRUE(all.equal(m, 18))'},regression:{text:'Stima la regressione lineare mpg ~ wt su mtcars. Conserva il modello in fit e interpreta il coefficiente.',code:'data(mtcars)\n# fit <- ...\n',test:'exists("fit") && inherits(fit, "lm") && isTRUE(all.equal(unname(coef(fit)[2]), unname(coef(lm(mpg ~ wt, data=mtcars))[2])))'},custom:{text:'',code:'',test:''}};
function loadExercise(key){const x=exercises[key]??exercises.custom;$('exercise-text').value=x.text;$('exercise-code').value=x.code;$('exercise-test').value=x.test;$('exercise-result').textContent='';}
function exerciseSnapshot(){return {format:'Lab_R-exercise',version:1,text:$('exercise-text').value.slice(0,12000),code:checkScript($('exercise-code').value.slice(0,50000)),test:checkScript($('exercise-test').value.slice(0,10000))};}
$('exercise-select').onchange=e=>loadExercise(e.target.value);$('exercise-start').onclick=()=>openTab($('exercise-code').value,'esercizio.R');$('exercise-check').onclick=()=>{const t=$('exercise-test').value;if(!t.trim())return;if(!confirm('Eseguire il test R? Usa solo esercizi fidati.'))return;exclusive('Autovalutazione locale…',async()=>{const result=await r.evalRString(`base::tryCatch(if(base::isTRUE(base::eval(base::parse(text=${rQuote(t)}),envir=.GlobalEnv))) 'PASS — criterio soddisfatto' else 'Rivedi il criterio',error=function(e) paste('Errore:',conditionMessage(e)))`);$('exercise-result').textContent=boundedText(result,4000);});};$('exercise-export').onclick=()=>download(JSON.stringify(exerciseSnapshot(),null,2),'esercizio.json','application/json');$('exercise-import').onclick=()=>$('exercise-picker').click();$('exercise-picker').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>262144)throw Error('Esercizio troppo grande.');const x=JSON.parse(await f.text());if(x.format!=='Lab_R-exercise'||x.version!==1||typeof x.text!=='string'||x.text.length>12000||typeof x.code!=='string'||x.code.length>50000||typeof x.test!=='string'||x.test.length>10000)throw Error('Esercizio non valido.');$('exercise-select').value='custom';$('exercise-text').value=x.text;$('exercise-code').value=checkScript(x.code);$('exercise-test').value=checkScript(x.test);$('exercise-result').textContent='Esercizio caricato, nessun codice eseguito.';}catch(e){status(errText(e),true);}};
function invalidateRepro(){$('repro-output').textContent='';}
async function reproManifest(files,metadata){
  const hashes=[];
  for(const [path,bytes] of files)hashes.push({path,bytes:bytes.length,sha256:await hashBytes(bytes)});
  const scripts=[];
  for(const tab of metadata.tabs)scripts.push({name:tab.name,sha256:await hashBytes(enc.encode(tab.code))});
  let session=null,seed=null;
  if(ready){
    session=await r.evalRString("paste(capture.output(utils::sessionInfo()),collapse='\\n')");
    seed=await r.evalRString("if(exists('.Random.seed',envir=.GlobalEnv,inherits=FALSE)) paste(utils::head(get('.Random.seed',envir=.GlobalEnv),10000),collapse=',') else ''");
  }
  return {format:'Lab_R-repro',version:1,created:new Date().toISOString(),project:metadata.title,engine:VERSION,
    r:ready?$('version').textContent:null,packages:cleanVersions(installed),requestedPackages:[...restoredPackages],
    sessionInfo:session,randomSeed:seed,files:hashes,scripts,notes:'Versioni rilevate al momento della generazione; seed corrente.'};
}
async function buildRepro(action='show'){
  rememberTab();const files=await snapshotFiles();
  const target='lab-r-repro.json';
  if(action==='save'){
    if(files.has(target)&&!confirm('Sovrascrivere '+target+' con il nuovo manifesto?'))return;
    files.delete(target);
  }
  const result=await reproManifest(files,cleanIde(ide)),text=JSON.stringify(result,null,2);
  if(action==='save'){await putLocalFile(target,enc.encode(text));await persistFiles();await refreshFiles();}
  $('repro-output').textContent=text;
  if(action==='download')download(text,target,'application/json');
}
$('repro-build').onclick=()=>fileOperation('Calcolo SHA-256 e sessionInfo…',()=>buildRepro());
$('repro-save').onclick=()=>fileOperation('Salvataggio manifesto…',()=>buildRepro('save'));
$('repro-download').onclick=()=>fileOperation('Preparazione manifesto…',()=>buildRepro('download'));

// Workspace navigation and presentation; all user text stays in textContent.
let commandMode='commands',commandReturn=null;
const commands=[
  ['Esegui script','run-all'],['Esegui riga o selezione','run-selection'],['Nuovo script','new-script'],
  ['Apri script','open-script'],['Scarica script','save-script'],['Carica file e dati','import-files'],
  ['Backup progetto ZIP','project-backup'],['Verifica sintassi','syntax-check'],['Completa codice','complete-code'],
  ['Vai a riga','go-line'],['Cerca negli script','search-scripts'],['Crea checkpoint','checkpoint'],
  ['Editor a schermo intero','focus-editor'],['Risultati a schermo intero','focus-results'],
  ['Dati e oggetti','tab-env'],['Grafici','tab-plots'],['File','tab-files'],['Notebook','tab-notebook'],
  ['Pacchetti','tab-packages'],['Riproducibilità','tab-repro'],['Documentazione R','tab-help'],
];
function openCommands(mode='commands'){
  if(purging)return;
  commandMode=mode;commandReturn=document.activeElement;
  $('command-title').textContent=mode==='scripts'?'Cerca negli script aperti':'Comandi';
  $('command-query').placeholder=mode==='scripts'?'Testo da cercare…':'Cerca un comando…';
  $('command-query').value='';$('command-dialog').showModal();renderCommands();$('command-query').focus();
}
function closeCommands(){ $('command-dialog').close();commandReturn?.focus?.(); }
function renderCommands(){
  const host=$('command-results'),q=$('command-query').value;host.replaceChildren();
  if(commandMode==='scripts') {
    try{rememberTab();}catch(e){empty(host,errText(e));return;}
    const results=searchScripts(ide.tabs,q);
    for(const result of results)resource(host,`${result.name}:${result.line}`,result.text,[button('Apri',()=>{
      closeCommands();activateScript(result.name);$('quick-editor').click();editor.setSelectionRange(result.start,result.end);scrollEditorLine(result.line);cursor();
    },false)]);
    if(!results.length)empty(host,q?'Nessuna corrispondenza negli script aperti.':'Cerca nelle bozze di tutti gli script aperti.');
  } else {
    for(const [label,id] of commands.filter(([label])=>label.toLocaleLowerCase().includes(q.toLocaleLowerCase()))) {
      const target=$(id),control=button(label,()=>{closeCommands();target.click();},false);
      control.disabled=target.disabled;host.append(control);
    }
    if(!host.children.length)empty(host,'Nessun comando corrispondente.');
  }
}
document.addEventListener('click',e=>{for(const menu of document.querySelectorAll('details.tool-menu[open]')){if(!menu.contains(e.target)||e.target.closest('button'))menu.open=false;}});
$('command-open').onclick=()=>openCommands();$('search-scripts').onclick=()=>openCommands('scripts');
$('command-close').onclick=closeCommands;$('command-query').oninput=renderCommands;
$('command-query').onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();$('command-results').querySelector('button:not(:disabled)')?.focus();}if(e.key==='Enter'){e.preventDefault();$('command-results').querySelector('button:not(:disabled)')?.click();}};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!$('command-dialog').open)openCommands();}});
function scrollEditorLine(line){editor.scrollTop=Math.max(0,(line-4)*(parseFloat(getComputedStyle(editor).lineHeight)||24));syncScroll();}
function selectEditorLine(line){const lines=editor.value.split('\n'),n=Math.max(1,Math.min(lines.length,line));const start=lines.slice(0,n-1).reduce((sum,text)=>sum+text.length+1,0);editor.focus();editor.setSelectionRange(start,start+lines[n-1].length);scrollEditorLine(n);cursor();}
$('go-line').onclick=()=>{const value=prompt('Numero di riga');if(value!==null&&/^\d+$/.test(value.trim()))selectEditorLine(Number(value));};
$('expand-plot').onclick=()=>{
  const canvas=plots[plotIndex];if(!canvas)return;
  const img=document.createElement('img');img.src=canvas.toDataURL('image/png');img.alt='Grafico R '+(plotIndex+1);
  $('plot-large').replaceChildren(img);$('plot-size').textContent=`${canvas.width} × ${canvas.height} pixel · dimensioni originali disponibili nel PNG`;
  $('plot-dialog').showModal();
};
$('plot-dialog-close').onclick=()=>$('plot-dialog').close();
$('plot-dialog').addEventListener('close',()=>{$('plot-large').replaceChildren();});
function applySplit(){
  document.body.style.setProperty('--editor-share',ide.split+'fr');
  document.body.style.setProperty('--results-share',(100-ide.split)+'fr');
  $('workspace-divider').setAttribute('aria-valuenow',String(ide.split));
}
const divider=$('workspace-divider');let dragging=false;
function moveDivider(event){
  if(!dragging)return;
  const rect=document.querySelector('.workbench-grid').getBoundingClientRect();
  const width=document.querySelector('.explorer-panel').getBoundingClientRect().width;
  ide.split=Math.max(30,Math.min(70,Math.round((event.clientX-rect.left-width)/(rect.width-width-10)*100)));applySplit();
}
divider.addEventListener('pointerdown',e=>{if(purging||projectChanging)return;dragging=true;divider.setPointerCapture(e.pointerId);moveDivider(e);});
divider.addEventListener('pointermove',moveDivider);
for(const type of ['pointerup','pointercancel','lostpointercapture'])divider.addEventListener(type,()=>{if(dragging){dragging=false;saveIde();}});
divider.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||purging)return;e.preventDefault();ide.split=e.key==='Home'?30:e.key==='End'?70:Math.max(30,Math.min(70,ide.split+(e.key==='ArrowLeft'?-2:2)));applySplit();saveIde();});

init().catch(e=>{status('Avvio interfaccia non riuscito: '+boundedText(errText(e)),true);});
