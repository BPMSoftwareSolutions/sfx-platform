// The full console projection consumes the design contracts. Only captured runs
// with their own declared routes receive design replay. Live evidence has its own clock.
import {wideView,blueprint,nodeView,language,estateView,components,traceOf,runOf,executionsOf,runsFor} from './console-layout.js';

export function projectConsole({capabilities,estate,runs,work},id,views=['wide','blueprint','node','language','estate']) {
  const cap=capabilities[id], history=runs[id], ids=Object.keys(capabilities);
  const run=history.runs[0] ?? null, ex=run?.executions ?? null;
  const consoles=new Set(ids), declarations=new Map(Object.entries({...estate,...capabilities}));
  const draw={
    wide:()=>wideView(cap,history),blueprint:()=>blueprint(cap,history),
    node:()=>nodeView(cap,history,ids),language:()=>language(cap,history),
    estate:()=>estateView(cap,history,ex,declarations,runsFor(history,ex,consoles,k=>runs[k]),consoles)
  };
  const result={capability:id,views:{},components:components(cap,history,work[id])};
  for(const name of views) {
    const d=draw[name]();
    const t=traceOf(name,d,run,runOf(cap,run),cap.authority.operations.length,executionsOf(cap,ex));
    d.trace=t?.trace ?? null; d.lights=t?.lights ?? [];
    if(d.status) {
      if(!t) d.words=d.words.filter(w=>!d.status.some(x=>x.word===w));
      delete d.status;
    }
    result.views[name]=d;
  }
  return result;
}
