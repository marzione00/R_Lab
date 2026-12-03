// Pure helpers: no remote services, no DOM, no evaluation of user-supplied JavaScript.
export const ROOT = '/lab-r';
export const VERSION = '0.6.0';
export const BASE = new URL('../vendor/webr/', import.meta.url).href;
export const MAX_FILE = 32 * 1024 * 1024;
export const MAX_PROJECT = 96 * 1024 * 1024;
export const EXAMPLES = {
  'Statistica descrittiva': '# Statistica descrittiva\nset.seed(42)\nx <- rnorm(100, mean = 20, sd = 4)\nsummary(x)\nsd(x)\nhist(x, col = "steelblue", main = "Distribuzione di x", xlab = "x")\n',
  'Regressione lineare': '# Regressione lineare\nmodello <- lm(mpg ~ wt, data = mtcars)\nsummary(modello)\nplot(mtcars$wt, mtcars$mpg, pch = 19, col = "steelblue")\nabline(modello, col = "firebrick", lwd = 2)\n',
  'Importazione CSV': '# Prima importa campione.csv dal tablet\ndati <- read.csv("campione.csv")\nhead(dati)\nsummary(dati)\n',
  'ggplot2': '# Pacchetto aggiuntivo (richiede Internet)\ninstall.packages("ggplot2")\nlibrary(ggplot2)\nggplot(mtcars, aes(wt, mpg)) +\n  geom_point() + geom_smooth(method = "lm") + theme_minimal()\n',
  'Excel / readxl': '# Prima importa il file campione.xlsx\ninstall.packages("readxl")\nlibrary(readxl)\ndati <- read_excel("campione.xlsx")\nhead(dati)\nsummary(dati)\n',
};
export function rQuote(s) { return '"' + String(s).replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,'\\n').replace(/\r/g,'\\r').replace(/\t/g,'\\t').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,c=>'\\x'+c.charCodeAt(0).toString(16).padStart(2,'0')) + '"'; }
export function validPath(path) {
  return typeof path === 'string' && path.length>0 && path.length<=512 && !path.includes('\\') && !/[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/.test(path) && !path.includes(':') && path.split('/').every(p=>p && p!=='.' && p!=='..' && p.length<=200 && p===p.normalize('NFC') && !/[. ]$/.test(p) && !/[<>"|?*]/.test(p) && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p));
}
export function safeFilename(name) { return validPath(name) && !name.includes('/') && !['.lab-r-manifest.json','.lab-r-workspace.rdata'].includes(name.toLowerCase()); }
export function scriptName(value) {
  const name=String(value).trim();
  const path=/\.r$/i.test(name)?name:name+'.R';
  if(!validPath(name) || !name.split('/').every(safeFilename) || !validPath(path)) throw Error('Percorso script non valido.');
  return path;
}
export function packageNames(s) {const list=[...new Set(String(s).split(/[,\s]+/).filter(Boolean))];if(!list.length||list.length>50||list.some(p=>! /^[A-Za-z][A-Za-z0-9.]*$/.test(p)||p.length>100))throw new Error('Inserisci nomi validi di pacchetti R, separati da virgola.');return list;}
export function selectedCode(value,start,end){ if(start!==end)return value.slice(start,end);const a=start===0?0:value.lastIndexOf('\n',start-1)+1;let b=value.indexOf('\n',start);if(b<0)b=value.length;return value.slice(a,b); }
export function tokenize(code){const out=[];const re=/(#[^\n]*|"(?:\\[\s\S]|[^"\\])*"?|'(?:\\[\s\S]|[^'\\])*'?|`(?:\\[\s\S]|[^`\\])*`?|\b(?:0x[0-9a-fA-F]+|(?:\d+(?:\.\d*)?)(?:[eE][+-]?\d+)?L?)\b|\b(?:if|else|for|while|repeat|function|in|next|break|TRUE|FALSE|NULL|NA(?:_integer_|_real_|_complex_|_character_)?|NaN|Inf)\b|[A-Za-z.][A-Za-z0-9._]*(?=\s*\()|%[^%\n]*%|<<-|<-|->>|->|\|>|:::{0,1}|==|!=|<=|>=|&&|\|\||[+*/^~$=<>!&|:-])/g;let pos=0;for(const m of code.matchAll(re)){if(m.index>pos)out.push(['',code.slice(pos,m.index)]);const s=m[0];const cls=s[0]==='#'?'comment':/^['"`]/.test(s)?'string':/^\d/.test(s)?'number':/^(if|else|for|while|repeat|function|in|next|break|TRUE|FALSE|NULL|NA(?:_integer_|_real_|_complex_|_character_)?|NaN|Inf)$/.test(s)?'keyword':/^[A-Za-z.]/.test(s)?'function':'operator';out.push([cls,s]);pos=m.index+s.length;}if(pos<code.length)out.push(['',code.slice(pos)]);return out;}
