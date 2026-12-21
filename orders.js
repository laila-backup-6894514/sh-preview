"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"'`]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;","`":"&#96;"}[c]));
const f=n=>Number(n||0).toLocaleString("ar-EG",{maximumFractionDigits:2});
const money=n=>f(n)+" ج";
let timer=null;

(async function boot(){
  const t=await token();
  if(t)showApp();else showLogin();
})();
function showLogin(){$("loginBox").classList.remove("hide");$("app").classList.add("hide")}
function showApp(){$("loginBox").classList.add("hide");$("app").classList.remove("hide");load();if(!timer)timer=setInterval(load,30000)}
$("loginBtn").onclick=async()=>{
  const r=await signIn($("pw").value);
  if(r.ok){$("pw").value="";showApp()}else{$("loginMsg").textContent=r.msg||"كلمة السر غلط"}
};
$("pw").addEventListener("keydown",e=>{if(e.key==="Enter")$("loginBtn").click()});

async function load(){
  try{
    const rows=await api("/rest/v1/orders?select=*&order=created_at.desc&limit=100");
    render(rows||[]);
    $("hint").textContent="آخر تحديث: "+new Date().toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"})+" — بيتحدث لوحده كل ٣٠ ثانية";
  }catch(e){
    if(String(e.message)==="not-signed-in"){clearSess();showLogin();return}
    $("hint").textContent="مش قادر أجيب الطلبات: "+e.message;
  }
}
function ref(o){return o.order_no!=null?String(o.order_no):"—"}
function render(rows){
  const box=$("list");
  if(!rows.length){box.innerHTML='<div class="empty">مفيش طلبات لسه.</div>';return}
  box.innerHTML=rows.map(o=>{
    const when=new Intl.DateTimeFormat("ar-EG",{timeZone:"Africa/Cairo",day:"numeric",month:"long",hour:"numeric",minute:"2-digit"}).format(new Date(o.created_at));
    const st=o.status==="done"?"done":"new";
    const items=(o.items||[]).map(x=>'<div class="line">• '+esc(x.name)+' × '+f(x.qty)+' = '+money(x.line)+'</div>').join("");
    const ph=String(o.phone||"").replace(/\D/g,"");
    return '<div class="card"><div class="top"><b>طلب #'+esc(ref(o))+'</b><span class="chip '+st+'">'+(st==="done"?"تم":"جديد")+'</span><span class="when">'+esc(when)+'</span></div>'+
      '<div class="line"><b>'+esc(o.customer_name)+'</b> — <span dir="ltr">'+esc(o.phone)+'</span></div>'+
      '<div class="line">'+(o.mode==="delivery"?"🛵 توصيل: "+esc(o.address||""):"🏪 استلام من المحل")+'</div>'+
      (o.note?'<div class="line">📝 '+esc(o.note)+'</div>':'')+
      '<div style="margin:8px 0;border-top:1px solid #e8dfd0;padding-top:8px">'+items+'</div>'+
      '<div class="tot">الإجمالي: '+money(o.total)+'</div>'+
      '<div class="acts"><a class="wa" href="https://wa.me/'+(ph.startsWith("0")?"2"+ph:ph)+'" target="_blank" rel="noopener noreferrer">واتساب العميل</a>'+
      '<a class="tel" href="tel:+'+(ph.startsWith("0")?"2"+ph:ph)+'">اتصال</a>'+
      '<button class="done" type="button" data-done="'+esc(o.id)+'" data-cur="'+esc(o.status||"new")+'">'+(st==="done"?"رجّعه جديد":"تم التسليم")+'</button>'+
      '<button class="del" type="button" data-del="'+esc(o.id)+'">امسح</button></div></div>';
  }).join("");
  box.querySelectorAll("[data-done]").forEach(b=>b.onclick=async()=>{
    const next=b.dataset.cur==="done"?"new":"done";
    try{await api("/rest/v1/orders?id=eq."+encodeURIComponent(b.dataset.done),{method:"PATCH",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify({status:next})});load()}
    catch(e){$("hint").textContent="مش قادر أحدّث: "+e.message}
  });
  try{
    var want=new URLSearchParams(location.search).get("order");
    if(want){
      var hit=box.querySelector('[data-del="'+want+'"]');
      if(hit){var card=hit.closest("div");if(card){card.style.outline="3px solid #f4a623";card.style.background="#fff8e8";card.scrollIntoView({block:"center"});}}
    }
  }catch(e){}
  box.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{
    if(!confirm("تمسح الطلب ده نهائي؟"))return;
    try{await api("/rest/v1/orders?id=eq."+encodeURIComponent(b.dataset.del),{method:"DELETE",headers:{"Prefer":"return=minimal"}});load()}
    catch(e){$("hint").textContent="مش قادر أمسح: "+e.message}
  });
}
