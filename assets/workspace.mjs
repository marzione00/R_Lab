// Bounded, DOM-free helpers shared by the workbench and its regression tests.
import {rQuote} from './core.mjs';

export const PAGE_ROWS = 100, PAGE_COLUMNS = 30;
export const MAX_NOTEBOOK_IMAGES = 2 * 1024 * 1024;
export function cleanImages(images) {
  if (images === undefined) return [];
  if (!Array.isArray(images) || images.length > 4) throw Error('Massimo quattro figure per cella.');
  return images.map(image => {
    if (typeof image !== 'string' || image.length > 512 * 1024 || !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(image)) throw Error('Figura notebook non valida o troppo grande.');
    const header=atob(image.slice(22,70));
    const dimension=offset=>[0,1,2,3].reduce((n,i)=>n*256+header.charCodeAt(offset+i),0);
    const width=dimension(16),height=dimension(20);
    if(header.slice(12,16)!=='IHDR'||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>4096||height>4096||width*height>4000000)throw Error('Dimensioni figura notebook non valide.');
    return image;
  });
}
export function completionContext(code, position) {
  const before=code.slice(0,position), prefix=before.match(/[A-Za-z0-9._]*$/)?.[0]??'';
  const column=before.match(/([A-Za-z.][A-Za-z0-9._]*)\$[A-Za-z0-9._]*$/);
  const namespace=before.match(/([A-Za-z][A-Za-z0-9.]*)::[A-Za-z0-9._]*$/);
  // Only uncomplicated calls are resolved; arbitrary R expressions are never evaluated.
  const call=before.match(/(?:^|[^A-Za-z0-9._:])((?:[A-Za-z][A-Za-z0-9.]*::)?[A-Za-z.][A-Za-z0-9._]*)\([^()]*$/);
  return {prefix,start:position-prefix.length,kind:column?'column':namespace?'namespace':call?'argument':'word',target:column?.[1]??namespace?.[1]??call?.[1]??''};
}
export function completionExpression(context) {
  const q=rQuote(context.target);
  if(context.kind==='column') return `base::local({x<-base::get(${q},envir=.GlobalEnv,inherits=FALSE); base::as.character(base::names(x))})`;
  if(context.kind==='namespace') return `base::local({if(!(${q} %in% base::loadedNamespaces())) character() else base::getNamespaceExports(${q})})`;
  if(context.kind==='argument') {
    const parts=context.target.split('::');
    const fn=parts.length===2?`base::getExportedValue(${rQuote(parts[0])},${rQuote(parts[1])})`:`base::get(${q},envir=.GlobalEnv,mode='function')`;
    return `base::local({f<-${fn}; a<-base::names(base::formals(base::args(f))); base::paste0(a[a!='...'],' = ')})`;
  }
  return 'base::ls(envir=.GlobalEnv,all.names=FALSE)';
}
export function completionText(value,kind) {
  if(kind==='column'&&(!/^(?:[A-Za-z]|\.(?!\d))[A-Za-z0-9._]*$/.test(value)||/^(if|else|repeat|while|function|for|in|next|break|TRUE|FALSE|NULL|Inf|NaN|NA|NA_integer_|NA_real_|NA_complex_|NA_character_)$/.test(value))) return '`'+value.replaceAll('\\','\\\\').replaceAll('`','\\`')+'`';
  return value;
}
export function searchScripts(tabs,query,limit=100) {
  if(!query.trim())return [];
  const out=[],q=query.toLocaleLowerCase();
  for(const tab of tabs) {
    const lines=tab.code.split('\n');let offset=0;
    for(let i=0;i<lines.length;i++) {
      const column=lines[i].toLocaleLowerCase().indexOf(q);
      if(column>=0)out.push({name:tab.name,line:i+1,start:offset+column,end:offset+column+query.length,text:lines[i].slice(0,180)});
      if(out.length>=limit)return out;
      offset+=lines[i].length+1;
    }
  }
  return out;
}
function viewerOptions(options={}) {
  const integer=(value,fallback,max)=>Number.isInteger(value)&&value>=0&&value<=max?value:fallback;
  return {page:integer(options.page,0,10000000),columnPage:integer(options.columnPage,0,100000),sort:integer(options.sort,0,1000000),ascending:options.ascending!==false,query:String(options.query??'').slice(0,200)};
}
export function dataSelection(name,options={}) {
  const o=viewerOptions(options);
  return `x <- base::get(${rQuote(name)},envir=.GlobalEnv,inherits=FALSE)
    if (is.null(dim(x))) { if(!is.atomic(x)) stop('Oggetto non tabellare'); x<-data.frame(valore=x) }
    if(length(dim(x))!=2L) stop('Sono supportati vettori, matrici e data.frame')
    x<-as.data.frame(x); total<-nrow(x); columns<-ncol(x); ids<-seq_len(total)
    query<-${rQuote(o.query)}
    if(nzchar(query) && columns>0L) {
      keep<-rep(FALSE,total)
      for(j in seq_len(columns)) {
        z<-x[[j]]
        z<-if(is.atomic(z)&&is.null(dim(z))) as.character(z) else vapply(seq_len(total),function(i) paste(as.character(if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]),collapse=', '),character(1))
        keep<-keep | (!is.na(z) & grepl(tolower(query),tolower(z),fixed=TRUE))
      }
      ids<-ids[keep]
    }
    sortColumn<-${o.sort}L
    if(sortColumn>0L && sortColumn<=columns) {
      z<-x[[sortColumn]]
      if(!is.atomic(z)||!is.null(dim(z))) stop('Questa colonna non supporta l’ordinamento')
      ids<-ids[order(z[ids],decreasing=${o.ascending?'FALSE':'TRUE'},na.last=TRUE)]
    }`;
}
export function dataPageExpression(name,options={}) {
  const o=viewerOptions(options);
  return `base::local({${dataSelection(name,o)}
    page<-min(${o.page},max(0,ceiling(length(ids)/${PAGE_ROWS})-1))
    cp<-min(${o.columnPage},max(0,ceiling(columns/${PAGE_COLUMNS})-1))
    rr<-utils::head(ids[seq_along(ids)>page*${PAGE_ROWS}],${PAGE_ROWS})
    cc<-utils::head(seq_len(columns)[seq_len(columns)>cp*${PAGE_COLUMNS}],${PAGE_COLUMNS})
    types<-vapply(x[cc],function(z) paste(class(z),collapse='/'),character(1))
    missing<-vapply(x[cc],function(z) as.character(sum(is.na(z))),character(1))
    values<-lapply(x[rr,cc,drop=FALSE],function(z) vapply(seq_along(rr),function(i) {
      value<-if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]
      substr(paste(as.character(value),collapse=', '),1,500)
    },character(1)))
    c(as.character(c(length(rr),length(cc),total,columns,length(ids),page,cp)),names(x)[cc],types,missing,unlist(values,use.names=FALSE))
  })`;
}
export function parseDataPage(data) {
  if(!Array.isArray(data)||data.length<7)throw Error('Risposta tabellare non valida.');
  const [nr,nc,total,columns,filtered,page,columnPage]=data.slice(0,7).map(Number);
  if(![nr,nc,total,columns,filtered,page,columnPage].every(x=>Number.isSafeInteger(x)&&x>=0)||nr>PAGE_ROWS||nc>PAGE_COLUMNS||nr>filtered||filtered>total||nc>columns||data.length!==7+3*nc+nr*nc)throw Error('Dimensioni tabellari non valide.');
  const text=x=>String(x??'').slice(0,500);
  return {total,columns,filtered,page,columnPage,head:data.slice(7,7+nc).map(text),types:data.slice(7+nc,7+2*nc).map(text),missing:data.slice(7+2*nc,7+3*nc).map(text),rows:Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>text(data[7+3*nc+j*nr+i])))};
}
export function dataExportExpression(name,options,path) {
  return `base::local({${dataSelection(name,options)}
    x<-x[ids,,drop=FALSE]
    safe<-function(z) {hit<-!is.na(z)&grepl('^[=+@\\t\\r-]',z)&!grepl('^-?[0-9]+([.][0-9]+)?([eE][+-]?[0-9]+)?$',z);z[hit]<-paste0("'",z[hit]);z}
    for(j in seq_len(ncol(x))) if(is.character(x[[j]])||is.factor(x[[j]])) x[[j]]<-safe(as.character(x[[j]]))
    names(x)<-safe(names(x))
    utils::write.csv(x,file=${rQuote(path)},row.names=FALSE,na='',fileEncoding='UTF-8')
  })`;
}
