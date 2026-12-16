// Each path starts from fresh state. Follow the reads issued by that side,
// snapshotting requests and results before the next operation can mutate them.
export function interact({app,data,replay,now},id,kind) {
  const records = [];
  function call(name,...args) {
    const value = app[name](...args);
    records.push(structuredClone({name,value,args:args.map(v=>v===data ? null : v)}));
    return value;
  }
  const start = (tabs=[{kind:'explorer'}])=>call('initial',data,{tabs},now);
  const act = (s,c)=>call('step',s,c,data);
  const tab = s=>call('activeOf',s);
  const read = (name,s)=>call(name,s,data,tab(s));
  const reads = s=>call('readsOf',s,data);
  const answer = (s,key,value)=>act(s,{answered:{key,state:'ok',value}});
  const refuse = (s,key)=>act(s,{answered:{key,state:'refused',code:'REFUSED'}});
  const opened = start();
  switch (id) {
    case 'tab': {
      const spec = {kind,run:'ID',runs:['x','y'],session:'session',object:'a',package:'p',text:'abc'};
      const s = call('openTab',opened,spec,data);
      call('titleOf',data,tab(s));
      act(s,{open:spec});
      act(s,{close:s.active});
      act(s,{close:'none'});
      break;
    }
    case 'defaults':
      call('initial',data);
      call('initial',data,undefined,now);
      call('initial',data,{tabs:[]},0);
      break;
    case 'selection': {
      const s = start([{kind:'sql',text:'one'}]);
      s.tabs[0].sel = 'one';
      act(s,{form:{'sql:t1':'two'}});
      act(s,{form:{'sql:t1':'one'}});
      act(s,{open:{kind:'sql',session:'same'}});
      break;
    }
    case 'cohort': {
      const inventory = call('inventoryRead',data);
      const list = read('explorerRead',opened);
      const s = answer(answer(opened,inventory.key,{}),list.key,{
        grain:'runs',at:now,matched:2,rows:[{key:'K1'},{key:'K2'}],
        statement:{text:'SELECT 1'},continuation:{key:'K2'}
      });
      for (const cmd of [{reread:list.key},{refreshCatalog:true},{saveCohort:true},{nextPage:true},{asSql:true}])
        act(s,cmd);
      const picked = act(s,{checkAll:true});
      act(picked,{saveCohort:true});
      act(picked,{compareChecked:true});
      call('grainOf',s,data,list);
      break;
    }
    case 'suggestions': {
      const s = act(opened,{form:{'search:t1':'am'}});
      const req = read('suggestRead',s);
      read('suggestionsOf',s);
      const offered = answer(s,req.key,{suggest:{starts:1,has:2,values:[{value:'Example',count:2}],more:0}});
      read('suggestionsOf',offered);
      [{sugMove:1},{sugOff:true},{searchEnter:true}].reduce(act,offered);
      break;
    }
    case 'calendar': {
      const s = act(opened,{pick:{side:'from'}});
      const req = read('daysRead',s);
      read('daysOf',s);
      act(s,{pickClear:true});
      act(s,{pickPreset:{side:'from',preset:'start'}});
      act(s,{pickPreset:{side:'to',preset:'now'}});
      const filled = answer(s,req.key,{groups:[{key:null,count:1},{key:'2026-12-16',count:3},{key:'2026-12-17',count:0}]});
      read('daysOf',filled);
      break;
    }
    case 'claim': {
      const s = replay.replay('blocker').beats.find(b=>b.b.id==='reached').S;
      if (tab(act(s,{asSql:true})).kind !== 'sql') throw Error('Expected SQL document');
      call('claimRead',data,'id/x');
      break;
    }
    case 'cursor': {
      const s = replay.replay('recover').beats[0].S;
      for (const cursor of ['start','next','prev','last',0,2,'first-refusal','next-unknown',null])
        act(s,{cursor,keepPlaying:true});
      break;
    }
    case 'follow': {
      const key = 'run:abcd';
      const s = answer(start([{kind:'run',run:'abcd'}]),key,{
        run:{state:'running',capability:{subject:'top',namespace:'ns'}},
        events:[{cursor:1},{cursor:2,payload:{observationType:'nested-capability-invocation.v1',capabilityId:'child',namespaceId:'child-ns'}}]
      });
      const follow = read('followRead',s);
      read('runReadsOf',s);
      reads(s);
      const lost = refuse(s,follow.key);
      read('followRead',lost);
      const resumed = act(lost,{follow:{connected:true}});
      read('followRead',resumed);
      const fresh = answer(resumed,follow.key,{events:[{cursor:5},{cursor:2},{cursor:3}],graphs:[{}]});
      read('followRead',fresh);
      [{view:'circuit'},{follow:{freeze:true}},{follow:{freeze:false}},{follow:{connected:false}},
        {follow:{connected:true}},{exec:'child',part:'task'},{sel:'task'},{play:true},{play:false},
        {lens:'tree'},{zoom:'run'},{attempt:'a'}].reduce(act,fresh);
      for(const state of ['completed','failed','stopped','canceled'])
        read('followRead',answer(fresh,key,{run:{state}}));
      break;
    }
    case 'export': {
      const s = act(opened,{export:true});
      const first = reads(s).at(-1);
      refuse(s,first.key);
      const page = {grain:'runs',rows:[{key:'a',run:'first'}],matched:2,continuation:{key:'a'}};
      const next = answer(s,first.key,page);
      const last = reads(next).at(-1);
      const done = answer(next,last.key,{...page,rows:[{key:'b',run:'second'}],continuation:null});
      if (done.toast.rows !== 2) throw Error('Expected both export pages');
      break;
    }
    default: throw Error('Unknown interaction');
  }
  return records;
}
