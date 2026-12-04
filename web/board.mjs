// The same accessible chart is rendered at build time and when controls change.
import {fmt,share,percent,named,recordPath,slice,histories,rankingPath} from "./model.mjs";
const n=(tag,attrs,...children)=>({tag,attrs,children:children.flat()});
const p=(...children)=>n("p",{},...children);
const a=(href,text)=>n("a",{href},text);
const mark=(amount,max,cls)=>n("span",{class:"track","aria-hidden":"true"},
  n("i",{class:cls,style:"width:"+(share(amount,max)??0)+"%"}));
const line=(amount,total,label,cls)=>n("div",{class:"score"},
  n("span",{},fmt(amount)+" "+label),mark(amount,total,cls),n("strong",{},percent(share(amount,total))));
const folder=scope=>scope==="country"?"countries":"software";

export function board(editions,state,root="./",limit=5,compact=false) {
  const {week,view,scope,focus,order}=state;
  const domains=view==="domains",software=view==="software";
  const data=slice(editions[week],view,scope,focus);
  const source=editions[week].sources[domains?"servers":"countries"].url;
  const area=focus ? (scope==="software"?named(focus):focus) : "Worldwide";
  const title=domains?"Largest reporting domains":software?"Which software has the most "+(order==="servers"?"servers?":"active accounts?")
    :"Where are the most "+(order==="servers"?"servers hosted?":"active accounts hosted?");
  const content=[n("p",{class:"eyebrow"},area+" · "+week),n("h3",{},title)];
  if(!data)content.push(p("No matching record in this export. Try a different week or selection."));
  else {
    const {totals:t,rows}=data;
    if(domains){
      const top=rows.reduce((sum,r)=>sum+r.active,0);
      content.push(p(fmt(t.reporting)+" of "+fmt(t.servers)+" listed domains reported activity. "+
        (t.active>0?"The largest "+rows.length+" held "+percent(share(top,t.active))+" of "+fmt(t.active)+" reported monthly active accounts.":"There was no positive reported activity to rank.")));
    }else{
      content.push(p("Each bar runs from 0 to 100% of the selected group. Totals are "+fmt(t.servers)+" servers and "+fmt(t.active)+" monthly active accounts."));
      rows.sort((a,b)=>b[order]-a[order] || a.name.localeCompare(b.name));
    }
    const history=histories(editions,view,scope,focus);
    const item=r=>{
      const label=software?named(r.name):r.name;
      const nextScope=software?"software":"country",nextView=software?"countries":"software";
      const details=n("details",{},n("summary",{},label+" · weekly history"),
        p("Monthly active accounts by export. Bars use the largest count below. Windows overlap, so a rise cannot tell us how many people joined."),
        ()=>historyRows(history(r.name),state,root));
      const links=domains?[]:[p(a(root+rankingPath({week,view:nextView,scope:nextScope,focus:r.name,order}),software?"Hosting countries":"Software here"),
        " · ",a(root+rankingPath({week,view:"domains",scope:nextScope,focus:r.name}),"Largest domains"),
        " · ",a(root+recordPath(folder(nextScope),r.name),"Full record"))];
      return n("li",{},n("div",{class:"pair"},n("strong",{},label),n("div",{},
        domains?[]:[line(r.servers,t.servers,"servers","server")],line(r.active,t.active,"active accounts","activity"))),details,...links);
    };
    content.push(n("ol",{class:"leaders"},rows.slice(0,limit).map(item)));
    if(rows.length>limit && !compact)content.push(n("details",{class:"rest"},n("summary",{},"Show the other "+fmt(rows.length-limit)+" entries"),
      ()=>[n("ol",{class:"leaders",start:String(limit+1)},rows.slice(limit).map(item))]));
  }
  content.push(p(domains?"CoolCode retains up to five directory domains with positive counts per group. A missing domain may simply be outside that group’s five largest. Unreported activity is unknown."
    :"These shares use the country export. Hosting describes the server’s location. A person can have several accounts. A dash means there is no measurable share."),
    p(a(root+recordPath("weeks",week),"Weekly record")," · ",a(source,domains?"FediDB directory file":"FediDB country and software file"),
      focus?[" · ",a(root+rankingPath({week,view,order}),"Show worldwide ranking")]:[]));
  return n("article",{class:"board"},content);
}
function historyRows(rows,state,root){
  const max=Math.max(...rows.map(r=>r.row?.active??0));
  return rows.map(({week,row,url})=>n("div",{class:"history"},
    a(root+rankingPath({...state,week}),week),
    row?mark(row.active,max,"activity"):n("span",{}),
    row?fmt(row.active):state.view==="domains"?"Outside list":"No row",a(url,"File")));
}
