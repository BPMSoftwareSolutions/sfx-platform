export function liveDashboard(config, stagingOrigin) {
  const datasource = { type:'grafana', uid:'-- Grafana --' }, panels=[];
  const channel='stream/sidefx-staging/readers';
  function panel(title,type,fields,x,y,w,h,unit='short',description='') {
    panels.push({ id:panels.length+1,title,type,description,datasource,gridPos:{x,y,w,h},maxDataPoints:2000,
      targets:[{refId:'A',datasource,queryType:'measurements',channel,buffer:900000,filter:{fields:['time',...fields]}}],
      fieldConfig:{defaults:{unit,color:{mode:'palette-classic'},custom:type==='timeseries'?{drawStyle:'points',pointSize:5,lineWidth:0}:{}},overrides:[]},
      options:type==='stat'?{reduceOptions:{calcs:['lastNotNull'],fields:fields.length===1?'/^'+fields[0]+'$/':'',values:false},colorMode:'value',graphMode:'none',textMode:'value'}:
        type==='table'?{showHeader:true,cellHeight:'sm',sortBy:[{displayName:'time',desc:true}]}:{legend:{displayMode:'hidden'},tooltip:{mode:'single'}} });
  }
  panel('Completed since stream start','stat',['completed'],0,0,6,4,'short','Received reader completions. Resets when the staging stream process restarts.');
  panel('Failed since stream start','stat',['failed'],6,0,6,4,'short','Received error, timeout and cancellation outcomes.');
  panel('Latest reader duration','stat',['duration_ms'],12,0,6,4,'ms');
  panel('Live delivery drops','stat',['dropped'],18,0,6,4,'short','Best-effort stream queue or transport drops. Historical telemetry is delivered independently.');
  panel('Reader duration · arriving events','timeseries',['duration_ms'],0,4,16,8,'ms','Each point arrives over the subscribed WebSocket when a reader completes.');
  panel('Stream started','stat',['stream_started'],16,4,8,4,'dateTimeAsIso');
  panel('Latest event','stat',[],16,8,8,4,'dateTimeAsIso');
  panels.at(-1).targets[0].filter={fields:['time']}; panels.at(-1).options.reduceOptions.fields='/^time$/';
  panel('Reader events · live subscription','table',['reader','outcome','phase','error','duration_ms','trace_id','run_id','release','instance'],0,12,24,12,
    'none','New completed-reader events, with a bounded browser buffer. Open History to query retained events or inspect a trace across reconnects.');
  for (const p of panels.filter(p=>p.title.startsWith('Failed')||p.title==='Live delivery drops')) {
    p.fieldConfig.defaults.color={mode:'thresholds'};
    p.fieldConfig.defaults.thresholds={mode:'absolute',steps:[{color:'green',value:null},{color:'red',value:1}]};
  }
  return {uid:config.dashboardUid,title:'SideFX · Live staging',schemaVersion:39,version:2,editable:true,
    tags:['sidefx','staging','opentelemetry','streaming'],timezone:'browser',refresh:'',liveNow:true,time:{from:'now-15m',to:'now'},
    description:'OpenTelemetry reader completions pushed through Grafana Live over a persistent WebSocket. No scheduled data queries. History retains Azure Monitor traces and infrastructure measurements.',
    links:[{title:'History and Azure infrastructure',url:'/d/'+config.historyDashboardUid,type:'link'},
      {title:'Staging application',url:stagingOrigin,type:'link',targetBlank:true}],panels};
}
