"use strict";
const SB="https://vpafkqvtnjcnawfoervl.supabase.co";
const KEY="sb_publishable_rbkYXBf2uODYKoxOdxgc6g_C2rKBLQI";
const ADMIN_EMAIL="laylal6894514+shawha@gmail.com";
const SKEY="shawha_admin_session";

function getSess(){try{return JSON.parse(localStorage.getItem(SKEY)||"null")}catch(e){return null}}
function setSess(s){try{localStorage.setItem(SKEY,JSON.stringify(s))}catch(e){}}
function clearSess(){try{localStorage.removeItem(SKEY)}catch(e){}}

async function signIn(password){
  var r,d;
  try{
    r=await fetch(SB+"/functions/v1/login",{
      method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},
      body:JSON.stringify({password:password,ua:(navigator.userAgent||"").slice(0,120)})});
    d=await r.json().catch(function(){return {}});
  }catch(e){ return {ok:false,msg:"مفيش اتصال بالإنترنت. جرّب تاني."}; }
  if(r.status===429){
    var mins=Number(d.retry_after||15)||15;
    return {ok:false,msg:"محاولات دخول كتير غلط. استنى "+mins+" دقيقة وجرّب تاني."};
  }
  if(!r.ok){
    var raw=String(d.error_description||d.msg||d.error||"").toLowerCase();
    var m="كلمة السر غلط";
    if(raw.indexOf("too many")>-1||raw.indexOf("rate limit")>-1)m="محاولات كتير. استنى شوية وجرّب تاني.";
    else m="كلمة السر غلط. اتأكد منها وجرّب تاني.";
    return {ok:false,msg:m};
  }
  var t=d.session||d;
  if(!t||!t.access_token)return {ok:false,msg:"حصلت مشكلة في الدخول. جرّب تاني."};
  setSess({at:t.access_token,rt:t.refresh_token,exp:Date.now()+(Number(t.expires_in||3600)-60)*1000});
  return {ok:true};
}

async function refreshSession(){
  const s=getSess();
  if(!s||!s.rt)return null;
  const r=await fetch(SB+"/auth/v1/token?grant_type=refresh_token",{
    method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},
    body:JSON.stringify({refresh_token:s.rt})});
  if(!r.ok){clearSess();return null}
  const d=await r.json().catch(()=>null);
  if(!d||!d.access_token){clearSess();return null}
  const ns={at:d.access_token,rt:d.refresh_token||s.rt,exp:Date.now()+(Number(d.expires_in||3600)-60)*1000};
  setSess(ns);return ns;
}

async function token(){
  let s=getSess();
  if(!s)return null;
  if(Date.now()>s.exp){s=await refreshSession();if(!s)return null}
  return s.at;
}

async function api(path,opts){
  let t=await token();
  if(!t)throw new Error("not-signed-in");
  opts=opts||{};
  const headers=Object.assign({apikey:KEY,Authorization:"Bearer "+t},opts.headers||{});
  let r=await fetch(SB+path,Object.assign({},opts,{headers:headers}));
  if(r.status===401){
    const s=await refreshSession();
    if(!s)throw new Error("not-signed-in");
    headers.Authorization="Bearer "+s.at;
    r=await fetch(SB+path,Object.assign({},opts,{headers:headers}));
  }
  if(!r.ok){
    let msg="خطأ "+r.status;
    try{const d=await r.json();msg=d.message||d.error_description||d.hint||msg}catch(e){}
    throw new Error(msg);
  }
  if(r.status===204){purgeCache(opts.method);return null}
  const txt=await r.text();
  purgeCache(opts.method);
  return txt?JSON.parse(txt):null;
}

function purgeCache(method){
  try{
    if(!method||String(method).toUpperCase()==="GET")return;
    fetch("/api/purge?key=f02edfadf4520861837131178c7edbbd408e&t="+Date.now(),{cache:"no-store"}).catch(()=>{});
  }catch(e){}
}

async function changePassword(current,next){
  const t=await token();
  if(!t)throw new Error("not-signed-in");
  // verify current password first
  const v=await fetch(SB+"/auth/v1/token?grant_type=password",{
    method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},
    body:JSON.stringify({email:ADMIN_EMAIL,password:current})});
  if(!v.ok)throw new Error("كلمة السر الحالية غلط");
  const r=await fetch(SB+"/auth/v1/user",{method:"PUT",
    headers:{apikey:KEY,Authorization:"Bearer "+t,"Content-Type":"application/json"},
    body:JSON.stringify({password:next})});
  if(!r.ok){let m="مش قادر أغير كلمة السر";try{const d=await r.json();m=d.msg||d.message||d.error_description||m}catch(e){}throw new Error(m)}
  clearSess();
}
