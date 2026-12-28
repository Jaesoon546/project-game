require('./engine.js');const C=Cell;
for(let i=0;i<8;i++){const g=C.create(i*7919+3),t0=Date.now();let inp,n=0;
while(!g.over&&Date.now()-t0<4000){if(n++%10==0)inp=C.bot(g,.8);C.step(g,1/60,inp);if(g.pick){if(!g.pick.length){console.log('EMPTY PICK');break}C.choose(g,g.pick[n%g.pick.length])}g.ev=[]}
console.log(i,'t',g.t.toFixed(0),'r',g.r.toFixed(0),'evo',g.evo,JSON.stringify(g.over),'en',g.en.length,'fuse',g.fuse.join(),Date.now()-t0,'ms')}
