import test from 'node:test';
import assert from 'node:assert/strict';
import {scriptName} from '../assets/core.mjs';
import {availableArchiveName,cleanIde,draftArchive,IDE_FILE} from '../assets/advanced.mjs';
import {checkProject,checkedState,MANIFEST} from '../assets/security.mjs';
import {readZip,makeZip} from '../assets/zip.mjs';
const bytes=text=>new TextEncoder().encode(text);

test('draft export leaves files untouched on success and cancellation',()=>{
  const files=new Map([['a.R',bytes('old A')],['b.R',bytes('old B')]]);
  const tabs=[{name:'a.R',code:'new A'},{name:'b.R',code:'new B'}];
  assert.throws(()=>draftArchive(files,tabs,path=>path==='a.R'),/annullato/);
  assert.deepEqual(files.get('a.R'),bytes('old A'));
  const snapshot=draftArchive(files,tabs,()=>true);
  assert.deepEqual(snapshot.get('a.R'),bytes('new A'));
  assert.deepEqual(files.get('a.R'),bytes('old A'));
});

test('nested script stays distinct from a root script with the same basename',()=>{
  const tabs=[{name:'plot.R',code:'x<-1'},{name:'models/plot.R',code:'x<-2'}];
  assert.deepEqual(cleanIde({tabs}).tabs,tabs);
  assert.equal(checkedState({...tabs[1],packages:[]}).name,tabs[1].name);
  assert.equal(scriptName('models/plot'),'models/plot.R');
  for(const path of ['.','..','../plot','models//plot','models/.lab-r-manifest.json/sub.R']){
    assert.throws(()=>scriptName(path));
  }
});

test('archive preserves personal JSON, colliding directories and declared metadata',async()=>{
  const files=new Map([['models/plot.R',bytes('x <- 3')],[IDE_FILE,bytes('personal')],
    ['LAB-R-NOTEBOOK-2.JSON/notes.txt',bytes('notes')]]);
  const ideFile=availableArchiveName(files,IDE_FILE);
  assert.equal(ideFile,'lab-r-notebook-3.json');
  const manifest={format:'Lab_R',version:1,activeScript:'models/plot.R',packages:[],ideFile};
  const metadata=bytes(JSON.stringify(cleanIde({tabs:[{name:manifest.activeScript,code:'x <- 3'}]})));
  const archive=makeZip([...files,[ideFile,metadata],[MANIFEST,bytes(JSON.stringify(manifest))]]);
  const project=checkProject(readZip(await archive.arrayBuffer()));
  assert.deepEqual(project.files,files);
  assert.deepEqual(project.metadata,metadata);
  assert.equal(project.activeScript,'models/plot.R');
});

test('legacy archive without sidecar declaration keeps its JSON files',()=>{
  const files=new Map([['main.R',bytes('1+2')],[IDE_FILE,bytes('{"survey":"old project"}')]]);
  const manifest={format:'Lab_R',version:1,activeScript:'main.R',packages:[]};
  const project=checkProject(new Map([...files,[MANIFEST,bytes(JSON.stringify(manifest))]]));
  assert.deepEqual(project.files,files);
  assert.equal(project.metadata,undefined);
});
