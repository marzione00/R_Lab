// Defensive UI limits. These do not sandbox arbitrary R / Wasm code.
import {MAX_FILE,MAX_PROJECT,validPath,safeFilename} from './core.mjs';
export const MAX_SCRIPT=200_000, MAX_ENTRIES=1000, MAX_PACKAGES=500, MAX_MANIFEST=65536;
export const MAX_OUTPUT=500_000, MAX_OUTPUT_ITEM=16_000, MAX_LOG_ROWS=500;
export const MAX_PIXELS=4_000_000, MAX_PLOT_PIXELS=12_000_000, MAX_PLOTS=20;
export const WARN_MS=60_000;
export const MANIFEST='.lab-r-manifest.json', WORKSPACE='.lab-r-workspace.RData';
const decoder=new TextDecoder('utf-8',{fatal:true});
export function checkScript(s){if(typeof s!=='string'||s.length>MAX_SCRIPT||s.includes('\0'))throw new Error('Script non valido o oltre 200.000 caratteri.');return s;}
export function decodeScript(bytes){if(bytes.length>MAX_SCRIPT*4)throw new Error('Script troppo grande.');return checkScript(decoder.decode(bytes));}
export function validPackage(p){return typeof p==='string'&&p.length<=100&&/^[A-Za-z][A-Za-z0-9.]*$/.test(p);}
export function checkedPackages(list){if(!Array.isArray(list)||list.length>MAX_PACKAGES||list.some(p=>!validPackage(p)))throw new Error('Elenco pacchetti non valido.');return [...new Set(list)];}
export function reservedPath(path){return path.split('/').some(s=>s.toLowerCase()===MANIFEST.toLowerCase()||s.toLowerCase()===WORKSPACE.toLowerCase());}
export function userPath(path){return validPath(path)&&!reservedPath(path);}
export function checkedSize(size,max=MAX_FILE){if(!Number.isSafeInteger(size)||size<0||size>max)throw new Error('Dimensione file non valida o oltre il limite.');return size;}
export function checkedTree(paths){if(paths.length>MAX_ENTRIES)throw new Error('Troppi file.');const seen=new Set(),dirs=new Set();for(const path of paths){if(!validPath(path))throw new Error('Percorso non valido.');const key=path.normalize('NFC').toLowerCase();if(seen.has(key)||dirs.has(key))throw new Error('Percorsi duplicati o in conflitto.');const parts=key.split('/');for(let i=1;i<parts.length;i++){const p=parts.slice(0,i).join('/');if(seen.has(p))throw new Error('Conflitto tra file e cartella.');dirs.add(p);}seen.add(key);}}
export function checkLocalFiles(entries){if(!Array.isArray(entries)||entries.length>MAX_ENTRIES)throw new Error('Archivio locale non valido.');let total=0;const files=new Map();const paths=[];for(const entry of entries){if(!Array.isArray(entry)||entry.length!==2)throw new Error('Voce locale non valida.');const [path,bytes]=entry;if(!userPath(path)||!(bytes instanceof Uint8Array))throw new Error('File locale non valido.');total+=checkedSize(bytes.byteLength);if(total>MAX_PROJECT)throw new Error('Archivio locale troppo grande.');paths.push(path);files.set(path,bytes);}checkedTree(paths);return files;}
export function checkedState(state){if(!state||typeof state!=='object'||Array.isArray(state)||!userPath(state.name))throw new Error('Stato locale non valido.');return {name:state.name,code:checkScript(state.code),packages:checkedPackages(state.packages??[])};}
export function checkProject(entries){const raw=entries.get(MANIFEST);if(!(raw instanceof Uint8Array)||raw.length>MAX_MANIFEST)throw new Error('Manifesto assente o troppo grande.');let m;try{m=JSON.parse(decoder.decode(raw));}catch{throw new Error('Manifesto non valido.');}if(!m||typeof m!=='object'||m.format!=='Lab_R'||m.version!==1||!userPath(m.activeScript)||! /\.r$/i.test(m.activeScript)||!entries.has(m.activeScript))throw new Error('Manifesto progetto non valido.');const packages=checkedPackages(m.packages);const code=decodeScript(entries.get(m.activeScript));const files=checkLocalFiles([...entries].filter(([p])=>p!==MANIFEST&&p!==WORKSPACE));let metadata;
 if(Object.hasOwn(m,'ideFile')){
   if(!userPath(m.ideFile)||!/^lab-r-notebook(?:-[1-9][0-9]*)?\.json$/.test(m.ideFile)||!files.has(m.ideFile))throw Error('Metadati IDE mancanti o non validi.');
   metadata=files.get(m.ideFile);
   files.delete(m.ideFile);
 }
 return {activeScript:m.activeScript,code,packages,files,metadata,workspace:entries.get(WORKSPACE)};}
// All previews are plain text; do not decode user-provided HTML, SVG or compressed images into DOM.
export function textPreview(path,bytes){const ext=path.split('.').at(-1).toLowerCase();if(!['csv','tsv','txt','r','json','md','log','xml','yaml','yml','html','htm','svg','tex','sql','js','css','ini'].includes(ext))return null;return new TextDecoder().decode(bytes.subarray(0,16000))+(bytes.length>16000?'\n[Anteprima limitata ai primi 16.000 byte]':'');}
export function boundedText(s,max=MAX_OUTPUT_ITEM){s=String(s);return s.length>max?s.slice(0,max)+'\n[Output abbreviato]':s;}
export function plotAllowed(w,h){return Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w*h<=MAX_PIXELS;}
