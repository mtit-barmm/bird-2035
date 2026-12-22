// Runs apps-script/lidepo-consultation/Code.gs in Node with in-memory Google services.
const fs=require('fs'), vm=require('vm'), http=require('http'), url=require('url');
function makeSheet(name,rows){ const sh={name,rows:rows.map(r=>r.slice()),hidden:false,
  getLastRow(){ let n=this.rows.length; while(n>0 && this.rows[n-1].every(v=>v===''||v==null)) n--; return n; },
  getRange(r,c,nr=1,nc=1){ const self=this; return {
    getValues(){ const out=[]; for(let i=0;i<nr;i++){ const row=self.rows[r-1+i]||[]; const o=[]; for(let j=0;j<nc;j++) o.push(row[c-1+j]===undefined?'':row[c-1+j]); out.push(o);} return out; },
    setValues(v){ v.forEach((row,i)=>{ const R=r-1+i; while(self.rows.length<=R) self.rows.push([]); row.forEach((x,j)=>{ let val=x; if(typeof x==='string'&&x.startsWith("'")) val=x.slice(1); self.rows[R][c-1+j]=val; }); }); return this; },
    setValue(x){ return this.setValues([[x]]); },
    clearContent(){ for(let i=0;i<nr;i++){ const row=self.rows[r-1+i]; if(row) for(let j=0;j<nc;j++) row[c-1+j]=''; } return this; } }; },
  appendRow(row){ const n=this.getLastRow(); this.getRange(n+1,1,1,row.length).setValues([row]); },
  setFrozenRows(){}, hideSheet(){ this.hidden=true; return this; }, setName(n){ this.name=n; return this; },
  copyTo(ss){ const s=makeSheet(this.name+' copy',this.rows); ss.sheets.push(s); return s; } }; return sh; }
function makeEnv(pin){
  const ss={ sheets:[
    makeSheet('Responses',[['received_at','session','participant','channel','respondent_type','territory','lgu','sector','question','item','score','text','client_at']]),
    makeSheet('State',[['key','value','meaning'],['session','LEDIPO14',''],['current_q','W0',''],['mode','paced',''],['show_results','TRUE',''],['closed','',''],['updated_at','','']]),
    makeSheet('Log',[['at','kind','what','detail']]) ],
    getSheetByName(n){ return this.sheets.find(s=>s.name===n)||null; }, insertSheet(n){ const s=makeSheet(n,[]); this.sheets.push(s); return s; }, getUrl(){ return 'https://docs.google.com/spreadsheets/d/TEST/edit'; } };
  const cache=new Map();
  const ctx={ console, JSON, Date, Math, String, Number, Array, Object, isFinite, Error,
    SpreadsheetApp:{ getActive:()=>ss },
    CacheService:{ getScriptCache:()=>({ get:k=>{ const e=cache.get(k); if(!e||e.exp<Date.now()) return null; return e.v; }, put:(k,v,s)=>cache.set(k,{v,exp:Date.now()+s*1000}), remove:k=>cache.delete(k), removeAll:ks=>ks.forEach(k=>cache.delete(k)) }) },
    LockService:{ getScriptLock:()=>({ tryLock:()=>true, releaseLock:()=>{} }) },
    PropertiesService:{ getScriptProperties:()=>({ getProperty:k=>k==='ADMIN_PIN'?pin:null }) },
    ContentService:{ createTextOutput:s=>({ s, setMimeType(){ return this; } }), MimeType:{JSON:'json'} },
    Utilities:{ formatDate:(d)=>d.toISOString().slice(0,16).replace(/[-:T]/g,'') },
    Logger:{ log:()=>{} } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname+'/../Code.gs','utf8'),ctx);
  return { ss, get:(p)=>JSON.parse(ctx.doGet({parameter:p}).s), post:(b)=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(b)}}).s), cache };
}
module.exports={makeEnv};
if(require.main===module){
  const env=makeEnv(process.env.PIN||'2468'); const port=+process.env.PORT||8790;
  http.createServer((req,res)=>{ const u=url.parse(req.url,true); res.setHeader('Content-Type','application/json'); res.setHeader('Access-Control-Allow-Origin','*');
    if(req.method==='GET'){ res.end(JSON.stringify(env.get(u.query))); return; }
    let b=''; req.on('data',d=>b+=d); req.on('end',()=>{ try{ res.end(JSON.stringify(env.post(JSON.parse(b||'{}')))); }catch(e){ res.end(JSON.stringify({ok:false,error:'harness'})); } });
  }).listen(port,()=>console.log('gas mock on',port));
}
