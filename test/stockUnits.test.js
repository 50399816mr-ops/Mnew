const fs=require('fs'),path=require('path'),assert=require('assert'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','app','src','core-slices','features','reports','15-export-returns-reports.js'),'utf8');
const code=src.slice(src.indexOf('function groupPiecesOf'),src.indexOf('function saveReturnInvoice'));
const ctx={unitRecords:[],r4:v=>Math.round(v*1e4)/1e4,findRecForLine:l=>ctx.unitRecords.find(r=>r.id===l.recordId)};
vm.createContext(ctx);vm.runInContext(code,ctx);
const total=()=>ctx.unitRecords.reduce((a,r)=>a+r.qty*r.packFactor,0);
function setup(q){ctx.unitRecords=[[1,1,q[0]],[2,4,q[1]],[3,24,q[2]]].map(([id,packFactor,qty])=>({id,groupKey:'g',packFactor,qty}));}
function move(id,delta){const p=ctx.planStockChange([{line:{recordId:id},delta}]);if(p.short.length)return p.short[0];ctx.commitStockChange(p.per);return null;}
// توريد باكت ثم بيع حبة
setup([0,9,0]);assert.strictEqual(move(1,-5),null);assert.strictEqual(total(),31);
assert.ok(ctx.unitRecords.every(r=>r.qty>=0));assert.strictEqual(move(1,5),null);assert.strictEqual(total(),36);
// عجز حقيقي: المتاح بوحدة البند
setup([0,9,0]);assert.strictEqual(move(1,-37).avail,36);assert.strictEqual(total(),36);
// بيع كرتون من حبات وباكت (تجميع من الأصغر)
setup([10,4,0]);assert.strictEqual(move(3,-1),null);assert.strictEqual(total(),2);assert.ok(ctx.unitRecords.every(r=>r.qty>=0));
// عشوائي: المجموع محفوظ ولا رصيد سالب
for(let i=0;i<20000;i++){setup([i%7,i%5,i%3]);const t=total(),id=1+(i*7)%3,f=ctx.unitRecords[id-1].packFactor,n=1+(i*11)%30;
const s=move(id,-n);if(n*f<=t){assert.strictEqual(s,null);assert.ok(Math.abs(total()-(t-n*f))<1e-3);assert.ok(ctx.unitRecords.every(r=>r.qty>-1e-6),JSON.stringify(ctx.unitRecords));}else assert.ok(s);}
console.log('ok - الرصيد مشترك بين وحدات الصنف');
