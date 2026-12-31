// 掉落照職業階段的規則：node tools/drop.test.mjs
import assert from 'node:assert/strict'; const G=await import('../js/gear.js');
const n=1200000,run=(job,lv)=>{const g=G.fresh(job,lv);g.worn={};g.bag=[];const c={},w={};for(let i=0;i<n;i++){const d=G.roadDrop(g,job,lv,Math.random);if(d?.got){c[d.got.set]=(c[d.got.set]||0)+1;if(d.got.slot==='weapon')w[d.got.job]=(w[d.got.job]||0)+1}g.bag.length=0}return[c,w]};
for(const [j,lv] of [['novice',1],['novice',9],['novice',35],['sword',7],['sword',15],['thief',25],['mage',45]]){const [c,w]=run(j,lv);console.log(j,lv,c,w);assert.equal(Object.keys(c).length,1);assert.equal(Object.keys(c)[0],G.setFor(j,lv).id);if(j==='novice')assert.deepEqual([Object.keys(c),Object.keys(w)],[['travel'],['novice']]);else{const t=Object.values(w).reduce((a,b)=>a+b),o=1-w[j]/t;assert(o>.18&&o<.42,o);assert(!w.novice)}}
// 副本、王必得的一定是自己的；給的東西一定穿得上
for(const j of ['novice','sword','mage'])for(const lv of [3,7,22]){const g=G.fresh(j,lv);for(let i=0;i<300;i++){const d=G.prize(g,'boss',j,lv,Math.random,'d'+i);assert(G.canWear(d.got||d.broke,j,lv),j+lv);if(d.got?.slot==='weapon')assert.equal(d.got.job,j)}}
// 7 級轉職：送石殼武器，馬上能穿；初心者 7 級撿到石殼還不能穿
{const g=G.fresh('novice',7);const p=G.fitWeapon(g,'sword',7);assert.equal(p.set,'stone');assert(G.canWear(p,'sword',7));const h={...p,slot:'head',job:undefined};assert(!G.canWear(h,'novice',7)&&G.canWear(h,'novice',10)&&G.canWear(h,'sword',7));assert(!G.canWear({...h,set:'wolf'},'sword',7));assert.equal(G.levelOf(h,'novice'),10)}
// 舊存檔：高等初心者穿著灰狼，讀回來都還在、還穿著、數值一樣
{const g=G.fresh('novice',23);assert.equal(g.bag[0].set,'wolf');const t=G.total(g,'novice'),r=G.restore({...G.pack(g)},'novice',23).gear;assert.deepEqual(r.worn,g.worn);assert.equal(r.bag.length,6);assert.deepEqual(G.total(r,'novice'),t);for(const p of r.bag)assert(G.canWear(p,'novice',23));for(let i=0;i<20;i++)G.prize(r,'boss','novice',23,Math.random,'d'+i);assert.equal(G.wearBest(r,'novice',23),0)}
// 一次分解：別的職業的，只收比較舊的；上鎖的不收。背包滿了先丟別的職業的
{const g=G.fresh('sword',25),mk=(id,set,job,x={})=>({id,slot:'weapon',set,job,n:0,r:0,used:0,c:[],...x});g.bag.push(mk(90,'stone','mage'),mk(91,'wolf','mage'),mk(92,'stone','thief',{lock:true}),mk(93,'travel','novice'));assert.deepEqual(G.junk(g,'sword',25).map(p=>p.id),[90,93]);
let i=100;while(g.bag.length<80)g.bag.push({id:i++,slot:'head',set:'travel',n:0,r:0,used:0,c:[]});g.next=500;const d=G.give(g,{slot:'cloak'},'sword',25);assert.equal(d.broke.slot,'weapon');assert.notEqual(d.broke.job,'sword');assert(!d.broke.lock)}
console.log('ok');
