import test from "node:test";
import assert from "node:assert/strict";
import {watchVerifiedAdmin} from "../src/firebase/verifiedAdmin.js";
const snapshot=(data,{cache=false,pending=false}={})=>({data:()=>data,exists:()=>!!data,metadata:{fromCache:cache,hasPendingWrites:pending}});
function setup(hint){
  const seen=[],listeners=[],ready=[],denied=[];
  let link,linkError,linkStopped=false;
  const stop=watchVerifiedAdmin({
    hint,
    listenLink:(next,error)=>{seen.push("link");link=next;linkError=error;return()=>{linkStopped=true}},
    listenProfile:(id,next,error)=>{seen.push(id);const sub={id,next,error,stopped:false};listeners.push(sub);return()=>{sub.stopped=true}},
    onPending:()=>seen.push("pending"),
    onProfile:(id,row)=>ready.push([id,row.data()]),
    onDeny:message=>denied.push(message)
  });
  return {seen,listeners,ready,denied,link,linkError,stop,isStopped:()=>linkStopped};
}
test("parallel listeners, no authorization until both server responses",()=>{
  const t=setup("a");
  assert(t.seen.includes("link")&&t.seen.includes("a"));
  const a=t.listeners[0];
  a.next(snapshot({name:"A"},{cache:true}));
  t.link(snapshot({adminId:"a"},{cache:true}));
  assert.equal(t.ready.length,0);
  a.next(snapshot({name:"A"}));
  assert.equal(t.ready.length,0);
  t.link(snapshot({adminId:"a"}));
  assert.deepEqual(t.ready,[["a",{name:"A"}]]);
  t.stop();
  assert(t.isStopped()&&a.stopped);
});
test("link-first waits for server profile, rejects optimistic writes",()=>{
  const t=setup("a");
  t.link(snapshot({adminId:"a"}));
  t.listeners[0].next(snapshot({name:"wrong"},{pending:true}));
  assert.equal(t.ready.length,0);
  t.listeners[0].next(snapshot({name:"confirmed"}));
  assert.deepEqual(t.ready,[["a",{name:"confirmed"}]]);
  t.stop();
});
test("stale signed hint cannot select a different account; relink waits for actual profile",()=>{
  const t=setup("a");
  const a=t.listeners[0];
  a.next(snapshot({name:"Old"}));
  t.link(snapshot({adminId:"b"}));
  assert(a.stopped);
  assert.equal(t.ready.length,0);
  a.next(snapshot({name:"late"}));
  t.listeners[1].next(snapshot({name:"New"}));
  assert.deepEqual(t.ready,[["b",{name:"New"}]]);
  t.link(snapshot(undefined));
  assert.equal(t.denied.length,1);
  t.listeners[1].next(snapshot({name:"late"}));
  assert.equal(t.ready.length,1);
  t.stop();
});
test("old token fallback and live permission updates",()=>{
  const t=setup(undefined);
  assert.deepEqual(t.seen,["link"]);
  t.link(snapshot({adminId:"a"}));
  t.listeners[0].next(snapshot({status:"Active"}));
  t.listeners[0].next(snapshot({status:"Inactive"}));
  assert.deepEqual(t.ready,[["a",{status:"Active"}],["a",{status:"Inactive"}]]);
  t.linkError();
  assert.equal(t.denied.length,1);
  t.stop();
});
test("speculative errors do not grant access, retry with confirmed link, stop late callbacks",()=>{
  const t=setup("a");
  t.listeners[0].error();
  assert.equal(t.ready.length,0);
  t.link(snapshot({adminId:"a"}));
  assert.equal(t.listeners.length,2);
  t.listeners[1].error();
  assert.equal(t.denied.length,1);
  t.stop();
  t.listeners[1].next(snapshot({status:"Active"}));
  t.link(snapshot({adminId:"a"}));
  assert.equal(t.ready.length,0);
});
