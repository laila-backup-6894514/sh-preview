"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"'`]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;","`":"&#96;"}[c]));
const f=n=>Number(n||0).toLocaleString("ar-EG",{maximumFractionDigits:2});
const SECTIONS={frozen:"مجمدات",snacks:"مقرمشات وتسالي"};

let PRODUCTS=[], BUNDLES=[], SETTINGS=null, editing=null, photoUrl="", photoList=[], editBundle=null, bSel=new Map(), bCustom=[], cPhotoUrl="";

function msg(text,ok){
  const m=$("msg");
  m.className="msg "+(ok?"ok":"er");
  m.textContent=text;
  clearTimeout(m._t);
  m._t=setTimeout(()=>{m.className="msg";m.textContent=""},4500);
  m.scrollIntoView({block:"center",behavior:"smooth"});
}

/* ---------- boot ---------- */
(async function boot(){
  const t=await token();
  if(t){showApp()}else{showLogin()}
})();
function showLogin(){$("loginBox").classList.remove("hide");$("app").classList.add("hide")}
function showApp(){
  $("loginBox").classList.add("hide");$("app").classList.remove("hide");
  loadProducts();loadSettings();loadBundles();pushInit();loadLoginLog();
}
$("loginBtn").onclick=async()=>{
  const pw=$("pw").value;
  if(!pw){$("loginMsg").className="msg er";$("loginMsg").textContent="اكتب كلمة السر";return}
  $("loginBtn").disabled=true;$("loginBtn").textContent="بيدخل...";
  const r=await signIn(pw);
  $("loginBtn").disabled=false;$("loginBtn").textContent="دخول";
  if(r.ok){$("loginMsg").className="msg";$("loginMsg").textContent="";$("pw").value="";showApp()}
  else{$("loginMsg").className="msg er";$("loginMsg").textContent=r.msg||"كلمة السر غلط"}
};
$("pw").addEventListener("keydown",e=>{if(e.key==="Enter")$("loginBtn").click()});
$("logout").onclick=()=>{clearSess();location.reload()};

/* ---------- tabs ---------- */
$("tabs").addEventListener("click",e=>{
  const b=e.target.closest("button[data-t]");if(!b)return;
  document.querySelectorAll("#tabs button").forEach(x=>x.classList.toggle("on",x===b));
  ["products","bundles","phones","delivery","telegram","password"].forEach(t=>$("tab-"+t).classList.toggle("hide",t!==b.dataset.t));
});

/* ---------- products ---------- */
async function loadProducts(){
  try{
    PRODUCTS=await api("/rest/v1/products?select=*&order=sort.asc,created_at.asc");
    renderProducts();
  }catch(e){msg(e.message==="not-signed-in"?"الجلسة انتهت، سجّل دخول تاني":"مش قادر أجيب الأصناف: "+e.message,false)}
}
function renderProducts(){
  const box=$("prodList");
  if(!PRODUCTS.length){box.innerHTML='<p style="color:#7d766a;font-size:13px">مفيش أصناف لسه. اضغط «أضف صنف جديد».</p>';return}
  box.innerHTML=PRODUCTS.map(p=>{
    const off=p.old_price&&Number(p.old_price)>Number(p.price);
    const img=p.photo?'<img src="'+esc(p.photo)+'" alt="">':esc((p.name||"؟").charAt(0));
    return '<div class="row"><div class="thumb">'+img+'</div><div class="t"><b>'+esc(p.name)+
      '<span class="tag">'+esc(SECTIONS[p.section]||"")+'</span>'+(off?'<span class="tag off">خصم</span>':'')+(p.active?'':'<span class="tag hid">مخفي</span>')+'</b>'+
      '<small>'+f(p.price)+' ج'+(off?' — قبل الخصم '+f(p.old_price)+' ج':'')+(p.note?' — '+esc(p.note):'')+'</small></div>'+
      '<button class="btn gh sm" type="button" data-edit="'+esc(p.id)+'">تعديل</button></div>';
  }).join("");
  box.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openForm(PRODUCTS.find(p=>String(p.id)===b.dataset.edit)));
}
$("newProduct").onclick=()=>openForm(null);
$("cancelProduct").onclick=()=>{$("formCard").classList.add("hide");editing=null};
function openForm(p){
  editing=p||null;
  photoList=p?(Array.isArray(p.photos)&&p.photos.length?p.photos.slice():(p.photo?[p.photo]:[])):[];
  photoUrl=photoList[0]||"";
  $("formTitle").textContent=p?"تعديل صنف":"صنف جديد";
  $("fName").value=p?p.name:"";
  $("fSection").value=p?p.section:"frozen";
  $("fPrice").value=p?p.price:"";
  $("fOld").value=p&&p.old_price?p.old_price:"";
  let unit=(p&&p.price_after_weight)?"paw":((p&&p.unit)||"kg");
  if(!p){unit="kg";}
  $("unitBox").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.u===unit));
  $("unitBox").dataset.v=unit;
  $("fAllowAmt").value=(p&&p.allow_amount===false)?"0":"1";
  $("fCartonQty").value=p&&p.carton_qty?p.carton_qty:"";
  $("fCartonGrams").value=p&&p.carton_grams?p.carton_grams:"";
  const syncCartonFields=()=>{
    const u=$("unitBox").dataset.v||"kg";
    $("fCartonQtyWrap").style.display=(u==="piece")?"":"none";
    $("fCartonGramsWrap").style.display=(u==="kg")?"":"none";
    const pw=document.getElementById("pawNote"); if(pw)pw.style.display=(u==="paw")?"":"none";
    const fPrice=document.getElementById("fPrice"); if(fPrice)fPrice.closest(".fld").style.opacity=(u==="paw")?"0.65":"";
    const cp=document.getElementById("fCartonPrice"); if(cp){const w=cp.closest(".fld"); if(w)w.style.display=(u==="paw")?"none":"";}
  };
  syncCartonFields();
  $("fCartonPrice").value=p&&p.carton_price?p.carton_price:"";
  const toLocal=v=>{if(!v)return "";const d=new Date(v);const pad=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"T"+pad(d.getHours())+":"+pad(d.getMinutes())};
  $("fStart").value=p?toLocal(p.offer_start):"";
  $("fEnd").value=p?toLocal(p.offer_end):"";
  $("fNote").value=p?p.note:"";
  $("fSort").value=p?p.sort:0;
  $("fPhoto").value="";
  setActive(p?!!p.active:true);
  drawPhotoPrev();
  $("delProduct").classList.toggle("hide",!p);
  $("formCard").classList.remove("hide");
  $("formCard").scrollIntoView({behavior:"smooth",block:"start"});
}
function setActive(v){$("fActive").classList.toggle("on",v);$("fActiveL").textContent=v?"ظاهر":"مخفي";$("fActive").dataset.v=v?"1":"0"}
$("fActive").onclick=()=>setActive($("fActive").dataset.v!=="1");
function drawPhotoPrev(){
  const box=$("photoPrev");
  if(!photoList.length){box.innerHTML='';return}
  const n=photoList.length;
  box.innerHTML='<div class="pgrid">'+photoList.map((u,i)=>
    '<div class="pcell">'+(i===0?'<span class="pfirst">الأولى</span>':'')+
      '<img src="'+esc(u)+'" alt="">'+
      '<div class="pctl">'+
        (i>0?'<button type="button" data-pmv="'+i+'" data-dir="-1" aria-label="قدّم الصورة">→</button>':'')+
        (i<n-1?'<button type="button" data-pmv="'+i+'" data-dir="1" aria-label="أخّر الصورة">←</button>':'')+
        '<button type="button" class="del" data-pdel="'+i+'" aria-label="امسح الصورة">✕</button>'+
      '</div>'+
    '</div>').join('')+'</div>'+
    '<div class="hint">'+f(n)+' صورة. أول صورة هي اللي بتظهر في الكارت، والباقي بيتحرّك عليه بالسحب في الموقع.<br>← → ترتيب الصور · ✕ مسح صورة</div>';
  box.querySelectorAll("[data-pmv]").forEach(b=>b.onclick=()=>{
    const i=+b.dataset.pmv,d=+b.dataset.dir,j=i+d;
    if(j<0||j>=photoList.length)return;
    const t=photoList[i];photoList[i]=photoList[j];photoList[j]=t;
    photoUrl=photoList[0]||"";drawPhotoPrev();
  });
  box.querySelectorAll("[data-pdel]").forEach(b=>b.onclick=()=>{
    photoList.splice(+b.dataset.pdel,1);
    photoUrl=photoList[0]||"";drawPhotoPrev();
  });
}
$("fPhoto").onchange=async()=>{
  const files=Array.from($("fPhoto").files||[]);
  if(!files.length)return;
  const box=$("photoPrev");
  const added=[];let fail=0;
  for(let i=0;i<files.length;i++){
    box.innerHTML='<div class="hint">برفع صورة '+f(i+1)+' من '+f(files.length)+'...</div>';
    try{
      const blob=await compress(files[i]);
      const t=await token();
      const name="p-"+Date.now()+"-"+Math.random().toString(36).slice(2,7)+".jpg";
      const r=await fetch(SB+"/storage/v1/object/photos/"+name,{method:"POST",
        headers:{apikey:KEY,Authorization:"Bearer "+t,"Content-Type":"image/jpeg","x-upsert":"true","cache-control":"31536000"},
        body:blob});
      if(!r.ok)throw new Error("upload "+r.status);
      photoList.push(SB+"/storage/v1/object/public/photos/"+name);
      added.push(Math.round(blob.size/1024));
    }catch(e){fail++}
  }
  $("fPhoto").value="";
  photoUrl=photoList[0]||"";
  drawPhotoPrev();
  if(fail)msg(f(fail)+" صورة مفلحتش تترفع، جرّب ترفعها تاني",false);
  else if(added.length)msg("تم رفع "+f(added.length)+" صورة ("+f(Math.min.apply(null,added))+"–"+f(Math.max.apply(null,added))+" كيلوبايت)",true);
};
function compress(file){
  if(window.shawhaPrepPhoto) return window.shawhaPrepPhoto(file);
  return new Promise((res,rej)=>{const i=new Image();i.onload=()=>{const c=document.createElement("canvas");c.width=i.width;c.height=i.height;const x=c.getContext("2d");x.drawImage(i,0,0);c.toBlob(b=>b?res(b):rej(new Error("blob")),"image/jpeg",0.8)};i.onerror=rej;i.src=URL.createObjectURL(file)});
}
$("saveProduct").onclick=async()=>{
  const name=$("fName").value.trim(), section=$("fSection").value;
  const price=Number($("fPrice").value), old=Number($("fOld").value);
  const note=$("fNote").value.trim(), sort=Number($("fSort").value)||0;
  if(name.length<2){msg("اكتب اسم الصنف",false);return}
  const toISO=v=>v?new Date(v).toISOString():null;
  const mode=$("unitBox").dataset.v||"kg";
  const unit=(mode==="paw")?"piece":mode;
  const paw=(mode==="paw");
  const allowAmt=$("fAllowAmt").value==="1";
  const cQty=(unit==="kg")?0:(Number($("fCartonQty").value)||0);
  const cGrams=(unit==="kg")?(Number($("fCartonGrams").value)||0):0;
  let cPrice=Number($("fCartonPrice").value)||0;
  let unitPrice=price;
  if(cQty>0&&cPrice>0&&!price){unitPrice=Math.round((cPrice/cQty)*100)/100;}
  if(cQty>0&&unitPrice>0&&!cPrice){cPrice=Math.round(unitPrice*cQty*100)/100;}
  if(!paw&&!(unitPrice>0)){msg("اكتب سعر الصنف، أو عدد القطع في الكرتونة وسعر الكرتونة",false);return}
  if(old&&!(old>unitPrice)){msg("السعر قبل الخصم لازم يكون أكبر من السعر الحالي",false);return}
  if(paw&&!(unitPrice>0))unitPrice=0;
  const body={name:name,section:section,price:unitPrice,unit:unit,allow_amount:allowAmt,carton_qty:cQty||null,carton_grams:cGrams||null,carton_price:cPrice||null,price_after_weight:paw,old_price:old?old:null,offer_start:toISO($("fStart").value),offer_end:toISO($("fEnd").value),note:note,photo:photoList[0]||"",photos:photoList.slice(),sort:sort,active:$("fActive").dataset.v==="1"};
  const btn=$("saveProduct");btn.disabled=true;btn.textContent="بيحفظ...";
  try{
    if(editing){await api("/rest/v1/products?id=eq."+encodeURIComponent(editing.id),{method:"PATCH",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(body)})}
    else{await api("/rest/v1/products",{method:"POST",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(body)})}
    $("formCard").classList.add("hide");editing=null;
    await loadProducts();msg("تم الحفظ ✓",true);
  }catch(e){msg("مش قادر أحفظ: "+e.message,false)}
  btn.disabled=false;btn.textContent="حفظ";
};
$("delProduct").onclick=async()=>{
  if(!editing)return;
  if(!confirm("متأكد إنك عايز تمسح «"+editing.name+"»؟ مفيش رجوع."))return;
  try{
    await api("/rest/v1/products?id=eq."+encodeURIComponent(editing.id),{method:"DELETE",headers:{"Prefer":"return=minimal"}});
    $("formCard").classList.add("hide");editing=null;await loadProducts();msg("الصنف اتمسح",true);
  }catch(e){msg("مش قادر أمسح: "+e.message,false)}
};


/* ---------- bundles ---------- */
async function loadBundles(){
  try{BUNDLES=await api("/rest/v1/bundles?select=*&order=sort.asc,created_at.asc");renderBundles()}
  catch(e){msg("مش قادر أجيب العروض: "+e.message,false)}
}
function bOrig(b){return (b.items||[]).reduce((a,x)=>{const p=PRODUCTS.find(q=>String(q.id)===String(x.id));return a+(p&&!p.price_after_weight?Number(p.price)*Number(x.qty||1):0)},0)}
function renderBundles(){
  const box=$("bundleList");
  if(!BUNDLES.length){box.innerHTML='<p style="color:#7d766a;font-size:13px">مفيش عروض لسه. اضغط «عرض جديد».</p>';return}
  box.innerHTML=BUNDLES.map(b=>{
    const orig=bOrig(b),save=Math.max(0,orig-Number(b.price));
    return '<div class="row"><div class="t"><b>'+esc(b.name)+(b.active?'':'<span class="tag hid">موقوف</span>')+'</b>'+
      '<small>'+f(b.price)+' ج'+(save>0?' — بدل '+f(orig)+' ج (توفير '+f(save)+' ج)':'')+' — '+(b.items||[]).length+' أصناف</small></div>'+
      '<button class="btn gh sm" type="button" data-bedit="'+esc(b.id)+'">تعديل</button></div>';
  }).join("");
  box.querySelectorAll("[data-bedit]").forEach(x=>x.onclick=()=>openBundleForm(BUNDLES.find(b=>String(b.id)===x.dataset.bedit)));
}
function toLocal(v){if(!v)return "";const d=new Date(v);const pad=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"T"+pad(d.getHours())+":"+pad(d.getMinutes())}
function setBSw(on){const b=$("bActive");b.classList.toggle("on",!!on);$("bActiveL").textContent=on?"ظاهر":"موقوف";b.dataset.v=on?"1":"0"}
$("bActive").onclick=()=>setBSw($("bActive").dataset.v!=="1");
$("newBundle").onclick=()=>openBundleForm(null);
$("cancelBundle").onclick=()=>{$("bundleForm").classList.add("hide");editBundle=null};
$("bSearch").addEventListener("input",()=>renderPicker($("bSearch").value));
function openBundleForm(b){
  editBundle=b||null;bSel=new Map();
  $("bundleTitle").textContent=b?"تعديل عرض":"عرض جديد";
  $("bName").value=b?b.name:"";
  $("bPrice").value=b?b.price:"";
  $("bStart").value=b?toLocal(b.starts_at):"";
  $("bEnd").value=b?toLocal(b.ends_at):"";
  setBSw(b?b.active!==false:true);
  bCustom=[];
  if(b)for(const x of (b.items||[])){if(x&&x.custom)bCustom.push({custom:true,name:x.name||"",price:Number(x.price)||0,qty:Number(x.qty)||1,photo:x.photo||""});else bSel.set(String(x.id),Number(x.qty)||1)}
  renderCustom();
  $("bSearch").value="";
  renderPicker("");
  $("delBundle").classList.toggle("hide",!b);
  $("bundleForm").classList.remove("hide");
  $("bundleForm").scrollIntoView({behavior:"smooth",block:"start"});
}
function renderPicker(q){
  const term=String(q||"").trim();
  const list=PRODUCTS.filter(p=>!term||String(p.name).includes(term));
  $("bPicker").innerHTML=list.map(p=>{
    const on=bSel.has(String(p.id));
    return '<div class="row" style="padding:7px 0"><div class="t"><b style="font-size:13.5px">'+esc(p.name)+'</b><small>'+f(p.price)+' ج</small></div>'+
      (on?'<input type="number" min="1" step="1" value="'+bSel.get(String(p.id))+'" data-bqty="'+esc(p.id)+'" style="width:64px;border:1px solid var(--line);border-radius:8px;padding:6px;text-align:center">':'')+
      '<button class="btn '+(on?'gh':'pri')+' sm" type="button" data-btog="'+esc(p.id)+'">'+(on?'شيل':'ضيف')+'</button></div>';
  }).join("")||'<p style="font-size:13px;color:#7d766a">مفيش صنف بالاسم ده</p>';
  $("bPicker").querySelectorAll("[data-btog]").forEach(btn=>btn.onclick=()=>{
    const id=btn.dataset.btog;
    if(bSel.has(id))bSel.delete(id);else bSel.set(id,1);
    renderPicker($("bSearch").value);recalcBundle();
  });
  $("bPicker").querySelectorAll("[data-bqty]").forEach(inp=>inp.oninput=()=>{
    const v=Math.max(1,Math.floor(Number(inp.value)||1));bSel.set(inp.dataset.bqty,v);recalcBundle();
  });
  recalcBundle();
}
function recalcBundle(){
  let orig=0;
  for(const [id,q] of bSel){const p=PRODUCTS.find(x=>String(x.id)===id);if(p&&!p.price_after_weight)orig+=Number(p.price)*q}
  for(const c of bCustom)orig+=Number(c.price||0)*Number(c.qty||1);
  const price=Number($("bPrice").value)||0;
  $("bOrig").textContent=f(orig)+" ج";
  $("bSave").textContent=f(Math.max(0,orig-price))+" ج";
}
$("bPrice").addEventListener("input",recalcBundle);
$("saveBundle").onclick=async()=>{
  const name=$("bName").value.trim(), price=Number($("bPrice").value);
  if(name.length<2){msg("اكتب اسم العرض",false);return}
  if(!(price>0)){msg("اكتب سعر العرض",false);return}
  if(!bSel.size&&!bCustom.length){msg("ضيف صنف واحد على الأقل",false);return}
  const items=[...bSel].map(([id,qty])=>({id:id,qty:qty}))
    .concat(bCustom.map(c=>({custom:true,name:c.name,price:c.price,qty:c.qty,photo:c.photo||""})));
  const body={name:name,price:price,items:items,active:$("bActive").dataset.v==="1",
    starts_at:$("bStart").value?new Date($("bStart").value).toISOString():null,
    ends_at:$("bEnd").value?new Date($("bEnd").value).toISOString():null};
  try{
    if(editBundle)await api("/rest/v1/bundles?id=eq."+encodeURIComponent(editBundle.id),{method:"PATCH",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(body)});
    else await api("/rest/v1/bundles",{method:"POST",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(body)});
    $("bundleForm").classList.add("hide");editBundle=null;await loadBundles();msg("العرض اتحفظ",true);
  }catch(e){msg("مش قادر أحفظ العرض: "+e.message,false)}
};
$("delBundle").onclick=async()=>{
  if(!editBundle)return;
  if(!confirm("متأكد إنك عايز تمسح عرض «"+editBundle.name+"»؟"))return;
  try{await api("/rest/v1/bundles?id=eq."+encodeURIComponent(editBundle.id),{method:"DELETE",headers:{"Prefer":"return=minimal"}});
    $("bundleForm").classList.add("hide");editBundle=null;await loadBundles();msg("العرض اتمسح",true);
  }catch(e){msg("مش قادر أمسح العرض: "+e.message,false)}
};


/* ---------- custom bundle items ---------- */
function renderCustom(){
  const box=$("bCustomList");
  if(!box)return;
  box.innerHTML=bCustom.map((c,i)=>'<div class="row" style="padding:7px 0">'+
    '<div class="thumb">'+(c.photo?'<img src="'+esc(c.photo)+'" alt="">':'ج')+'</div>'+
    '<div class="t"><b style="font-size:13.5px">'+esc(c.name)+'<span class="tag off">خاص بالعرض</span></b><small>'+f(c.price)+' ج × '+f(c.qty)+'</small></div>'+
    '<button class="btn dg sm" type="button" data-cdel="'+i+'">امسح</button></div>').join("");
  box.querySelectorAll("[data-cdel]").forEach(b=>b.onclick=()=>{bCustom.splice(Number(b.dataset.cdel),1);renderCustom();recalcBundle()});
}
$("addCustom").onclick=()=>{
  $("customForm").classList.remove("hide");
  $("cName").value="";$("cPrice").value="";$("cQty").value="1";$("cPhoto").value="";cPhotoUrl="";$("cPhotoPrev").innerHTML="";
  $("cName").focus();
};
$("cancelCustom").onclick=()=>$("customForm").classList.add("hide");
$("cPhoto").onchange=()=>{
  const fl=$("cPhoto").files||[];if(!fl.length)return;
  const file=fl[0], extra=fl.length-1;
  $("cPhotoPrev").textContent="بنجهز الصورة...";
  compress(file).then(async blob=>{
    try{
      const t=await token();
      const name="b-"+Date.now()+"-"+Math.random().toString(36).slice(2,7)+".jpg";
      const r=await fetch(SB+"/storage/v1/object/photos/"+name,{method:"POST",
        headers:{apikey:KEY,Authorization:"Bearer "+t,"Content-Type":"image/jpeg","x-upsert":"true","cache-control":"31536000"},
        body:blob});
      if(!r.ok)throw new Error("http "+r.status);
      cPhotoUrl=SB+"/storage/v1/object/public/photos/"+name;
      const kb=Math.round(blob.size/1024);
      const note=extra>0
        ? "اتحفظت الصورة الأولى بس ("+kb+" كيلوبايت). الصنف ليه صورة واحدة، فباقي "+extra+" صورة اتجاهلت."
        : "الصورة اتصغّرت وحجمها "+kb+" كيلوبايت.";
      $("cPhotoPrev").innerHTML='<img src="'+esc(cPhotoUrl)+'" alt="" style="width:88px;height:88px;object-fit:contain;background:#fff;border-radius:10px"><div class="hint">'+note+'</div>';
    }catch(e){$("cPhotoPrev").textContent="فشل رفع الصورة، جرّب صورة تانية";cPhotoUrl=""}
  });
};
$("saveCustom").onclick=()=>{
  const name=$("cName").value.trim(), price=Number($("cPrice").value), qty=Math.max(1,Math.floor(Number($("cQty").value)||1));
  if(name.length<2){msg("اكتب اسم الصنف",false);return}
  if(!(price>0)){msg("اكتب السعر الأصلي للصنف",false);return}
  bCustom.push({custom:true,name:name,price:price,qty:qty,photo:cPhotoUrl});
  $("customForm").classList.add("hide");
  renderCustom();recalcBundle();
};

/* ---------- settings ---------- */
async function loadSettings(){
  try{
    const d=await api("/rest/v1/settings?select=*&id=eq.1");
    SETTINGS=d[0]||null;
    if(!SETTINGS)return;
    renderPhones();renderDelivery();renderTg();
  }catch(e){msg("مش قادر أجيب الإعدادات: "+e.message,false)}
}
function renderPhones(){
  const box=$("phoneList");
  const phones=(SETTINGS.phones||[]).slice();
  box.innerHTML=phones.map((p,i)=>'<div class="ph"><input type="tel" inputmode="tel" value="'+esc(p)+'" data-ph="'+i+'"><button class="btn dg sm" type="button" data-rm="'+i+'">امسح</button></div>').join("")||'<p style="font-size:13px;color:#7d766a">مفيش أرقام.</p>';
  box.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{
    const vals=readPhones();vals.splice(Number(b.dataset.rm),1);
    SETTINGS.phones=vals;renderPhones();
  });
}
function readPhones(){return Array.from(document.querySelectorAll("[data-ph]")).map(i=>i.value.trim()).filter(Boolean)}
$("addPhone").onclick=()=>{
  const vals=readPhones();vals.push("");
  SETTINGS.phones=vals;renderPhones();
  const inputs=document.querySelectorAll("[data-ph]");if(inputs.length)inputs[inputs.length-1].focus();
};
$("savePhones").onclick=async()=>{
  const vals=readPhones();
  if(!vals.length){msg("لازم رقم واحد على الأقل",false);return}
  const bad=vals.find(v=>!/^[0-9+\s-]{8,16}$/.test(v));
  if(bad){msg("الرقم «"+bad+"» مش شكله صح",false);return}
  try{await api("/rest/v1/settings?id=eq.1",{method:"PATCH",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify({phones:vals,updated_at:new Date().toISOString()})});
    SETTINGS.phones=vals;msg("الأرقام اتحفظت ✓",true);renderPhones();
  }catch(e){msg("مش قادر أحفظ: "+e.message,false)}
};
function renderDelivery(){
  $("dNote").value=SETTINGS.delivery_note||"";
  $("dAddr").value=SETTINGS.address||"";
  $("dLat").value=SETTINGS.lat;
  $("dLng").value=SETTINGS.lng;
  const on=!!SETTINGS.delivery_open;
  $("delivSw").classList.toggle("on",on);
  $("delivL").textContent=on?"التوصيل مفتوح":"التوصيل مقفول";
  $("delivSw").dataset.v=on?"1":"0";
}
$("delivSw").onclick=()=>{
  const v=$("delivSw").dataset.v!=="1";
  $("delivSw").dataset.v=v?"1":"0";
  $("delivSw").classList.toggle("on",v);
  $("delivL").textContent=v?"التوصيل مفتوح":"التوصيل مقفول";
};
$("useGeo").onclick=()=>{
  if(!navigator.geolocation){$("geoMsg").textContent="المتصفح مش بيدعم تحديد الموقع";return}
  $("geoMsg").textContent="بجيب موقعك...";
  navigator.geolocation.getCurrentPosition(p=>{
    $("dLat").value=p.coords.latitude.toFixed(6);
    $("dLng").value=p.coords.longitude.toFixed(6);
    $("geoMsg").textContent="تم ✓ (اضغط حفظ)";
  },()=>{$("geoMsg").textContent="مش قادر أجيب موقعك — اكتب الإحداثيات يدوي"}, {enableHighAccuracy:true,timeout:12000});
};
$("saveDelivery").onclick=async()=>{
  const body={delivery_open:$("delivSw").dataset.v==="1",delivery_note:$("dNote").value.trim(),
    address:$("dAddr").value.trim(),lat:Number($("dLat").value)||0,lng:Number($("dLng").value)||0,updated_at:new Date().toISOString()};
  try{await api("/rest/v1/settings?id=eq.1",{method:"PATCH",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(body)});
    Object.assign(SETTINGS,body);msg("اتحفظ ✓",true);
  }catch(e){msg("مش قادر أحفظ: "+e.message,false)}
};
function renderTg(){
  $("tgToken").value=SETTINGS.telegram_token||"";
  $("tgChat").value=SETTINGS.telegram_chat||"";
}
$("saveTg").onclick=async()=>{
  const body={telegram_token:$("tgToken").value.trim(),telegram_chat:$("tgChat").value.trim(),updated_at:new Date().toISOString()};
  try{await api("/rest/v1/settings?id=eq.1",{method:"PATCH",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(body)});
    Object.assign(SETTINGS,body);msg("اتحفظ ✓",true);
  }catch(e){msg("مش قادر أحفظ: "+e.message,false)}
};
$("testTg").onclick=async()=>{
  const tok=$("tgToken").value.trim(),chat=$("tgChat").value.trim();
  if(!tok||!chat){msg("اكتب التوكن ومعرّف الشات الأول",false);return}
  $("testTg").disabled=true;$("testTg").textContent="بيبعت...";
  try{
    const r=await fetch("https://api.telegram.org/bot"+tok+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({chat_id:chat,text:"رسالة تجربة من موقع شوحها متطلبهاش ✓"})});
    const d=await r.json().catch(()=>({}));
    if(d.ok)msg("الرسالة وصلت تليجرام ✓",true);else msg("تليجرام رفض: "+(d.description||"تأكد من التوكن والشات"),false);
  }catch(e){msg("مش قادر أوصل لتليجرام",false)}
  $("testTg").disabled=false;$("testTg").textContent="ابعت رسالة تجربة";
};

/* ---------- password ---------- */
$("savePw").onclick=async()=>{
  const cur=$("pCur").value, n1=$("pNew").value, n2=$("pNew2").value;
  if(!cur||!n1){msg("اكتب كلمة السر الحالية والجديدة",false);return}
  if(n1.length<8){msg("كلمة السر الجديدة ٨ حروف على الأقل",false);return}
  if(n1!==n2){msg("كلمة السر الجديدة مش متطابقة",false);return}
  $("savePw").disabled=true;$("savePw").textContent="بيغير...";
  try{
    await changePassword(cur,n1);
    $("pCur").value=$("pNew").value=$("pNew2").value="";
    msg("كلمة السر اتغيرت ✓ سجّل دخول بكلمة السر الجديدة",true);
    setTimeout(()=>{showLogin()},1200);
  }catch(e){msg(e.message,false)}
  $("savePw").disabled=false;$("savePw").textContent="تغيير كلمة السر";
};

/* unit selector (كيلو / قطعة) */
document.addEventListener("click",e=>{
  const b=e.target.closest("#unitBox button");
  if(!b)return;
  e.preventDefault();
  const box=document.getElementById("unitBox");
  box.dataset.v=b.dataset.u;
  box.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
  const qw=document.getElementById("fCartonQtyWrap"),gw=document.getElementById("fCartonGramsWrap");
  if(qw&&gw){const u=b.dataset.u;qw.style.display=(u==="piece")?"":"none";gw.style.display=(u==="kg")?"":"none";const pw=document.getElementById("pawNote");if(pw)pw.style.display=(u==="paw")?"":"none";const fp=document.getElementById("fPrice");if(fp)fp.closest(".fld").style.opacity=(u==="paw")?"0.65":"";const cp2=document.getElementById("fCartonPrice");if(cp2){const w2=cp2.closest(".fld");if(w2)w2.style.display=(u==="paw")?"none":"";}}
});

/* ---------- إشعارات الطلبات على الموبايل (Web Push) ---------- */
var VAPID_PUB="BLrhQ9dSXMC6XxeOCk73Uw8QnCiNN1i_u8-6iLTiLcQZqC88WHEBgpV7MspRlC2gzBmpW3lXu1dLumsp08oC5eM";
function b64ToU8(s){
  var pad="=".repeat((4-(s.length%4))%4);
  var b=atob((s+pad).replace(/-/g,"+").replace(/_/g,"/"));
  var u=new Uint8Array(b.length);
  for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  return u;
}
function pushSupported(){return ("serviceWorker" in navigator)&&("PushManager" in window)&&("Notification" in window)}
function isIOS(){return /iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)}
function isStandalone(){return (window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true}
async function pushSave(sub){
  var j=sub.toJSON();
  await api("/rest/v1/push_subs",{method:"POST",headers:{"Content-Type":"application/json","Prefer":"resolution=merge-duplicates,return=minimal"},
    body:JSON.stringify({endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,ua:navigator.userAgent.slice(0,120)})});
}
async function pushDrop(endpoint){
  try{ await api("/rest/v1/push_subs?endpoint=eq."+encodeURIComponent(endpoint),{method:"DELETE",headers:{"Prefer":"return=minimal"}}); }catch(e){}
}
async function pushInit(){
  var box=document.getElementById("pushBox"); if(!box) return;
  box.style.display="block";
  var msg=document.getElementById("pushMsg"), btn=document.getElementById("pushBtn");
  var iosHint="على الآيفون: لازم تضيف الموقع للشاشة الرئيسية الأول (زرار المشاركة ← إضافة إلى الشاشة الرئيسية)، وتفتحه من الأيقونة، وبعدها تشغّل الإشعارات من هنا.";
  if(!pushSupported()){
    msg.textContent = (isIOS()&&!isStandalone()) ? iosHint : "المتصفح اللي بتستخدمه مش بيدعم الإشعارات. جرّب كروم أو سفاري.";
    btn.style.display="none"; return;
  }
  if(isIOS()&&!isStandalone()){ msg.textContent=iosHint; }
  var reg=null;
  try{ reg=await navigator.serviceWorker.ready; }catch(e){}
  var sub=null;
  try{ sub = reg ? await reg.pushManager.getSubscription() : null; }catch(e){}
  function paint(on){
    btn.dataset.on = on ? "1" : "0";
    btn.textContent = on ? "إيقاف الإشعارات" : "تشغيل الإشعارات";
    if(on){ msg.textContent="الإشعارات شغالة ✓ هنبعتلك تنبيه أول ما يجي طلب."; }
  }
  paint(!!sub);
  btn.onclick=async function(){
    btn.disabled=true;
    try{
      if(btn.dataset.on==="1"){
        var s2 = await reg.pushManager.getSubscription();
        if(s2){ await pushDrop(s2.endpoint); await s2.unsubscribe(); }
        paint(false); msg.textContent="الإشعارات اتوقفت.";
      }else{
        if(!reg){ msg.textContent="الموقع لسه بيجهز، جرّب تاني بعد ثانية."; btn.disabled=false; return; }
        var perm=await Notification.requestPermission();
        if(perm!=="granted"){
          msg.textContent = perm==="denied"
            ? "المتصفح أو الموبايل مانع الإشعارات. افتح إعدادات الموقع في المتصفح واسمح بالإشعارات، وبعدها جرّب تاني."
            : "لازم توافق على الإشعارات عشان توصلك.";
          btn.disabled=false; return;
        }
        var ns=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToU8(VAPID_PUB)});
        await pushSave(ns);
        paint(true);
      }
    }catch(e){
      msg.textContent="مش قادر أشغّل الإشعارات دلوقتي: "+(e&&e.message?e.message:"خطأ");
    }
    btn.disabled=false;
  };
}

/* ---------- محاولات الدخول الفاشلة ---------- */
async function loadLoginLog(){
  var box=document.getElementById("loginLog"); if(!box) return;
  try{
    var rows=await api("/rest/v1/admin_login_log?select=ts&ok=eq.false&order=ts.desc&limit=50");
    if(!rows||!rows.length){box.style.display="none";return}
    var day=Date.now()-864e5, n=0;
    for(var i=0;i<rows.length;i++){ if(new Date(rows[i].ts).getTime()>day) n++; }
    var last=new Date(rows[0].ts).toLocaleString("ar-EG",{dateStyle:"short",timeStyle:"short"});
    box.style.display="block";
    box.textContent = n
      ? ("في "+n+" محاولة دخول غلط في آخر ٢٤ ساعة — آخرها "+last+". لو مش انت، غيّر كلمة السر.")
      : ("مفيش محاولات دخول غلط في آخر ٢٤ ساعة. (آخر محاولة قديمة: "+last+")");
  }catch(e){box.style.display="none"}
}
