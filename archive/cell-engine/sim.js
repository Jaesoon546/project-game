require('./engine.js');const C=Cell;
for(const [skill,lag] of [[.2,24],[.5,15],[.8,10],[1,4]]){const T=[],R=[],E=[],how={},first=[];
for(let i=0;i<120;i++){const g=C.create(i*7919+3);let inp={x:0,y:0},n=0;
 while(!g.over){if(n++%lag==0)inp=C.bot(g,skill);C.step(g,1/60,inp);if(g.pick){if(g.evo==1)first.push(g.t);C.choose(g,g.pick[(n*31+i)%g.pick.length])}g.ev=[]}
 T.push(g.t);R.push(g.r);E.push(g.evo);const k=g.over.how+':'+(g.over.by||'');how[k]=(how[k]||0)+1;if(!isFinite(g.r))throw 'nan'}
const q=(a,p)=>a.sort((x,y)=>x-y)[a.length*p|0].toFixed(0);
console.log(skill,'t',[.1,.25,.5,.75,.9].map(p=>q(T,p)).join('/'),'r',q(R,.5),q(R,.9),'evo',q(E,.5),q(E,.9),'first',q(first,.5),JSON.stringify(how))}
