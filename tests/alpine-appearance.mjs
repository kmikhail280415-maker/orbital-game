import test from 'node:test'
import assert from 'node:assert/strict'
import {readStyle,storageKey} from '../alpine/appearance.js'

test('Driver preferences survive a reload and invalid selections use the default',()=>{
  const storage={getItem(key){assert.equal(key,storageKey);return '[2,6,-1,7,"3"]'}}
  assert.deepEqual(readStyle(storage),[2,6,0,0,0])
})
test('An inaccessible or damaged save does not prevent loading the driver',()=>{
  for(const getItem of [()=>'{',()=>null,()=>{throw Error('unavailable')}]){
    assert.deepEqual(readStyle({getItem}),[0,0,0,0,0])
  }
})
