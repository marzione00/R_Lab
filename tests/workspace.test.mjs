import test from 'node:test';
import assert from 'node:assert/strict';
import {completionContext,completionExpression,completionText,searchScripts,dataPageExpression,parseDataPage,dataExportExpression,cleanImages,MAX_NOTEBOOK_IMAGES} from '../assets/workspace.mjs';
import {cleanIde,notebookHTML} from '../assets/advanced.mjs';

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0v8AAAAASUVORK5CYII=';
test('completion resolves columns, namespace exports and simple function arguments',()=>{
  assert.deepEqual(completionContext('dati$tem',8),{kind:'column',target:'dati',prefix:'tem',start:5});
  assert.equal(completionContext('stats::lm',9).kind,'namespace');
  assert.equal(completionContext('fit <- lm(y ~ x, da',19).target,'lm');
  assert.equal(completionContext('library(',8).kind,'argument');
  assert.equal(completionContext('read.csv(f())',13).kind,'word');
  assert.equal(completionText('temp °C','column'),'`temp °C`');
  assert.equal(completionText('a`b','column'),'`a\\`b`');
  assert.equal(completionText('if','column'),'`if`');
  assert.equal(completionText('.2','column'),'`.2`');
});
test('completion only quotes identifiers and does not parse user expressions',()=>{
  const code=completionExpression({kind:'column',target:'x");system("bad'});
  assert.ok(code.includes('get("x\\");system(\\"bad"'));
  assert.ok(!code.includes('eval('));assert.ok(!code.includes('parse('));
  assert.ok(completionExpression({kind:'namespace',target:'stats'}).includes('loadedNamespaces()'));
});
test('cross-script search preserves original offsets and bounds results',()=>{
  const tabs=[{name:'a.R',code:'x <- 1\nprint(x)\n'},{name:'b.R',code:'PRINT(2)'}];
  const rows=searchScripts(tabs,'print');
  assert.deepEqual(rows.map(x=>[x.name,x.line,x.start]),[['a.R',2,7],['b.R',1,0]]);
  assert.equal(searchScripts(tabs,'print',1).length,1);assert.deepEqual(searchScripts(tabs,''),[]);
});
test('page decoder preserves column-major layout and metadata beyond the first page',()=>{
  const page=parseDataPage(['2','2','202','35','102','1','1','a','b','numeric','character','3','0','101','102','x','y']);
  assert.deepEqual(page.rows,[['101','x'],['102','y']]);assert.equal(page.total,202);assert.equal(page.columnPage,1);
  assert.throws(()=>parseDataPage(['101','1','101','1','101','0','0']));
  assert.throws(()=>parseDataPage(['0','0','0','0','1','0','0']));
  assert.throws(()=>parseDataPage(['-1','0','0','0','0','0','0']));
  assert.equal(parseDataPage(['0','0','0','0','0','0','0']).rows.length,0);
});
test('R query applies global filter/order before bounded row and column windows',()=>{
  const code=dataPageExpression('my data',{page:2,columnPage:1,sort:31,ascending:false,query:'needle"; stop("bad'});
  assert.ok(code.indexOf('keep<-')<code.indexOf('rr<-'));
  assert.ok(code.indexOf('ids<-ids[order')<code.indexOf('rr<-'));
  assert.ok(code.includes('sortColumn<-31L'));assert.ok(code.includes('decreasing=TRUE,na.last=TRUE'));
  assert.ok(code.includes('grepl(tolower(query),tolower(z),fixed=TRUE)'));assert.ok(code.includes('"needle\\"; stop(\\"bad"'));
  assert.ok(code.includes('page<-min(2'));assert.ok(code.includes('cp<-min(1'));
  const bounded=dataPageExpression('x',{page:NaN,sort:'system("bad")',columnPage:-1});
  assert.ok(!bounded.includes('system('));assert.ok(bounded.includes('sortColumn<-0L'));
});
test('full export uses the same filter and neutralizes spreadsheet formulas',()=>{
  const code=dataExportExpression('x',{query:'coast',sort:1},'/tmp/result.csv');
  assert.ok(code.includes('x<-x[ids,,drop=FALSE]'));assert.ok(code.includes('names(x)<-safe(names(x))'));
  assert.ok(code.includes('is.factor(x[[j]])'));assert.ok(!code.includes('head('));
  assert.ok(code.includes('row.names=FALSE'));
});
test('notebook figures survive validation and HTML export without executable image formats',()=>{
  const cell={type:'r',source:'plot(1)',output:'done',images:[png],stale:true};
  const clean=cleanIde({cells:[cell]});assert.deepEqual(clean.cells[0].images,[png]);assert.equal(clean.cells[0].stale,true);
  const html=notebookHTML('Report',[cell]);assert.ok(html.includes('img-src data:'));assert.ok(html.includes(png));assert.ok(html.includes('Risultati da aggiornare'));
  for(const image of ['https://tracker.test/pixel.png','data:image/svg+xml,<svg onload="x"/>',png+'" onerror="x'])assert.throws(()=>cleanImages([image]));
  assert.throws(()=>cleanImages(Array(5).fill(png)));
  const big=png.slice(0,70)+'A'.repeat(510*1024);
  assert.throws(()=>cleanIde({cells:Array.from({length:5},()=>({...cell,images:[big]}))}),/2 MiB/);
  assert.ok(MAX_NOTEBOOK_IMAGES<9*1048576);
});
test('panel split is a bounded preference that survives project serialization',()=>{
  assert.equal(cleanIde({split:65}).split,65);assert.equal(cleanIde({split:300}).split,57);
  assert.equal(cleanIde(JSON.parse(JSON.stringify(cleanIde({split:30})))).split,30);
});
