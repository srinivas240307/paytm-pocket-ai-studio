// Run with node pitch-evidence/backtest.cjs from the project root after npm ci.
// Expanding-window replay of the weekly nearest-neighbour model on synthetic data.
// Exclude any window without fully observed outcomes before the query week.
const fs=require("fs"),ts=require("typescript"),assert=require("node:assert/strict");
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpile(fs.readFileSync(f,"utf8"),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}),f);
const {seed,plan,people,day,start}=require("../src/data/seedData.ts");
const {forecast}=require("../src/engine/forecast.ts");
const s=seed(), categories=["Food","Travel","Shopping","Entertainment"];
const results=[];
for(const u of people){
 const log=s.log.filter(x=>x.k==="History"&&x.u===u).sort((a,b)=>a.t-b.t);
 assert.equal(log.length,90);
 log.forEach((x,i)=>assert.equal(x.t,start+(i-90)*day));
 function spend(from,to){
 const events=log.slice(from,to);
 return categories.map(p=>events.reduce((n,e)=>n+(e.category===p?-e.principal:0),0));
 }
 function predict(t,horizon){
 const query=spend(t-7,t);
 const nearest=[];
 for(let end=7;end+horizon<=t-7;end++){
 const distance=spend(end-7,end).reduce((n,v,i)=>n+Math.abs(v-query[i]),0);
 nearest.push({distance,outcome:spend(end,end+horizon)});
 }
 const five=nearest.sort((a,b)=>a.distance-b.distance).slice(0,5);
 return categories.map((_,i)=>Math.ceil(five.reduce((n,w)=>n+w.outcome[i],0)/5));
 }
 if(u==="Arjun"){
 s.prefs.Arjunforecast=true;
 const actual=forecast(s,u),check=predict(91,20);
 for (const row of actual)assert.equal(row.expected,check[categories.indexOf(row.p)]);
 console.log("Current example in paise",actual[0]);
 }
 // 62 initial days then four non-overlapping held-out weeks.
 for(let t=62;t<=83;t+=7){
 const knn=predict(t,7),last=spend(t-7,t),avg=spend(t-28,t),truth=spend(t,t+7);
 categories.forEach((p,i)=>results.push({profile:u,week:(t-62)/7+1,pocket:p,actual:truth[i],knn:knn[i],lastWeek:last[i],mean28:Math.round(avg[i]/4),budget:u==="Arjun"?plan[p]*7/20:null}));
 }
}
for(const rows of [results,results.filter(x=>x.profile==="Arjun")]){
 console.log(rows.length+" pocket-weeks. Mean absolute error in rupees");
 for(const name of ["knn","lastWeek","mean28","budget"]){
 if(rows.every(r=>r[name]!=null)) console.log(name,(rows.reduce((s,r)=>s+Math.abs(r[name]-r.actual),0)/rows.length/100).toFixed(2));
 }}
fs.writeFileSync(__dirname+"/pocket-weeks-paise.csv",[Object.keys(results[0]).join(","),...results.map(r=>Object.values(r).join(","))].join("\n")+"\n");
