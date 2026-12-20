"use strict";
const SB="https://vpafkqvtnjcnawfoervl.supabase.co";
const KEY="sb_publishable_rbkYXBf2uODYKoxOdxgc6g_C2rKBLQI";
const ADMIN_EMAIL="laylal6894514+shawha@gmail.com";
const SKEY="shawha_admin_session";

function getSess(){try{return JSON.parse(localStorage.getItem(SKEY)||"null")}catch(e){return null}}
function setSess(s){try{localStorage.setItem(SKEY,JSON.stringify(s))}catch(e){}}
function clearSess(){try{localStorage.removeItem(SKEY)}catch(e){}}

async function signIn(password){
  const r=await fetch(SB+"/auth/v1/token?grant_type=password",{
    method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},
    body:JSON.stringify({email:ADMIN_EMAIL,password:password})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok){
    const raw=String(d.error_description||d.msg||d.error||"").toLowerCase();
    let m="كلمة السر غلط";
    if(raw.includes("invalid login"))m="كلمة السر غلط. اتأكد منها وجرّب تاني.";
    else if(raw.includes("email not confirmed"))m="الحساب محتاج تأكيد من الإدارة.";
    else if(raw.includes("too many")||raw.includes("rate limit"))m="محاولات كتير. استنى شوية وجرّب تاني.";
    else if(raw.includes("network")||raw.includes("failed"))m="مفيش اتصال بالإنترنت. جرّب تاني.";
    return {ok:false,msg:m};
  }
  setSess({at:d.access_token,rt:d.refresh_token,exp:Date.now()+(Number(d.expires_in||3600)-60)*1000});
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
  if(r.status===204)return null;
  const txt=await r.text();
  return txt?JSON.parse(txt):null;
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
