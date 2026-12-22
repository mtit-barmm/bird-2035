const assert=require('assert'); const {makeEnv}=require('./gas-mock.cjs');
let pass=0; const t=(name,fn)=>{ fn(); pass++; console.log('✓',name); };
const P='abcdef12-3456-7890-abcd-ef1234567890', P2='bbbbbbbb-3456-7890-abcd-ef1234567890';
const prof={respondent_type:'LEDIPO',territory:'Tawi-Tawi',lgu:'Bongao',sector:'Agriculture and fishery'};
const env=makeEnv('2468');
t('state defaults',()=>{ const r=env.get({action:'state'}); assert.ok(r.ok); assert.equal(r.state.session,'LEDIPO14'); assert.equal(r.state.current_q,'W0'); assert.deepEqual(r.state.closed,[]); });
t('submit scale + choice',()=>{ const r=env.post({action:'submit',session:'LEDIPO14',participant:P,channel:'app',profile:prof,answers:[{q:'P1',item:'score',score:4},{q:'R1',item:'score',text:'Partly'},{q:'R1',item:'why',text:'Our main value chain is missing'},{q:'R1',item:'note',text:'Shipping first'}]}); assert.ok(r.ok,JSON.stringify(r)); assert.equal(r.saved,4); });
t('new items: not sure, flags, stage, territory chain',()=>{
  const base={action:'submit',session:'LEDIPO14',participant:P,profile:prof};
  assert.ok(env.post({...base,answers:[{q:'P2',item:'score',score:null,text:'Not sure'}]}).ok);
  assert.equal(env.post({...base,answers:[{q:'P2',item:'score',score:null,text:'Maybe'}]}).error,'bad_score');
  assert.ok(env.post({...base,answers:[{q:'C1',item:'A1',score:1},{q:'C1',item:'none',score:0}]}).ok);
  assert.equal(env.post({...base,answers:[{q:'C1',item:'A1',score:2}]}).error,'bad_score');
  assert.ok(env.post({...base,answers:[{q:'R4',item:'site',text:'Sitangkai hybrid solar plant'},{q:'R4',item:'stage',text:'Already operating'}]}).ok);
  assert.equal(env.post({...base,answers:[{q:'R4',item:'stage',text:'Almost'}]}).error,'bad_choice');
  assert.ok(env.post({...base,answers:[{q:'R2',item:'score',text:'Seaweed'}]}).ok);
  assert.equal(env.post({...base,answers:[{q:'R2',item:'score',text:'   '}]}).error,'empty_text');
  assert.equal(env.post({...base,answers:[{q:'R1',item:'why',text:'Shipping first'}]}).error,'bad_choice');
  assert.equal(env.post({...base,answers:[{q:'R3',item:'score',text:'Power',score:3}]}).error,'bad_score');
});
t('R5 multi-select flags, plus the earlier single choice',()=>{
  const base={action:'submit',session:'LEDIPO14',participant:P2,profile:prof};
  const flags=[0,1,2,3,4,5,6].map(i=>({q:'R5',item:'m'+i,score:i===1||i===4?1:0}));
  const r=env.post({...base,answers:[...flags,{q:'R5',item:'text',text:'Island ports'}]}); assert.ok(r.ok,JSON.stringify(r)); assert.equal(r.saved,8);
  assert.equal(env.post({...base,answers:[{q:'R5',item:'m2',score:5}]}).error,'bad_score');
  assert.equal(env.post({...base,answers:[{q:'R5',item:'m7',score:1}]}).error,'bad_item');
  assert.ok(env.post({...base,answers:[{q:'R5',item:'score',text:'A project or site'}]}).ok);
  const res=env.get({action:'results'}); assert.equal(res.rows.filter(x=>x[0]==='R5'&&/^m\d$/.test(x[1])&&x[2]===1).length,2);
});
t('rejects bad question / item / score / choice',()=>{
  const base={action:'submit',session:'LEDIPO14',participant:P,profile:prof};
  assert.equal(env.post({...base,answers:[{q:'ZZ',item:'score',score:1}]}).error,'bad_question');
  assert.equal(env.post({...base,answers:[{q:'P1',item:'x',score:1}]}).error,'bad_item');
  assert.equal(env.post({...base,answers:[{q:'P1',item:'score',score:9}]}).error,'bad_score');
  assert.equal(env.post({...base,answers:[{q:'P1',item:'score',score:2.5}]}).error,'bad_score');
  assert.equal(env.post({...base,answers:[{q:'R3',item:'score',text:'Aliens'}]}).error,'bad_choice');
  assert.equal(env.post({...base,participant:'x',answers:[{q:'P1',item:'score',score:1}]}).error,'bad_participant');
  assert.equal(env.post({...base,session:'OTHER',answers:[{q:'P1',item:'score',score:1}]}).error,'wrong_session');
});
t('latest answer wins; profile fields whitelisted',()=>{
  env.post({action:'submit',session:'LEDIPO14',participant:P,profile:prof,answers:[{q:'P1',item:'score',score:2}]});
  env.post({action:'submit',session:'LEDIPO14',participant:P2,profile:{...prof,territory:'Basilan',respondent_type:'Hacker'},answers:[{q:'P1',item:'score',score:5}]});
  const r=env.get({action:'results'}); const p1=r.rows.filter(x=>x[0]==='P1'); assert.equal(p1.length,2); assert.deepEqual(p1.map(x=>x[2]).sort(),[2,5]);
  assert.equal(r.participants,2); assert.equal(r.by_territory['Basilan'],1);
  assert.ok(r.rows.every(x=>typeof x[4]==='number'),'participant is an index, never the device id');
  const raw=env.ss.getSheetByName('Responses').rows; assert.equal(raw[raw.length-1][4],'','unknown respondent_type dropped');
});
t('formula injection neutralised',()=>{
  env.post({action:'submit',session:'LEDIPO14',participant:P,profile:prof,answers:[{q:'R5',item:'text',text:'=HYPERLINK("http://x")'}]});
  const raw=env.ss.getSheetByName('Responses').rows; const last=raw[raw.length-1]; assert.equal(last[11],'=HYPERLINK("http://x")'.slice(0)); // stored as text via leading apostrophe
  const r=env.get({action:'results'}); const r5=r.rows.find(x=>x[0]==='R5'&&x[1]==='text'&&x[3].startsWith('=')); assert.equal(r5[3],'=HYPERLINK("http://x")');
});
t('admin: wrong pin, lockout after 5',()=>{ for(let i=0;i<5;i++) assert.equal(env.post({action:'admin',pin:'0000',op:'check'}).error,'bad_pin'); assert.equal(env.post({action:'admin',pin:'2468',op:'check'}).error,'locked_try_later'); env.cache.delete('pin_fails'); });
t('admin: set_state + closed blocks submit',()=>{
  const r=env.post({action:'admin',pin:'2468',op:'set_state',args:{current_q:'P2',mode:'self',show_results:false,closed:['P1','NOPE'],timer_end:new Date(Date.now()+60000).toISOString()}});
  assert.ok(r.ok); assert.equal(r.state.current_q,'P2'); assert.equal(r.state.mode,'self'); assert.equal(r.state.show_results,false); assert.deepEqual(r.state.closed,['P1']); assert.ok(r.state.timer_end);
  assert.equal(env.post({action:'submit',session:'LEDIPO14',participant:P,profile:prof,answers:[{q:'P1',item:'score',score:3}]}).error,'closed');
  assert.equal(env.post({action:'admin',pin:'2468',op:'set_state',args:{current_q:'ZZ'}}).error,'bad_question');
});
t('admin: export and reset with archive',()=>{
  const e=env.post({action:'admin',pin:'2468',op:'export'}); assert.ok(e.ok); assert.ok(e.rows.length>=5); assert.equal(e.headers.length,13);
  assert.equal(env.post({action:'admin',pin:'2468',op:'reset',args:{confirm:'nope'}}).error,'confirm_required');
  const r=env.post({action:'admin',pin:'2468',op:'reset',args:{confirm:'RESET LEDIPO14'}}); assert.ok(r.ok); assert.ok(r.archived_as.startsWith('Archive'));
  const res=env.get({action:'results'}); assert.equal(res.participants,0); assert.ok(env.ss.sheets.find(s=>s.hidden));
});
t('no pin configured',()=>{ const e2=makeEnv(null); assert.equal(e2.post({action:'admin',pin:'x',op:'check'}).error,'pin_not_configured'); });
console.log(pass,'tests passed');
