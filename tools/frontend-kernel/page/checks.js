export function runCases(api) {
 const checks=[];
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 document.body.append(svg);
 const observe = (title,initial,exercise,want) => {
   const r=document.createElementNS(svg.namespaceURI,'rect');
   r.id='r'; if(initial!=null)r.setAttribute('transform',initial);
   svg.replaceChildren(r);
   const effects=[];
   const observeMethod=(target,method)=>{
    const fn=target[method];target[method]=function(...args){effects.push([method,...args]);return Reflect.apply(fn,this,args)};
    return ()=>delete target[method]
   };
   const reset=[observeMethod(document,'querySelector'),observeMethod(r,'getAttribute'),observeMethod(r,'setAttribute')];
   let result,exception;
   try{result=exercise(r)}catch(e){exception=[e.name, e.message]}
   finally{for(const fn of reset)fn()}
   const attrs=Object.fromEntries([...r.attributes].map(a=>[a.name,a.value]));
   const ok=want(result,attrs,exception);
   checks.push({title,ok,result,exception,attrs,effects});
 };
 const yes=(ret)=>ret===true;
 observe('Set attributes',null,r=>api.setAttrs(r,{fill:'red',width:20}),(x,a)=>yes(x)&&a.fill==='red'&&a.width==='20');
 observe('Move by selector',null,()=>api.translate('#r',5,7),(x,a)=>yes(x)&&a.transform==='translate(5, 7)');
 observe('Missing selectors',null,()=>[api.setAttrs('#nonexistent',{fill:'red'}),api.translate('#nonexistent',10,10)],(x,a)=>x?.length===2&&x.every(v=>v===false)&&Object.keys(a).length===1);
 observe('Repeat translation',null,()=>[api.translate('#r',5,7),api.translate('#r',10,10)],(x,a)=>x?.length===2&&x.every(yes)&&a.transform==='translate(5, 7) translate(10, 10)');
 observe('Booleans and numbers',null,()=>api.setAttrs('#r',{'data-ok':false,x:0,'stroke-width':1.5}),(x,a)=>yes(x)&&a['data-ok']==='false'&&a.x==='0'&&a['stroke-width']==='1.5');
 observe('Blank transform','  ',r=>api.translate(r,-2,3.5),(x,a)=>yes(x)&&a.transform==='translate(-2, 3.5)');
 observe('Keep scale','scale(2)',r=>api.translate(r,4,0),(x,a)=>yes(x)&&a.transform==='scale(2) translate(4, 0)');
 observe('Empty attributes',null,r=>api.setAttrs(r,{}),(x,a)=>yes(x)&&Object.keys(a).length===1);
 observe('Invalid selector',null,()=>api.translate('[',0,0),(_,a,e)=>e?.[0]==='SyntaxError');
 observe('Null target',null,()=>api.setAttrs(null,{fill:'red'}),(x,a)=>x===false&&Object.keys(a).length===1);
 observe('Selector recovery',null,()=>api.setAttrs('svg > rect#r',{fill:'navy'}),(x,a)=>yes(x)&&a.fill==='navy');
 observe('Event attribute guard',null,r=>api.setAttrs(r,{onclick:''}),(x,a,e)=>e?.[1]==='PAGE_METHOD'||x===true&&a.onclick==='');
 svg.remove();return checks;
}
