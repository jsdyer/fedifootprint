import test from "node:test";
import assert from "node:assert/strict";
import {summarize,comparison,ranked,percent,share,topShare,previousDate,preset,indexNames,recordPath} from "../web/model.mjs";
const ed={countries:[["Canada","a",2,12,10],["Canada","b",8,7,0],["France","a",4,40,30]]};
test("country and software counts preserve the proper denominator",()=>{
  assert.deepEqual(summarize(ed,"country","Canada").totals,{servers:10,users:19,active:10});
  assert.equal(comparison(ed,"Canada","a").serverShare,20);
  assert.equal(comparison(ed,"Canada","a").activeShare,100);
  assert.deepEqual(ranked(summarize(ed,"software","a"),"active").map(r=>r.name),["France","Canada"]);
});
test("absent pairs, reported zero, and no measurable denominator are distinct",()=>{
  assert.equal(comparison(ed,"France","b").row,null);
  assert.equal(comparison(ed,"Canada","b").activeShare,0);
  assert.equal(percent(share(0,0)),"—");
  assert.equal(topShare({top:[["example.test",6]],active:8}),75);
});
test("historical labels and deep selections are retained before or after presence",()=>{
  const archive={editions:{a:ed,b:{countries:[["Réunion","new",1,0,0]]}}};
  assert.deepEqual(indexNames(archive,"country"),["Canada","France","Réunion"]);
  assert.equal(recordPath("countries","Réunion"),"records/countries/reunion/");
  assert.equal(previousDate(["a","b"],"a"),null);
  assert.equal(new URLSearchParams(preset("a","Réunion","The Netherlands","new")).get("other"),"The Netherlands");
});

import {legendCountries} from "../scripts/hosting-mix.mjs";
test("hosting colours retain earlier countries, ignore missing rows and rank both measures",()=>{
  const groups = [
    [["A","soft",10,10,0], ["B","soft",1,4,4]],
    [["C","different",2,6,0]],
    [["C","soft",4,12,0], ["D","soft",1,4,0]]
  ];
  const weeks=groups.map(countries=>({summary:summarize({countries},"software","soft")}));
  assert.deepEqual(legendCountries(weeks),["B","A","C","D"]);
});

import {slice,histories,rankingPath} from "../web/model.mjs";
test("rankings share one export and preserve the filtered denominator",()=>{
  const global=slice(ed,"software");
  assert.equal(global.totals.active,40);
  assert.equal(global.rows[0].servers,6);
  assert.equal(slice(ed,"countries","software","a").rows[0].name,"France");
  assert.equal(slice(ed,"software","country","Canada").totals.active,10);
  assert.equal(slice(ed,"software","country","Other"),null);
});
test("domain histories never substitute country totals or turn absence into zero",()=>{
  const data=(top,countries)=>({countries,servers:{country:{Canada:{active:57,top}}},
    sources:{servers:{url:"directory"},countries:{url:"country"}}});
  const weeks={a:data([["host",23]],ed.countries),b:data([],[])};
  const series=histories(weeks,"domains","country","Canada")("host");
  assert.deepEqual(series.map(r=>r.row?.active),[23,undefined]);
  assert.equal(series[0].url,"directory");
  assert.equal(slice(weeks.a,"domains","country","Canada").totals.active,57);
  assert.deepEqual(histories(weeks,"software","country","Canada")("b").map(r=>r.row?.active),[0,undefined]);
});
test("new labels round trip through ranking links",()=>{
  const state={week:"new",view:"software",scope:"country",focus:"A & B",order:"servers"};
  const url=new URL(rankingPath(state),"https://example.org/");
  assert.equal(url.hash,"#rankings");
  assert.deepEqual(Object.fromEntries(url.searchParams),state);
});
