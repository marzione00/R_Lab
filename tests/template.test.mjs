import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

// Original visual assets are fixed; 2.1 intentionally revises copy and workbench controls.
test('original theme, brand icons and manifest remain unchanged',()=>{
  const baseline=JSON.parse(readFileSync(new URL('./template-baseline.json',import.meta.url),'utf8'));
  for(const [name,expected] of Object.entries(baseline.sha256)) {
    if(name==='index.html:normalized')continue;
    const data=readFileSync(new URL('../'+name,import.meta.url));
    assert.equal(createHash('sha256').update(data).digest('hex'),expected,name);
  }
});
