import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {tokenize} from '../assets/core.mjs';

test('tokenizer distinguishes complete identifiers, keywords, function calls and strings',()=>{
  const code='if (TRUE) print ("x")\nifelse <- 1\nNA_real_\nplain.name\n';
  const tokens=tokenize(code);
  assert.equal(tokens.map(([,text])=>text).join(''),code);
  assert.ok(tokens.some(([kind,text])=>kind==='keyword'&&text==='if'));
  assert.ok(tokens.some(([kind,text])=>kind==='keyword'&&text==='NA_real_'));
  assert.ok(tokens.some(([kind,text])=>kind==='function'&&text==='print'));
  assert.ok(tokens.some(([kind,text])=>kind===''&&text==='ifelse'));
  assert.ok(tokens.some(([kind,text])=>kind==='string'&&text==='"x"'));
});

test('tokenizer preserves unfinished quoted strings and comments for keyboard pairing',()=>{
  for(const [source,kind] of [['"unfinished\u0001','string'],["'unfinished\u0001",'string'],['`unfinished\u0001','string'],['# comment\u0001','comment']]) {
    const tokens=tokenize(source);
    assert.equal(tokens.at(-1)[0],kind);
    assert.equal(tokens.map(([,text])=>text).join(''),source);
  }
  for(const code of ['print("a\\"b")','x %in% y','base::mean(x)','1.25e-3 + 0xff','abc\u0001'])
    assert.equal(tokenize(code).map(([,text])=>text).join(''),code);
});

test('maximum-length identifiers and keyboard prefixes finish within a bounded subprocess',()=>{
  const moduleURL=new URL('../assets/core.mjs',import.meta.url).href;
  // A subprocess timeout can stop a synchronous regex; node:test timeout alone cannot.
  execFileSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict';
    import {tokenize} from ${JSON.stringify(moduleURL)};
    for (const code of ['a'.repeat(50000), 'a'.repeat(200000)+'\\u0001', 'a'.repeat(100000)+' '.repeat(100000)+'(']) {
      assert.equal(tokenize(code).map(([,text])=>text).join(''),code);
    }
  `],{timeout:5000,stdio:'pipe'});
});
