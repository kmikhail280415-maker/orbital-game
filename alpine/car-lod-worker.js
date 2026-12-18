import {MeshoptSimplifier as simplify} from './meshopt_simplifier.module.js'

// The car is already decoded. Only return shorter index lists into its existing
// vertex buffers. Keep normal seams and tighter tolerances on the bodywork.
self.onmessage=async event=>{
  try{
    await simplify.ready
    const indices=event.data.map(({position,normal,index,body})=>{
      const target=Math.ceil(index.length*(body?.36:.17)/3)*3
      const [short]=simplify.simplifyWithAttributes(index,position,3,normal,3,[.035,.035,.035],
        null,target,body?.0021:.0075,['Permissive'])
      return short
    })
    self.postMessage(indices,indices.map(a=>a.buffer))
  }catch{
    // A browser without WebAssembly can still drive the original car.
    self.postMessage(null)
  }
}
