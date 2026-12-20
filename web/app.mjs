import {comparison,change,fmt,named,percent,preset,previousDate,recordPath} from "./model.mjs";
import {board} from "./board.mjs";
import {indexNames,rankingPath} from "./model.mjs";
const get=id=>document.getElementById(id);
const create=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el};
const anchor=(url,label)=>{const a=create("a",label);a.href=url;return a};
function card(current,prior,previous,week) {
  const el=create("article",null,"card");
  el.append(create("h3",current.country));
  if(current.row){
    for(const [label,part,denominator,value,style] of [
      ["Server share",current.row.servers,current.totals.servers,current.serverShare,""],
      ["Monthly active account share",current.row.active,current.totals.active,current.activeShare,"active"]]){
      const metric=create("div",null,"metric");
      metric.append(create("span",label),create("strong",percent(value)));
      const bar=create("div",null,"bar "+style),fill=create("span");fill.style.width=(value||0)+"%";bar.append(fill);
      el.append(metric,bar,create("p",fmt(part)+" of "+fmt(denominator),"detail"));
    }
    const delta=previous && prior?.row ? "Since "+previous+": "+change(current.row.servers-prior.row.servers)+" servers, "+change(current.row.active-prior.row.active)+" monthly active accounts." : "No earlier matching observation for this comparison.";
    el.append(create("p",delta,"detail"));
  }else el.append(create("p","This country/software pair has no published row in the selected export."));
  const links=create("div",null,"country-links");
  const route=rankingPath({week,view:"software",scope:"country",focus:current.country});
  const rank=anchor(route,"Rank software here");
  rank.setAttribute("aria-label","Rank software in "+current.country+" for "+week);
  links.append(anchor("./"+recordPath("countries",current.country),"Read the country record"),rank);
  el.append(links);
  return el;
}
try {
  const req=await fetch("./data/archive.json");if(!req.ok)throw Error();
  const {editions}=await req.json(),dates=Object.keys(editions).sort();
  const params=new URLSearchParams(location.search),fields=["week","country","other","software"];
  function restore() {
    for(const field of fields){
      const el=get(field), value=params.get(field);
      if(value && [...el.options].some(o=>o.value===value))el.value=value;
    }
  }
  function draw(write=false){
    const [week,country,other,software]=fields.map(k=>get(k).value),prev=previousDate(dates,week);
    get("earlier").disabled=!prev;
    get("later").disabled=week===dates.at(-1);
    const cards=create("div",null,"cards");
    for(const c of new Set([country,other]))cards.append(card(comparison(editions[week],c,software),prev&&comparison(editions[prev],c,software),prev,week));
    const lead=create("p",named(software)+" · "+week+" · share within each hosting country","resultlead");
    const nav=create("p");nav.append(anchor("./"+recordPath("software",software),"Explore "+named(software)),document.createTextNode(" · "),anchor("./"+recordPath("weeks",week),"See this weekly export"));
    lead.setAttribute("role","status");
    nav.append(" · ",anchor(editions[week].sources.countries.url,"FediDB source (.json.gz)"));
    get("result").replaceChildren(lead,cards,nav);
    if(write) history.replaceState(null,"",preset(week,country,other,software));
  }
  function step(offset){
    const date=dates[dates.indexOf(get("week").value)+offset];
    if(!date)return;
    get("week").value=date;
    draw(true);
  }
  get("earlier").addEventListener("click",()=>step(-1));
  get("later").addEventListener("click",()=>step(1));
  restore();draw();
  rankings(editions,dates,params);
  for(const name of fields)get(name).addEventListener("change",()=>draw(true));
}catch{get("notice").textContent="Interactive selections could not load. Check the date and labels on the saved examples or open the published records."}

function element(node){
  if(typeof node==="string")return document.createTextNode(node);
  const el=create(node.tag);
  for(const [key,value] of Object.entries(node.attrs))el.setAttribute(key,value);
  for(const child of node.children){
    if(typeof child==="function"){
      // Long rankings and older weeks are only needed when a visitor expands them.
      const reveal=()=>{if(!el.open)return;el.removeEventListener("toggle",reveal);el.append(...child().map(element));};
      el.addEventListener("toggle",reveal);
    }else el.append(element(child));
  }
  return el;
}
function rankings(editions,dates,params){
  const names={country:indexNames({editions},"country"),software:indexNames({editions},"software")};
  const set=(id,value)=>{
    if([...get(id).options].some(o=>o.value===value))get(id).value=value;
  };
  for(const id of ["view","scope","order"])set(id,params.get(id));
  set("rank-week",params.get("week"));
  function draw(focus,write){
    const view=get("view").value,week=get("rank-week").value,order=get("order").value;
    const domains=view==="domains";
    const group=domains?get("scope").value:view==="countries"?"software":"country";
    get("scope-label").hidden=!domains;
    get("order-label").hidden=domains;
    get("focus-label").hidden=group==="all";
    get("focus-label").querySelector("span").textContent=group==="country"?"Hosting country":"Software";
    const options=(names[group]??[]).map(v=>new Option(group==="software"?named(v):v,v));
    if(!domains)options.unshift(new Option(group==="country"?"All countries":"All software",""));
    get("focus").replaceChildren(...options);
    if(domains)set("focus",group==="country"?"Canada":"mastodon");
    set("focus",focus);
    focus=get("focus").value;
    const state={week,view,order,scope:focus?group:"all",focus};
    get("rank-result").replaceChildren(element(board(editions,state)));
    if(write)history.replaceState(null,"",rankingPath(state));
  }
  draw(params.get("focus"),false);
  get("rank-controls").hidden=false;
  get("rank-controls").addEventListener("change",event=>{
    draw(["scope","view"].includes(event.target.id)?null:get("focus").value,true);
  });
  if(location.hash==="#rankings")get("rankings").scrollIntoView();
}
