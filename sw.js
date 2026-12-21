const C="shawha-v6";
const ASSETS=["./","index.html","app.js","icon.svg","icon-192.png","icon-512.png","manifest.webmanifest"];
const SKIP=["/api/","admin","orders","purge","meter"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin)return;
  if(SKIP.some(s=>u.pathname.indexOf(s)>=0))return;
  e.respondWith(fetch(e.request).then(r=>{
    if(r&&r.status===200&&r.type==="basic"){const c=r.clone();caches.open(C).then(x=>x.put(e.request,c)).catch(()=>{})}
    return r;
  }).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))));
});

self.addEventListener("push",function(e){
  var d={};
  try{ d=e.data?e.data.json():{}; }catch(err){ d={ title:"طلب جديد", body:(e.data?e.data.text():"") }; }
  var title=d.title||"شوحها متطلبهاش";
  var opts={ body:d.body||"", icon:"icon-192.png", badge:"icon-192.png", dir:"rtl", lang:"ar",
             tag:d.tag||"shawha", data:{ url:d.url||"/a-7k4q9m2xt8-orders" } };
  e.waitUntil(self.registration.showNotification(title, opts));
});
self.addEventListener("notificationclick",function(e){
  e.notification.close();
  var target=(e.notification.data&&e.notification.data.url)||"/a-7k4q9m2xt8-orders";
  if(target.indexOf("/a-7k4q9m2xt8")<0) target="/a-7k4q9m2xt8-orders";
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(function(list){
    var open=null;
    for(var i=0;i<list.length;i++){
      var u=list[i].url||"";
      if(u.indexOf("/a-7k4q9m2xt8")>=0){ open=list[i]; break; }
    }
    if(open){
      var here=open.url||"";
      if(here.indexOf(target)>=0) return open.focus();
      if(open.navigate){ return open.navigate(target).then(function(c){ return (c||open).focus(); }).catch(function(){ return open.focus(); }); }
      return open.focus();
    }
    return clients.openWindow(target);
  }));
});
