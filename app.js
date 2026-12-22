"use strict";
const SB="https://vpafkqvtnjcnawfoervl.supabase.co";
const KEY="sb_publishable_rbkYXBf2uODYKoxOdxgc6g_C2rKBLQI";
const H={apikey:KEY,Authorization:"Bearer "+KEY};
const SECTIONS={frozen:"مجمدات",snacks:"مقرمشات وتسالي"};
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"'`]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;","`":"&#96;"}[c]));
const f=n=>Number(n||0).toLocaleString("ar-EG",{maximumFractionDigits:2});
const money=n=>f(n)+" ج";
const norm=s=>String(s||"").toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640]/g,"")
  .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي")
  .replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();

let SHOP={shop_name:"شوحها متطلبهاش",slogan:"هندلع كرشك",phones:["01064645164"],delivery_open:true,
  delivery_note:"التوصيل بيتم لما تتجمع الطلبات، وهنكلمك نأكد الميعاد والسعر.",
  address:"قنطرة النعناعية، أشمون، المنوفية",lat:30.279351,lng:31.076464};
let ITEMS=[], BUNDLES=[], cat="all", term="", mode="delivery";
const cart=new Map();
const CART_KEY="shawha_cart_v1";
const BCART_KEY="shawha_bundles_v1";
const bcart=new Map();
function loadBCart(){try{const raw=sessionStorage.getItem(BCART_KEY)||localStorage.getItem(BCART_KEY)||"[]";const arr=JSON.parse(raw);if(Array.isArray(arr))arr.forEach(x=>{if(x&&x[0])bcart.set(String(x[0]),Math.max(1,Number(x[1])||1))});localStorage.removeItem(BCART_KEY)}catch(e){}}
function saveBCart(){try{sessionStorage.setItem(BCART_KEY,JSON.stringify([...bcart]))}catch(e){}}
function loadCart(){try{const raw=sessionStorage.getItem(CART_KEY)||localStorage.getItem(CART_KEY)||"[]";const arr=JSON.parse(raw);if(Array.isArray(arr))arr.forEach(x=>{if(x&&x[0])cart.set(String(x[0]),Math.max(1,Number(x[1])||1))});localStorage.removeItem(CART_KEY)}catch(e){}}
function saveCart(){try{sessionStorage.setItem(CART_KEY,JSON.stringify([...cart]))}catch(e){}}



/* ---------- helpers ---------- */
function toast(t){const el=$("toast");el.textContent=t;el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),1900)}
function waNum(p){p=String(p).replace(/\D/g,"");if(p.startsWith("0"))p="2"+p;return p}
function fmtPhone(p){const d=String(p).replace(/\D/g,"");return d.length===11?d.slice(0,4)+" "+d.slice(4,7)+" "+d.slice(7):d}
function prodLink(id){return location.origin+location.pathname+"?p="+id}
function shareText(it){
  let t=it.name+"\n"+money(it.price);
  if(it.old_price)t+=" (قبل الخصم "+money(it.old_price)+")";
  return t+"\n"+prodLink(it.id);
}
function offerPct(it){return it.old_price>0?Math.round((it.old_price-it.price)/it.old_price*100):0}

/* ---------- catalog: edge cache first, direct Supabase as fallback ---------- */
async function getCatalog(){
  try{
    const r=await fetch("/api/catalog",{headers:{Accept:"application/json"}});
    if(r.ok){const j=await r.json();if(j&&Array.isArray(j.products))return j}
  }catch(e){}
  try{
    const [s,p,b]=await Promise.all([
      fetch(SB+"/rest/v1/shop_public?select=*",{headers:H}),
      fetch(SB+"/rest/v1/products?select=id,name,section,price,old_price,note,photo,photos,sort,offer_start,offer_end,unit,allow_amount,carton_qty,carton_price,carton_grams,price_after_weight&order=sort.asc,created_at.asc",{headers:H}),
      fetch(SB+"/rest/v1/bundles?select=id,name,price,items,active,starts_at,ends_at,sort&order=sort.asc,created_at.asc",{headers:H})
    ]);
    return {shop:s.ok?(await s.json())[0]:null,products:p.ok?await p.json():null,bundles:b.ok?await b.json():[]};
  }catch(e){return null}
}
function countVisit(){
  try{
    fetch(SB+"/rest/v1/rpc/bump_visit",{method:"POST",headers:Object.assign({"Content-Type":"application/json"},H),body:"{}",keepalive:true}).catch(()=>{});
  }catch(e){}
}

/* ---------- load ---------- */
async function load(){
  countVisit();
  try{
    const cat=await getCatalog();
    const s={ok:!!(cat&&cat.shop),json:async()=>cat&&cat.shop?[cat.shop]:[]};
    const p={ok:!!(cat&&cat.products),json:async()=>cat&&cat.products?cat.products:[]};
    const b3={json:async()=>cat&&cat.bundles?cat.bundles:[]};
    if(s.ok){const d=await s.json();if(d[0])SHOP=Object.assign(SHOP,d[0])}
    if(p.ok){const d=await p.json();ITEMS=d.map(x=>{const op=x.old_price==null?0:Number(x.old_price);const st=x.offer_start?Date.parse(x.offer_start):null;const en=x.offer_end?Date.parse(x.offer_end):null;const nw=Date.now();const live=op>0&&(!st||st<=nw)&&(!en||en>=nw);return {id:String(x.id),name:x.name,section:x.section,price:Number(x.price)||0,old_price:live?op:0,unit:x.unit||"",allow_amount:(x.allow_amount!==false),carton_qty:x.carton_qty||0,carton_price:Number(x.carton_price)||0,carton_grams:Number(x.carton_grams)||0,paw:!!x.price_after_weight,note:(x.note||"").replace(/السعر تقديري[^.]*/g,"").replace(/\s+/g," ").trim(),photo:x.photo||"",photos:((Array.isArray(x.photos)?x.photos.filter(Boolean):[]).length?(x.photos.filter(Boolean)):(x.photo?[x.photo]:[]))}})}
    try{const bb=await b3.json();BUNDLES=(Array.isArray(bb)?bb:[]).map(b=>({id:String(b.id),name:b.name,price:Number(b.price)||0,items:(Array.isArray(b.items)?b.items:[]).map(x=>({id:String(x.id||x.product_id||""),qty:Math.max(1,Number(x.qty||x.q||1)),custom:!!x.custom,name:x.name||"",price:Number(x.price)||0,photo:x.photo||""})),active:b.active!==false,starts:b.starts_at?Date.parse(b.starts_at):null,ends:b.ends_at?Date.parse(b.ends_at):null,sort:b.sort||0}))}catch(e){BUNDLES=[]}
    loadBCart();paintShop();buildTabs();draw();drawCartBar();openDeepLink();
  }catch(e){
    $("list").innerHTML='<div class="none"><b>!</b>تعذر تحميل الأصناف دلوقتي.<br>جرّب تعمل تحديث للصفحة أو كلمنا واتساب.</div>';
  }
}

function paintShop(){
  const phones=SHOP.phones&&SHOP.phones.length?SHOP.phones:["01064645164"];
  $("n1").textContent=f(ITEMS.length);
  $("n2").textContent=f(ITEMS.filter(i=>i.old_price>0).length);
  $("n3").textContent=SHOP.delivery_open?"مفتوح":"مقفول";
  $("n3l").textContent="التوصيل";
  $("ftrAddr").textContent=SHOP.address||"";
  const mapUrl="https://www.google.com/maps?q="+SHOP.lat+","+SHOP.lng;
  $("ftrMap").href=mapUrl;
  if($("locMap")){
    $("locMap").href=mapUrl;
    if(SHOP.address)$("locName").textContent=SHOP.address;
    $("locDesc").textContent=SHOP.delivery_open?"التوصيل بيتم لما تتجمع الطلبات":"الاستلام من المحل";
  }
  $("waTop").onclick=e=>{e.preventDefault();pickPhone("wa")};
  $("telTop").onclick=e=>{e.preventDefault();pickPhone("tel")};
  document.title=SHOP.shop_name+" | "+SHOP.slogan;
}

/* ---------- phone picker ---------- */
function pickPhone(kind){
  const phones=(SHOP.phones||[]).filter(Boolean);
  if(!phones.length){toast("مفيش رقم متسجل");return}
  if(phones.length===1){
    const n=waNum(phones[0]);
    location.href=kind==="wa"?("https://wa.me/"+n):("tel:+"+n);
    return;
  }
  const box=$("pick");
  box.innerHTML='<div><h4>'+(kind==="wa"?"اختار الرقم اللي تكلمه واتساب":"اختار الرقم اللي تتصل بيه")+'</h4>'+
    phones.map(p=>'<a class="'+(kind==="wa"?"":"t")+'" href="'+(kind==="wa"?"https://wa.me/"+waNum(p):"tel:+"+waNum(p))+'">'+esc(fmtPhone(p))+'</a>').join("")+
    '<button type="button" id="pickCancel">إلغاء</button></div>';
  box.classList.add("on");
  box.querySelector("#pickCancel").onclick=()=>box.classList.remove("on");
  box.onclick=e=>{if(e.target===box)box.classList.remove("on")};
}

/* ---------- tabs + list ---------- */
const TABS=[["offers","عروض"],["all","الكل"],["frozen","مجمدات"],["snacks","مقرمشات وتسالي"]];
function buildTabs(){
  $("tabs").innerHTML=TABS.map(([k,l])=>'<button type="button" data-k="'+k+'" class="'+(k===cat?"on":"")+'">'+l+'</button>').join("");
}
$("tabs").addEventListener("click",e=>{
  const b=e.target.closest("button[data-k]");if(!b)return;
  cat=b.dataset.k;buildTabs();draw();
  document.querySelector(".bar").scrollIntoView({behavior:"smooth",block:"start"});
});
$("q").addEventListener("input",()=>{clearTimeout(window._qt);window._qt=setTimeout(()=>{term=$("q").value;draw()},120)});

function matches(it,q){
  if(!q)return true;
  const hay=norm(it.name+" "+(it.note||"")+" "+(SECTIONS[it.section]||""));
  return norm(q).split(" ").filter(Boolean).every(t=>hay.split(" ").some(w=>w.startsWith(t)));
}
function filtered(){
  return ITEMS.filter(i=>{
    if(cat==="offers"&&!(i.old_price>0))return false;
    if((cat==="frozen"||cat==="snacks")&&i.section!==cat)return false;
    return matches(i,term);
  });
}
const BOXICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8.5v7a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4a2 2 0 0 1-1-1.7v-7a2 2 0 0 1 1-1.7l7-4a2 2 0 0 1 2 0l7 4a2 2 0 0 1 1 1.7z"/><path d="M3.3 7.3 12 12l8.7-4.7"/><path d="M12 12v9"/></svg>';
function okPhoto(p){
  if(!p) return false;
  if(p.indexOf("/api/img?")===0) return true;
  if(/^https:\/\/vpafkqvtnjcnawfoervl\.supabase\.co\/storage\/v1\/object\/public\/photos\//.test(p)) return true;
  if(/^(img\/)?[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(p)) return true;
  if(/^\/(?!\/)[\w.\/-]+\.(jpg|jpeg|png|webp)$/i.test(p)) return true;
  return false;
}
function photoList(it){
  const l=(it&&Array.isArray(it.photos)?it.photos:[]).filter(okPhoto);
  if(l.length)return l;
  return (it&&it.photo&&okPhoto(it.photo))?[it.photo]:[];
}
function thumb(it){
  const ph=photoList(it);
  if(ph.length>1){
    const slides=ph.map((u,i)=>{
      const a=i?'data-src':'src';
      return '<div class="sli"><img class="blur" aria-hidden="true" alt="" '+a+'="'+esc(u)+'">'+
        '<img class="sharp" crossorigin="anonymous" '+a+'="'+esc(u)+'" alt="'+esc(it.name)+'" decoding="async" draggable="false"></div>';
    }).join("");
    const dots=ph.map((u,i)=>'<i'+(i?'':' class="on"')+'></i>').join("");
    return '<div class="media sw"><div class="swt">'+slides+'</div><div class="swd">'+dots+'</div></div>';
  }
  if(ph.length===1)
    return '<div class="media"><img class="blur" aria-hidden="true" alt="" src="'+esc(ph[0])+'"><img class="sharp" crossorigin="anonymous" src="'+esc(ph[0])+'" alt="'+esc(it.name)+'" loading="lazy" decoding="async"></div>';
  return '<div class="media"><div class="ph">'+BOXICON+'<span>'+esc((it.name||"").trim().slice(0,14))+'</span></div></div>';
}
/* سوايب صور الصنف: لمس على الموبايل وسحب بالماوس على الكمبيوتر */
function initSwipers(root){
  if(!root||!root.querySelectorAll)return;
  root.querySelectorAll(".sw").forEach(w=>{
    if(w._sw)return; w._sw=1;
    const t=w.querySelector(".swt"), dots=w.querySelectorAll(".swd i");
    const rtl=()=>getComputedStyle(t).direction==="rtl";
    const idx=()=>Math.round(Math.abs(t.scrollLeft)/Math.max(1,t.clientWidth));
    const sync=()=>{const i=idx();dots.forEach((d,k)=>d.classList.toggle("on",k===i))};
    t.addEventListener("scroll",()=>{clearTimeout(t._st);t._st=setTimeout(sync,70)},{passive:true});
    let down=false,sx=0,sl=0,moved=0;
    t.addEventListener("pointerdown",e=>{
      if(e.pointerType==="touch")return;
      down=true;sx=e.clientX;sl=t.scrollLeft;moved=0;
      try{t.setPointerCapture(e.pointerId)}catch(_){}
      t.style.scrollSnapType="none";t.style.cursor="grabbing";
    });
    t.addEventListener("pointermove",e=>{
      if(!down)return;
      const dx=e.clientX-sx;
      moved=Math.max(moved,Math.abs(dx));
      t.scrollLeft=rtl()?sl+dx:sl-dx;
      if(moved>6)e.preventDefault();
    });
    const up=()=>{
      if(!down)return;
      down=false;t.style.scrollSnapType="";t.style.cursor="";
      if(moved>6){w._jd=Date.now();sync()}
    };
    t.addEventListener("pointerup",up);t.addEventListener("pointercancel",up);t.addEventListener("pointerleave",up);
    /* الصور بتتحمّل واحدة واحدة: الأولى مع الصفحة، والباقي لما حد يبدأ يحرّك */
    const sls=Array.from(t.querySelectorAll(".sli"));
    const grab=sl=>{if(!sl)return;sl.querySelectorAll("img[data-src]").forEach(im=>{im.src=im.dataset.src;im.removeAttribute("data-src")})};
    const ahead=()=>{const i=idx();grab(sls[i]);grab(sls[i+1])};
    t.addEventListener("pointerdown",ahead,{passive:true});
    t.addEventListener("touchstart",ahead,{passive:true});
    if("IntersectionObserver" in window){
      const io=new IntersectionObserver(es=>{
        es.forEach(en=>{if(en.isIntersecting){grab(en.target);io.unobserve(en.target)}});
      },{root:t,threshold:0.05});
      sls.forEach(sl=>{if(sl.querySelector("img[data-src]"))io.observe(sl)});
      w._io=io;
    }else{sls.forEach(grab)}
    sync();
  });
}
/* أي كليك جاي بعد سحب الصورة ما يفتحش حاجة */
document.addEventListener("click",e=>{
  const s=e.target.closest?e.target.closest(".sw"):null;
  if(s&&s._jd&&Date.now()-s._jd<420){e.stopPropagation();e.preventDefault()}
},true);

/* ---------- bundles (عروض مجمّعة) ---------- */
function bundleLive(b){const n=Date.now();return b.active&&(!b.starts||b.starts<=n)&&(!b.ends||b.ends>=n)}
function bundleItems(b){return b.items.map(x=>({it:itemById(x.id),qty:x.qty})).filter(x=>x.it&&bundleLive({active:true,starts:null,ends:null}))}
function isCustom(x){return !!(x&&x.custom)}
function bItemName(x){if(isCustom(x))return x.name||"صنف";const it=itemById(x.id);return it?it.name:""}
function bItemPrice(x){if(isCustom(x))return Number(x.price)||0;const it=itemById(x.id);return it&&!isPaw(it)?it.price:0}
function bItemPhoto(x){if(isCustom(x))return x.photo||"";const it=itemById(x.id);return it?it.photo:""}
function bundleOk(b){
  if(!bundleLive(b)||!b.items.length)return false;
  return b.items.every(x=>{
    if(x.qty<=0)return false;
    if(isCustom(x))return !!(x.name&&Number(x.price)>0);
    const it=itemById(x.id);return !!it;
  });
}
function bundleOrig(b){return Math.round(b.items.reduce((a,x)=>a+bItemPrice(x)*x.qty,0)*100)/100}
function bundleSavings(b){return Math.max(0,Math.round((bundleOrig(b)-b.price)*100)/100)}
function bItemsCount(b){return b.items.reduce((a,x)=>a+x.qty,0)}
function bundleCartRows(){const out=[];for(const [id,q] of bcart){const b=BUNDLES.find(x=>x.id===id);if(b&&bundleOk(b))out.push({b,q})}return out}
function bundleTotal(){return bundleCartRows().reduce((a,x)=>a+x.b.price*x.q,0)}
function addBundle(id){
  const b=BUNDLES.find(x=>x.id===String(id));if(!b||!bundleOk(b)){toast("العرض ده مش متاح دلوقتي");return}
  bcart.set(b.id,(bcart.get(b.id)||0)+1);saveBCart();drawCartBar();toast("العرض اتضاف للسلة ✓");
}
function drawBundles(){
  const list=BUNDLES.filter(bundleOk);
  const wrap=$("bundleWrap");
  if(!wrap)return;
  const show=list.length&&(cat==="all"||cat==="offers")&&!term;
  wrap.classList.toggle("hide",!show);
  if(!show){wrap.querySelector("#bundles").innerHTML="";return}
  wrap.querySelector("#bundles").innerHTML=list.map(b=>{
    const all=b.items;
    const withPic=all.filter(x=>{
      const it=isCustom(x)?{name:x.name,photo:x.photo}:itemById(x.id);
      const p=(it&&it.photo)||"";
      return /^https:\/\/vpafkqvtnjcnawfoervl\.supabase\.co\/storage\/v1\/object\/public\/photos\//.test(p)||/^(img\/)?[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(p);
    });
    const shown=withPic.slice(0,4);
    const hidden=all.length-shown.length;
    let photos=shown.map((x,i)=>{
      const it=isCustom(x)?{name:x.name,photo:x.photo}:itemById(x.id);
      const last=(i===shown.length-1)&&hidden>0;
      return '<div class="bph">'+(last?'<span class="bmore">+'+f(hidden)+'</span>':'')+
        '<img src="'+esc(it.photo)+'" alt="'+esc(bItemName(x))+'" loading="lazy" decoding="async">'+
        (last?'<span class="bscrim"></span>':'')+'</div>';
    }).join("");
    if(!shown.length)photos='<div class="bph bnoimg">'+BOXICON+'<span>'+f(all.length)+' أصناف</span></div>';
    const orig=bundleOrig(b),save=bundleSavings(b);
    const pct=orig>0?Math.round((orig-b.price)/orig*100):0;
    return '<article class="bcard" data-bopen="'+esc(b.id)+'">'+
      (pct>0?'<span class="bbadge">خصم '+f(pct)+'٪</span>':'')+
      '<h4 class="bname">'+esc(b.name)+'</h4>'+
      '<div class="bcount">'+f(bItemsCount(b))+' أصناف</div>'+
      '<div class="bphotos">'+photos+'</div>'+
      '<div class="bprice"><b>'+money(b.price)+'</b>'+(orig>b.price?'<s>'+money(orig)+'</s>':'')+(save>0?'<span class="bsave">توفير '+money(save)+'</span>':'')+'</div>'+
      '<button type="button" class="btn pri badd" data-badd="'+esc(b.id)+'">ضيف العرض للسلة</button>'+
      '</article>';
  }).join("");
}
function openBundle(id){
  const b=BUNDLES.find(x=>x.id===String(id));
  if(!b||!bundleOk(b)){toast("العرض ده مش متاح دلوقتي");return}
  let h='<div><h4>'+esc(b.name)+'</h4>';
  h+='<div class="blist">'+b.items.map(x=>{
    const it=isCustom(x)?{name:x.name,photo:x.photo}:itemById(x.id);
    const p=(it&&it.photo)||"";
    const ok=/^https:\/\/vpafkqvtnjcnawfoervl\.supabase\.co\/storage\/v1\/object\/public\/photos\//.test(p)||/^(img\/)?[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(p);
    return '<div class="brow"><div class="bthumb">'+(ok?'<img src="'+esc(p)+'" alt="">':BOXICON)+'</div>'+
      '<div class="bt">'+esc(bItemName(x))+'<small>'+f(x.qty)+' × '+money(bItemPrice(x))+'</small></div></div>';
  }).join("")+'</div>';
  const orig=bundleOrig(b),save=bundleSavings(b);
  h+='<div class="sum"><div class="tot"><span>سعر العرض</span><span>'+money(b.price)+'</span></div>'+
     (orig>b.price?'<div class="tot" style="color:#7d766a;font-size:13px"><span>لو اشتريتهم لوحدهم</span><span><s>'+money(orig)+'</s></span></div>':'')+
     (save>0?'<div class="tot" style="color:#1c7a3e;font-size:13px"><span>توفير</span><span>'+money(save)+'</span></div>':'')+'</div>';
  h+='<button type="button" class="btn pri" data-badd="'+esc(b.id)+'">ضيف العرض للسلة</button>'+
     '<button type="button" class="btn gh" id="bClose">رجوع للعروض</button></div>';
  sheet.innerHTML=h;sheet.classList.add("on");
  sheet.querySelector("#bClose").onclick=closeSheet;
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-badd]");
  if(b){addBundle(b.dataset.badd);return}
  const bo=e.target.closest("[data-bopen]");
  if(bo){openBundle(bo.dataset.bopen);return}
  const d=e.target.closest("[data-bdel]");
  if(d){bcart.delete(d.dataset.bdel);saveBCart();drawCartBar();(bcart.size||cart.size)?openCart():closeSheet();return}
  const i=e.target.closest("[data-binc]");
  if(i){bcart.set(i.dataset.binc,(bcart.get(i.dataset.binc)||0)+1);saveBCart();drawCartBar();openCart();return}
  const m=e.target.closest("[data-bdec]");
  if(m){const q=(bcart.get(m.dataset.bdec)||0)-1;if(q<=0)bcart.delete(m.dataset.bdec);else bcart.set(m.dataset.bdec,q);saveBCart();drawCartBar();(bcart.size||cart.size)?openCart():closeSheet();return}
});

function draw(){
  const r=filtered();
  $("count").textContent=f(r.length)+" صنف";
  $("list").innerHTML=r.length?r.map(it=>{
    const off=offerPct(it);
    return '<article class="item" id="p-'+esc(it.id)+'" data-id="'+esc(it.id)+'">'+thumb(it)+
      '<div class="body"><h3>'+esc(it.name)+'<span class="chip '+esc(it.section)+'">'+esc(SECTIONS[it.section]||"")+'</span></h3>'+
      (it.note?'<div class="note">'+esc(it.note)+'</div>':'')+
      (isPaw(it)?'<div class="price"><b style="font-size:15px">السعر بعد الوزن</b></div>':'<div class="price"><b>'+f(it.price)+'</b><span class="cur">ج</span><span class="unit">'+(isKg(it)?'/ كجم':'/ قطعة')+'</span>')+
      (it.old_price>0?'<s>'+f(it.old_price)+' ج</s><span class="off">خصم '+f(off)+'٪</span>':'')+'</div>'+
      '<div class="acts"><button type="button" class="add" data-add="'+esc(it.id)+'">أضف للسلة</button>'+
      '<button type="button" class="sh" data-share="'+esc(it.id)+'" aria-label="شارك الصنف">'+WAICON+'<span>مشاركة</span></button></div></div></article>';
  }).join(""):(ITEMS.length===0?'<div class="none"><b>🛒</b>المحل لسه بيجهّز أصنافه<br>كلمنا واتساب ونقولك المتاح</div>':'<div class="none"><b>⌕</b>مفيش صنف بالاسم ده<br>جرّب اسم تاني أو كلمنا واتساب</div>');
  initSwipers($("list"));initSwipers($("offers"));
  drawOffers();drawBundles();initSwipers($("offers"));
  if(window.shawhaFitAll) window.shawhaFitAll();
}
function drawOffers(){
  const offs=ITEMS.filter(i=>i.old_price>0);
  $("offersWrap").classList.toggle("hide",offs.length===0);
  $("offers").innerHTML=offs.map(it=>'<div class="ocard" data-go="'+esc(it.id)+'">'+
    '<span class="offBadge">خصم '+f(offerPct(it))+'٪</span>'+thumb(it)+
    '<h4>'+esc(it.name)+'</h4><div class="pp"><b>'+f(it.price)+' ج</b><span class="unit">'+(isKg(it)?'/ كجم':'/ قطعة')+'</span><s>'+f(it.old_price)+' ج</s></div></div>').join("");
}
const WAICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.19 8.19 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z"/></svg>';

document.addEventListener("click",e=>{
  const add=e.target.closest("[data-add]");
  if(add){addToCart(add.dataset.add);return}
  const sh=e.target.closest("[data-share]");
  if(sh){const it=itemById(sh.dataset.share);if(it)shareItem(it);return}
  const cp=e.target.closest("[data-copy]");
  if(cp){const id=cp.dataset.copy;const link=prodLink(id);
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(link).then(()=>toast("اللينك اتنسخ ✓"),()=>toast("مش قادر أنسخ، خد اللينك من العنوان"));
    else toast(link);return}
  const go=e.target.closest("[data-go]");
  if(go){cat="all";buildTabs();term="";$("q").value="";draw();
    const el=document.getElementById("p-"+go.dataset.go);
    if(el){el.scrollIntoView({behavior:"smooth",block:"center"});el.classList.add("hl");setTimeout(()=>el.classList.remove("hl"),2600)}return}
});


/* ---------- share ---------- */
function copyText(t){
  if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t).then(()=>toast("اللينك اتنسخ ✓"),()=>toast(t));
  toast(t);
}
function shareItem(it){
  const url=prodLink(it.id), text=shareText(it);
  if(navigator.share){navigator.share({title:it.name,text:text}).catch(()=>{});return}
  const enc=encodeURIComponent, box=$("pick");
  box.innerHTML='<div><h4>شارك الصنف</h4>'+
    '<a href="https://wa.me/?text='+enc(text)+'" target="_blank" rel="noopener noreferrer">واتساب</a>'+
    '<a class="t" href="https://t.me/share/url?url='+enc(url)+'&text='+enc(it.name+' — '+money(it.price))+'">تيليجرام</a>'+
    '<a class="t" href="https://www.facebook.com/sharer/sharer.php?u='+enc(url)+'" target="_blank" rel="noopener noreferrer">فيسبوك</a>'+
    '<button type="button" id="cpLink">انسخ اللينك</button>'+
    '<button type="button" id="shareCancel">إلغاء</button></div>';
  box.classList.add("on");
  box.querySelector("#cpLink").onclick=()=>{copyText(url);box.classList.remove("on")};
  box.querySelector("#shareCancel").onclick=()=>box.classList.remove("on");
  box.onclick=e=>{if(e.target===box)box.classList.remove("on")};
}

/* ---------- cart ---------- */
function itemById(id){return ITEMS.find(i=>i.id===String(id))}
const cartPx=new Map();
const PX_KEY="shawha_cart_px_v1";
function loadCartPx(){}
function saveCartPx(){}
loadCartPx();
function lineTotal(it,q){
  if(isKg(it)){const o=cartPx.get(String(it.id));return (o>0?o:it.price)*q;}
  if(it.carton_qty>0&&it.carton_price>0&&q>=it.carton_qty){
    const k=Math.floor(q/it.carton_qty),rem=q%it.carton_qty;
    return k*it.carton_price+rem*(it.carton_price/it.carton_qty);
  }
  return it.price*q;
}
function unitPriceOf(it,id){return it.price}
function cartItems(){const out=[];for(const [id,q] of cart){const it=itemById(id);if(it)out.push({it,q,px:unitPriceOf(it,id),lt:lineTotal(it,q)})}return out}
function cartTotal(){return cartItems().reduce((a,x)=>a+(isPaw(x.it)?0:x.lt),0)}
function isKg(it){if(it&&it.unit)return it.unit==="kg";return /كيلو/.test((it&&it.name)||"")}
function isPaw(it){return !!(it&&it.paw)}
function gramsOf(q){return Math.round(q*1000)}
function gramsLabel(q){const g=gramsOf(q);return g>=1000?f(g/1000)+" كجم":f(g)+" جم"}
function cartCount(){return cartItems().reduce((a,x)=>a+(isKg(x.it)?1:x.q),0)}
function addToCart(id){
  const it=itemById(id);if(!it)return;
  if(isKg(it)){openWeight(id);return}
  openPiece(id);return;
  cart.set(id,(cart.get(id)||0)+1);saveCart();drawCartBar();toast("اتضاف للسلة: "+it.name);
  const b=document.querySelector('[data-add="'+id+'"]');if(b){b.classList.add("on");setTimeout(()=>b.classList.remove("on"),600)}
}
function drawCartBar(){
  const bar=$("cartbar"),n=cartCount()+[...bcart.values()].reduce((a,b)=>a+b,0);
  bar.classList.toggle("on",n>0);
  bar.innerHTML='<b>السلة ('+f(n)+')</b><span>'+money(cartTotal()+bundleTotal())+'</span>';
}
$("cartbar").onclick=()=>openCart();

/* ---------- weight sheet ---------- */
function openWeight(id){
  const it=itemById(id);if(!it)return;
  let h='<div><h4>'+esc(it.name)+'</h4>';
  h+='<p class="pnote">'+money(it.price)+' للكيلو</p>';
  h+='<div class="wbtns">'+[[250,"٢٥٠ جم"],[500,"٥٠٠ جم"],[1000,"١ كجم"],[2000,"٢ كجم"]].map(x=>'<button type="button" data-g="'+x[0]+'">'+x[1]+'</button>').join("")+'</div>';
  if(it.carton_grams>0&&it.carton_price>0)h+='<div class="fld"><label>أو كرتونة كاملة</label><div class="wbtns"><button type="button" id="kgcarton">كرتونة '+(it.carton_grams>=1000?f(it.carton_grams/1000)+" كجم":f(it.carton_grams)+" جم")+' = '+money(it.carton_price)+'</button></div></div>';
  h+='<div class="fld"><label for="wg">أو اكتب الوزن بالجرام</label><input id="wg" type="number" inputmode="numeric" min="50" step="50" placeholder="٧٥٠"></div>';
  if(it.allow_amount!==false)h+='<div class="fld"><label for="wa">أو اشتري بمبلغ</label><input id="wa" type="number" inputmode="decimal" min="1" placeholder="٥٠"><small id="whint" class="pnote"></small></div>';
  h+='<div class="sum"><div class="tot"><span>السعر</span><span id="wprice">'+money(0)+'</span></div><div id="wweight" class="pnote"></div></div>';
  h+='<button type="button" class="btn pri" id="wadd">أضف للسلة</button><button type="button" class="btn gh" id="wclose">رجوع للأصناف</button></div>';
  sheet.innerHTML=h;sheet.classList.add("on");
  let grams=0;
  const price=it.price;
  const sync=()=>{
    const pr=price*grams/1000;
    sheet.querySelector("#wprice").textContent=money(Math.round(pr*100)/100);
    sheet.querySelector("#wweight").textContent=grams?(gramsLabel(grams/1000)+" × "+money(price)+" للكيلو"):"اختار الوزن أو المبلغ";
    sheet.querySelector("#wadd").disabled=grams<=0;
    sheet.querySelector("#wadd").style.opacity=grams>0?"":"0.5";
  };
  sheet.querySelectorAll("[data-g]").forEach(b=>b.onclick=()=>{
    grams=Number(b.dataset.g);
    sheet.querySelector("#wg").value="";
    {const _wa=sheet.querySelector("#wa"); if(_wa)_wa.value="";}
    sheet.querySelector("#whint").textContent="";
    sheet.querySelectorAll("[data-g]").forEach(x=>x.classList.toggle("on",x===b));
    sync();
  });
  sheet.querySelector("#wg").oninput=e=>{
    const g=Number(e.target.value)||0;
    grams=g>0?g:0;
    {const _wa=sheet.querySelector("#wa"); if(_wa)_wa.value="";}
    sheet.querySelector("#whint").textContent="";
    sheet.querySelectorAll("[data-g]").forEach(x=>x.classList.remove("on"));
    sync();
  };
  const waEl=sheet.querySelector("#wa"); if(waEl)waEl.oninput=e=>{
    const amt=Number(e.target.value)||0;
    if(amt>0&&price>0){
      grams=Math.max(50,Math.round((amt/price*1000)/50)*50);
      sheet.querySelector("#whint").textContent="= "+gramsLabel(grams/1000);
    }else{grams=0;sheet.querySelector("#whint").textContent=""}
    sheet.querySelector("#wg").value="";
    sheet.querySelectorAll("[data-g]").forEach(x=>x.classList.remove("on"));
    sync();
  };
  let kgCarton=false;
  const kgc=sheet.querySelector("#kgcarton");
  if(kgc)kgc.onclick=()=>{kgCarton=true;grams=it.carton_grams;sheet.querySelector("#wg").value="";const _wa=sheet.querySelector("#wa");if(_wa)_wa.value="";sheet.querySelectorAll("[data-g]").forEach(x=>x.classList.remove("on"));kgc.classList.add("on");sheet.querySelector("#wprice").textContent=money(it.carton_price);sheet.querySelector("#wweight").textContent="كرتونة "+(it.carton_grams>=1000?f(it.carton_grams/1000)+" كجم":f(it.carton_grams)+" جم")+" × "+money(it.carton_price);sheet.querySelector("#wadd").disabled=false;sheet.querySelector("#wadd").style.opacity="";};
  sheet.querySelector("#wclose").onclick=closeSheet;
  sheet.querySelector("#wadd").onclick=()=>{
    if(grams<=0)return;
    if(kgCarton&&it.carton_grams>0&&it.carton_price>0){cartPx.set(String(id),it.carton_price/(it.carton_grams/1000));}
    else{cartPx.delete(String(id));}
    const prev=cart.get(id)||0;
    cart.set(id,prev+grams/1000);
    saveCart();drawCartBar();
    toast("اتضاف للسلة: "+it.name+" — "+gramsLabel(grams/1000));
    closeSheet();
  };
  sync();
}

/* ---------- piece sheet ---------- */
function openPiece(id){
  const it=itemById(id);if(!it)return;
  const hasCarton=it.carton_qty>0&&it.carton_price>0;
  let h='<div><h4>'+esc(it.name)+'</h4>';
  const sub=(isPaw(it)?'السعر بيتحدد بعد ما نوزن — اكتب عدد القطع بس':(money(it.price)+' للقطعة'+(hasCarton?' — كرتونة '+f(it.carton_qty)+' قطعة بـ'+money(it.carton_price):'')));
  h+='<p class="pnote">'+sub+'</p>';
  h+='<div class="fld"><label>اختار العدد</label><div class="wbtns" id="nSel"></div></div>';
  h+='<div class="fld"><label for="pn">أو اكتب العدد</label><input id="pn" type="number" inputmode="numeric" min="1" step="1" placeholder="مثال: ١٥"></div>';
  if(it.allow_amount!==false&&!isPaw(it))h+='<div class="fld"><label for="pa">أو اشتري بمبلغ</label><input id="pa" type="number" inputmode="decimal" min="1" placeholder="مثال: ١٥٠"><small id="pahint" class="pnote"></small></div>';
  h+='<div class="sum"><div class="tot"><span>السعر</span><span id="pprice">'+money(0)+'</span></div><div id="pcount" class="pnote"></div></div>';
  h+='<button type="button" class="btn pri" id="padd">أضف للسلة</button><button type="button" class="btn gh" id="pclose">رجوع للأصناف</button></div>';
  sheet.innerHTML=h;sheet.classList.add("on");
  let n=0;
  const box=sheet.querySelector("#nSel");
  box.innerHTML=[1,2,3,4].map(v=>'<button type="button" data-n="'+v+'">'+f(v)+'</button>').join("");
  box.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{
    n=Number(b.dataset.n);sheet.querySelector("#pn").value="";
    box.querySelectorAll("[data-n]").forEach(x=>x.classList.toggle("on",x===b));
    sync();
  });
  function breakdown(k){
    if(!hasCarton||k<it.carton_qty)return f(k)+" قطعة × "+money(it.price);
    const c=Math.floor(k/it.carton_qty),rem=k%it.carton_qty;
    return f(c)+" كرتونة"+(rem?" + "+f(rem)+" قطعة":"")+(rem?" (القطعة جوه الكرتونة بـ"+money(Math.round((it.carton_price/it.carton_qty)*100)/100)+")":"");
  }
  const sync=()=>{
    const tot=lineTotal(it,n);
    sheet.querySelector("#pprice").textContent=isPaw(it)?"بعد الوزن":money(Math.round(tot*100)/100);
    sheet.querySelector("#pcount").textContent=n?breakdown(n):"اختار العدد";
    const b=sheet.querySelector("#padd");b.disabled=n<=0;b.style.opacity=n>0?"":"0.5";
  };
  sheet.querySelector("#pn").oninput=e=>{
    const v=Number(e.target.value)||0;
    n=v>0?Math.floor(v):0;
    box.querySelectorAll("[data-n]").forEach(x=>x.classList.remove("on"));
    sync();
  };
  const paEl=sheet.querySelector("#pa");
  if(paEl)paEl.oninput=e=>{
    const amt=Number(e.target.value)||0;
    const hint=sheet.querySelector("#pahint");
    if(amt>0){
      let best=0;
      for(let k=1;k<=300;k++){if(lineTotal(it,k)<=amt+0.001)best=k;else break;}
      n=best;
      hint.textContent=n?("= "+f(n)+" قطعة بـ"+money(Math.round(lineTotal(it,n)*100)/100)):"المبلغ مش كافي لأقل من قطعة";
      sheet.querySelector("#pn").value="";
      box.querySelectorAll("[data-n]").forEach(x=>x.classList.remove("on"));
      sync();
    }else{n=0;hint.textContent="";sync();}
  };
  sheet.querySelector("#pclose").onclick=closeSheet;
  sheet.querySelector("#padd").onclick=()=>{
    if(n<=0)return;
    cart.set(id,(cart.get(id)||0)+n);
    saveCart();drawCartBar();
    toast("اتضاف للسلة: "+it.name+" — "+f(n)+" قطعة");
    closeSheet();
  };
  sync();
}

/* ---------- cart sheet ---------- */
const sheet=$("sheet");
sheet.addEventListener("click",e=>{if(e.target===sheet)closeSheet()});
function closeSheet(){sheet.classList.remove("on");sheet.innerHTML=""}
function openCart(){
  const rows=cartItems(),brows=bundleCartRows();
  if(!rows.length&&!brows.length){closeSheet();return}
  let h='<div><h4>سلة الطلب</h4>';
  h+=brows.map(({b,q})=>'<div class="ln"><div class="t">عرض: '+esc(b.name)+'<small>'+f(bItemsCount(b))+' أصناف = '+money(b.price*q)+'</small>'+
    '<small style="display:block;color:#7d766a;font-size:11.5px;margin-top:2px">'+esc(b.items.map(x=>bItemName(x)+' × '+f(x.qty)).join(" • "))+'</small></div>'+
    '<div class="qty"><button type="button" data-bdec="'+esc(b.id)+'">−</button><b>'+f(q)+'</b><button type="button" data-binc="'+esc(b.id)+'">+</button></div>'+
    '<button type="button" class="x" data-bdel="'+esc(b.id)+'">×</button></div>').join("");
  h+=rows.map(({it,q,lt})=>{
    let lbl, cnt;
    if(isPaw(it)){lbl=f(q)+' قطعة — السعر بعد الوزن';cnt=f(q)+' قطعة';}
    else if(isKg(it)){lbl=money(it.price)+' للكيلو × '+gramsLabel(q)+' = '+money(lt);cnt=gramsLabel(q);}
    else if(it.carton_qty>0&&it.carton_price>0&&q>=it.carton_qty){
      const k=Math.floor(q/it.carton_qty),rem=q%it.carton_qty;
      lbl=(f(k)+' كرتونة'+(rem?' + '+f(rem)+' قطعة':'')+' = '+money(lt));cnt=f(q)+' قطعة';
    } else {lbl=money(it.price)+' للقطعة × '+f(q)+' = '+money(lt);cnt=f(q)+' قطعة';}
    return '<div class="ln"><div class="t">'+esc(it.name)+'<small>'+lbl+'</small></div>'+
      '<div class="qty"><button type="button" data-dec="'+esc(it.id)+'">−</button><b>'+cnt+'</b><button type="button" data-inc="'+esc(it.id)+'">+</button></div>'+
      '<button type="button" class="x" data-del="'+esc(it.id)+'">×</button></div>';
  }).join("");
  const sheetTotal=rows.reduce((a,x)=>a+(isPaw(x.it)?0:x.lt),0)+bundleTotal();
  const pawItems=rows.filter(x=>isPaw(x.it));
  h+='<div class="sum"><div class="tot"><span>الإجمالي</span><span>'+money(sheetTotal)+(pawItems.length?' + سعر '+esc(pawItems.map(x=>x.it.name).join(' و '))+' بعد الوزن':'')+'</span></div></div>';
  h+='<p style="color:#7d766a;font-size:12.5px;margin:2px 0 0">التوصيل مش داخل في الحساب، بنكلمك نأكد السعر والميعاد.</p>';
  h+='<button type="button" class="btn pri" id="toCheckout">كمل الطلب</button><button type="button" class="btn gh" id="cartClose">رجوع للأصناف</button></div>';
  sheet.innerHTML=h;sheet.classList.add("on");
  sheet.querySelector("#cartClose").onclick=closeSheet;
  sheet.querySelector("#toCheckout").onclick=openCheckout;
  sheet.querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>{const id=b.dataset.inc;const it=itemById(id);const step=it&&isKg(it)?0.25:1;cart.set(id,Math.round(((cart.get(id)||0)+step)*1000)/1000);saveCart();drawCartBar();openCart()});
  sheet.querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>{const id=b.dataset.dec;const it=itemById(id);const step=it&&isKg(it)?0.25:1;const q=Math.round(((cart.get(id)||0)-step)*1000)/1000;if(q<=0)cart.delete(id);else cart.set(id,q);saveCart();drawCartBar();cart.size?openCart():closeSheet()});
  sheet.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{cart.delete(b.dataset.del);saveCart();drawCartBar();cart.size?openCart():closeSheet()});
}

/* ---------- checkout ---------- */
function openCheckout(){
  const open=!!SHOP.delivery_open;
  mode=open?(mode||"delivery"):"pickup";
  let h='<div><h4>بيانات الطلب</h4>';
  h+='<div class="fld"><label for="cn">اسمك</label><input id="cn" type="text" autocomplete="name" placeholder="اكتب اسمك"></div>';
  h+='<div class="fld"><label for="cp">رقم الموبايل</label><input id="cp" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx"></div>';
  h+='<div class="fld"><label>هتستلم إزاي؟</label><div class="mode" id="modeBox">'+
     '<button type="button" data-m="delivery" class="'+(mode==="delivery"?"on":"")+'" '+(open?"":"disabled style=opacity:.45")+'>توصيل</button>'+
     '<button type="button" data-m="pickup" class="'+(mode==="pickup"?"on":"")+'">استلام من المحل</button></div></div>';
  h+='<div class="fld" id="addrWrap"><label for="ca">العنوان بالتفصيل</label><textarea id="ca" placeholder="الشارع، علامة مميزة، رقم العمارة/البيت"></textarea></div>';
  h+='<div class="dnote'+(open?"":" closed")+'" id="dnote">'+(open?esc(SHOP.delivery_note||"التوصيل بيتم لما تتجمع الطلبات، وهنكلمك نأكد الميعاد والسعر."):"التوصيل مقفول دلوقتي. تقدر تستلم طلبك من المحل، أو كلمنا واتساب ونشوف.")+'</div>';
  h+='<div class="fld"><label for="cnote">ملاحظات (اختياري)</label><textarea id="cnote" placeholder="أي حاجة تحب تقولها لصاحب المحل"></textarea></div>';
  const paw2=cartItems().filter(x=>isPaw(x.it));
  h+='<div class="sum"><div class="tot"><span>إجمالي الطلب</span><span>'+money(cartTotal()+bundleTotal())+(paw2.length?' + سعر '+esc(paw2.map(x=>x.it.name).join(' و '))+' بعد الوزن':'')+'</span></div></div>';
  h+='<button type="button" class="btn pri" id="sendOrder">ابعت الطلب</button><button type="button" class="btn gh" id="backCart">رجوع للسلة</button>';
  h+='<p style="color:#7d766a;font-size:12px;text-align:center;margin:10px 0 0">مفيش دفع أونلاين. بتدفع عند الاستلام.</p></div>';
  sheet.innerHTML=h;sheet.classList.add("on");
  const sync=()=>{
    $("addrWrap").style.display=mode==="delivery"?"":"none";
    sheet.querySelectorAll("#modeBox button").forEach(b=>b.classList.toggle("on",b.dataset.m===mode));
  };
  sync();
  sheet.querySelectorAll("#modeBox button").forEach(b=>b.onclick=()=>{if(b.disabled)return;mode=b.dataset.m;sync()});
  sheet.querySelector("#backCart").onclick=openCart;
  sheet.querySelector("#sendOrder").onclick=sendOrder;
}

function notifyTelegram(order){
  try{
    return fetch(SB+"/functions/v1/tg",{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY,Authorization:"Bearer "+KEY},
      body:JSON.stringify({action:"notify",order:order})}).then(r=>r.ok?r.json():null).catch(()=>null);
  }catch(e){return Promise.resolve(null)}
}

async function sendOrder(){
  const btn=sheet.querySelector("#sendOrder");
  const name=($("cn").value||"").trim(), phone=($("cp").value||"").trim();
  const addr=($("ca")?$("ca").value:"").trim(), note=($("cnote")?$("cnote").value:"").trim();
  if(name.length<2){toast("اكتب اسمك");$("cn").focus();return}
  if(!/^[0-9+\s-]{8,16}$/.test(phone)){toast("اكتب رقم موبايل صح");$("cp").focus();return}
  if(mode==="delivery"&&addr.length<5){toast("اكتب العنوان بالتفصيل");$("ca").focus();return}
  const rows=cartItems(),brows=bundleCartRows();
  if(!rows.length&&!brows.length){toast("السلة فاضية");return}
  btn.disabled=true;btn.textContent="بنسجل الطلب...";
  try{
    const r=await fetch(SB+"/functions/v1/order",{method:"POST",
      headers:{"Content-Type":"application/json",apikey:KEY,Authorization:"Bearer "+KEY},
      body:JSON.stringify({name:name,phone:phone,mode:mode,address:mode==="delivery"?addr:"",note:note,
        items:rows.map(({it,q})=>({id:it.id,qty:q})),
        bundles:brows.map(({b,q})=>({id:b.id,qty:q}))})});
    let res=null;try{res=await r.json()}catch(e){}
    if(!r.ok||!res||!res.id)throw new Error((res&&res.error)||"http "+r.status);
    cart.clear();cartPx.clear();bcart.clear();saveCart();saveBCart();drawCartBar();
    showSuccess(res.id,{customer_name:name,phone:phone,mode:mode,address:mode==="delivery"?addr:"",note:note,
      items:res.items||[],total:Number(res.total)||0},res.order_no);
  }catch(e){
    btn.disabled=false;btn.textContent="ابعت الطلب";
    toast((e&&e.message&&e.message.length<80)?e.message:"مش قادر أبعت الطلب، جرّب تاني أو ابعت واتساب");
  }
}

function showSuccess(id,body,orderNo){
  const ref=orderNo?("#"+orderNo):String(id).replace(/-/g,"").slice(0,6).toUpperCase();
  const itemsTxt=body.items.map(x=>"• "+x.name+" × "+f(x.qty)+" = "+money(x.line)).join("\n");
  const waText="طلب جديد من الموقع (رقم "+ref+")\nالاسم: "+body.customer_name+"\nالموبايل: "+body.phone+"\n"+
    (body.mode==="delivery"?"توصيل: "+body.address:"استلام من المحل")+
    (body.note?"\nملاحظات: "+body.note:"")+"\n"+itemsTxt+"\nالإجمالي: "+money(body.total);
  const phone=(SHOP.phones&&SHOP.phones[0])||"01064645164";
  sheet.innerHTML='<div class="ok"><div class="tick">✓</div><h3>طلبك وصل</h3>'+
    '<p>رقم الطلب بتاعك</p><div class="ref">'+esc(ref)+'</div>'+
    '<p>هنكلمك نأكد'+(body.mode==="delivery"?" الطلب والميعاد والسعر":" الطلب وميعاد الاستلام")+' على '+esc(body.phone)+'.</p>'+
    '<p style="font-size:13px;color:#7d766a">'+(body.mode==="delivery"?esc(SHOP.delivery_note||""):"الاستلام من المحل: "+esc(SHOP.address||""))+'</p>'+
    '<a class="btn pri" style="display:block;text-decoration:none;text-align:center" href="https://wa.me/'+waNum(phone)+'?text='+encodeURIComponent(waText)+'" target="_blank" rel="noopener noreferrer">ابعت نفس الطلب واتساب كمان</a>'+
    '<button type="button" class="btn gh" id="okClose">تمام، رجّعني للأصناف</button></div>';
  sheet.classList.add("on");
  sheet.querySelector("#okClose").onclick=()=>{closeSheet();window.scrollTo({top:0,behavior:"smooth"})};
}

/* ---------- deep link ---------- */
function openDeepLink(){
  const id=new URLSearchParams(location.search).get("p");
  if(!id)return;
  const it=itemById(id);if(!it)return;
  cat="all";term="";buildTabs();draw();
  const el=document.getElementById("p-"+id);
  if(el){setTimeout(()=>{el.scrollIntoView({block:"center"});el.classList.add("hl");setTimeout(()=>el.classList.remove("hl"),4000)},250)}
}

/* ---------- boot ---------- */
loadCart();
drawCartBar();
load();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));

/* ---------- عرض الصورة الأصلية بالحجم الكامل ---------- */
function openPhoto(src){
  if(!src) return;
  if(!document.getElementById("pvCss")){
    var st=document.createElement("style"); st.id="pvCss";
    st.textContent=".pv{position:fixed;inset:0;background:#0b0b0dee;z-index:9999;display:grid;place-items:center;padding:14px}.pv img{max-width:100%;max-height:100%;object-fit:contain;border-radius:10px}.pv .pvx{position:absolute;top:14px;left:14px;width:44px;height:44px;border:0;border-radius:50%;background:#fff;color:#111;font-size:20px;font-weight:800;line-height:44px;text-align:center;cursor:pointer}";
    document.head.appendChild(st);
  }
  var pv=document.createElement("div");
  pv.className="pv";
  var im=document.createElement("img"); im.src=src; im.alt="";
  var x=document.createElement("button"); x.className="pvx"; x.type="button"; x.textContent="✕"; x.setAttribute("aria-label","قفل");
  pv.appendChild(im); pv.appendChild(x);
  function close(){ if(pv.parentNode) pv.parentNode.removeChild(pv); document.removeEventListener("keydown",onKey); }
  function onKey(e){ if(e.key==="Escape") close(); }
  pv.addEventListener("click",function(e){ if(e.target===pv||e.target===x) close(); });
  document.addEventListener("keydown",onKey);
  document.body.appendChild(pv);
}
document.addEventListener("click",function(e){
  var im=e.target.closest?e.target.closest(".media img"):null;
  if(!im) return;
  e.preventDefault(); e.stopPropagation();
  openPhoto(im.getAttribute("src"));
},true);
