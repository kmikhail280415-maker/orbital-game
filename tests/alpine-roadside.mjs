import assert from 'node:assert/strict'
import {test} from 'node:test'
import {findBends,curveSigns} from '../alpine/roadside.js'

test('a straight road gets no signs',()=>{
  const dir={x:0,z:-1,dot:()=>1}
  assert.deepEqual(findBends(100,()=>({dir})),[])
})

test('a sharp left turn places two boards before the apex, on the outer edge',()=>{
  assert.deepEqual(curveSigns([{j:50,angle:1}],100,2),[
    {index:33,left:true,side:1},{index:44,left:true,side:1}
  ])
})

test('a right turn near the start gets one board on the preceding lap',()=>{
  assert.deepEqual(curveSigns([{j:3,angle:-.53}],100,2),[{index:90,left:false,side:-1}])
})
