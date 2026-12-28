import { performance } from 'node:perf_hooks';
import { createServer } from 'vite';

// Synthetic serialization benchmark only: no browser, renderer, network or saves.
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
  const {newGame}=await vite.ssrLoadModule('/src/state.ts');
  console.log('objects,json_bytes,stringify_mean_ms,parse_mean_ms');
  for(const count of [100,500,1000,3000,5000]){
    const state=newGame();state.modelDecorations=Array.from({length:count},(_,i)=>({id:`bench-${i}`,kind:'pine',x:i%100,y:Math.floor(i/100),rotation:i%4}));
    const rounds=100;let json='',elapsedStringify=0,elapsedParse=0;
    for(let i=0;i<rounds;i++){let t=performance.now();json=JSON.stringify(state);elapsedStringify+=performance.now()-t;t=performance.now();JSON.parse(json);elapsedParse+=performance.now()-t;}
    console.log(`${count},${Buffer.byteLength(json)},${(elapsedStringify/rounds).toFixed(3)},${(elapsedParse/rounds).toFixed(3)}`);
  }
}finally{await vite.close();}
