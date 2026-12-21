"use strict";
/* تأطير صورة الصنف وقت العرض:
   1) بندور على منطقة المنتج (أعلى تفاصيل/تشبّع لوني) ونوسّط الكارت عليها.
   2) لو ماعرفناش نتأكد، بنوسّط الصورة كلها.
   مفيش أي تعديل على الملف الأصلي. */
(function(){
  function focusBox(img){
    var W=img.naturalWidth,H=img.naturalHeight;
    if(!W||!H) return null;
    var s=Math.min(1,140/Math.max(W,H));
    var cw=Math.max(8,Math.round(W*s)), ch=Math.max(8,Math.round(H*s));
    var c=document.createElement("canvas");c.width=cw;c.height=ch;
    var x=c.getContext("2d",{willReadFrequently:true});
    try{ x.drawImage(img,0,0,cw,ch); }catch(e){ return null; }
    var d;
    try{ d=x.getImageData(0,0,cw,ch).data; }catch(e){ return null; }
    var i,px,py,j,r,g,b,mx,mn,sat,lum;
    var energy=new Float32Array(cw*ch);
    var total=0;
    for(py=0;py<ch;py++){
      for(px=0;px<cw;px++){
        j=(py*cw+px)*4; r=d[j];g=d[j+1];b=d[j+2];
        mx=Math.max(r,g,b); mn=Math.min(r,g,b);
        sat=mx-mn;                       /* تشبّع اللون */
        lum=(r*0.299+g*0.587+b*0.114);
        var e=sat*1.0;
        if(px>0&&py>0){                  /* اختلاف عن الجار = تفاصيل/حواف */
          var k=j-4, k2=j-cw*4;
          e+=Math.abs(lum-(d[k]*0.299+d[k+1]*0.587+d[k+2]*0.114))*0.8;
          e+=Math.abs(lum-(d[k2]*0.299+d[k2+1]*0.587+d[k2+2]*0.114))*0.8;
        }
        energy[py*cw+px]=e; total+=e;
      }
    }
    if(total<=0) return null;
    /* مركز الثقل */
    var sx=0,sy=0;
    for(py=0;py<ch;py++){ for(px=0;px<cw;px++){ var e2=energy[py*cw+px]; sx+=px*e2; sy+=py*e2; } }
    var cx=sx/total, cy=sy/total;
    /* مدى الطاقة: نجمع نص الطاقة حوالين المركز */
    var best=0;
    for(py=0;py<ch;py++){
      for(px=0;px<cw;px++){
        var dx=px-cx, dy=py-cy, dist=Math.sqrt(dx*dx+dy*dy);
        var e3=energy[py*cw+px]/(1+dist*0.35);
        if(e3>best) best=e3;
      }
    }
    /* نصف قطر يغطي 70% من الطاقة الموزونة */
    var rad=Math.max(cw,ch);
    for(var rr=Math.max(cw,ch)/2; rr>4; rr-=1){
      var sum=0;
      for(py=0;py<ch;py+=1){
        for(px=0;px<cw;px+=1){
          var ddx=px-cx, ddy=py-cy;
          if(ddx*ddx+ddy*ddy<=rr*rr) sum+=energy[py*cw+px];
        }
      }
      if(sum>=total*0.70){ rad=rr; break; }
    }
    var bw=Math.min(Math.max(rad*2, Math.min(cw,ch)*0.50), Math.min(cw,ch)*0.85);
    var bh=bw;
    var bx=cx-bw/2, by=cy-bh/2;
    /* هامش 12% */
    var pad=bw*0.10; bx-=pad; by-=pad; bw+=pad*2; bh+=pad*2;
    /* قص على حدود الصورة */
    if(bx<0){bw+=bx;bx=0}
    if(by<0){bh+=by;by=0}
    if(bx+bw>cw) bw=cw-bx;
    if(by+bh>ch) bh=ch-by;
    if(bw<8||bh<8) return null;
    return {x0:bx/cw, y0:by/ch, x1:(bx+bw)/cw, y1:(by+bh)/ch};
  }
  function fit(img,frame,margin){
    margin=(margin==null?0.08:margin);
    function run(){
      var fw=frame.clientWidth, fh=frame.clientHeight;
      if(!fw||!fh) return;
      var b=focusBox(img);
      if(!b){ img.style.transform=""; return; }
      var W=img.naturalWidth,H=img.naturalHeight;
      /* الصورة معروضة بـ object-fit: contain جوه العنصر */
      var elW=img.clientWidth, elH=img.clientHeight;
      var k0=Math.min(elW/W, elH/H);
      var rw=W*k0, rh=H*k0;
      var ix=(elW-rw)/2, iy=(elH-rh)/2;
      var bx=ix+b.x0*rw, by=iy+b.y0*rh, bw=(b.x1-b.x0)*rw, bh=(b.y1-b.y0)*rh;
      if(bw<2||bh<2) return;
      var k=Math.min(elW*(1-2*margin)/bw, elH*(1-2*margin)/bh);
      if(!isFinite(k)||k<=0) return;
      if(k<1) k=1;
      k=1; /* الإطار بقى كبير: الصورة كاملة من غير أي قص */
      var cx=bx+bw/2, cy=by+bh/2;
      var dx=-(cx-elW/2)*k, dy=-(cy-elH/2)*k;
      img.style.transform="translate("+dx.toFixed(1)+"px,"+dy.toFixed(1)+"px) scale("+k.toFixed(3)+")";
    }
    if(img.complete&&img.naturalWidth) run(); else img.addEventListener("load",run,{once:true});
  }
  /* الإطار الجديد: عرض الكارت بالكامل.
     - صورة طويلة (أطول من الإطار): تملأ العرض، ونقص من فوق وتحت بعيد عن المنتج.
     - صورة عريضة (أعرض من الإطار): تظهر كاملة بالعرض والباقي بيتغطى بصورة مموّهة. */
  function productRows(img){
    var W=img.naturalWidth,H=img.naturalHeight;
    var s=Math.min(1,160/Math.max(W,H));
    var cw=Math.max(8,Math.round(W*s)), ch=Math.max(8,Math.round(H*s));
    var c=document.createElement("canvas");c.width=cw;c.height=ch;
    var x=c.getContext("2d",{willReadFrequently:true});
    try{ x.drawImage(img,0,0,cw,ch); }catch(e){ return null; }
    var d;
    try{ d=x.getImageData(0,0,cw,ch).data; }catch(e){ return null; }
    var y,px,j,r,g,b,mx,mn,cnt,first=-1,last=-1;
    for(y=0;y<ch;y++){
      cnt=0;
      for(px=0;px<cw;px++){
        j=(y*cw+px)*4; r=d[j]; g=d[j+1]; b=d[j+2];
        mx=Math.max(r,g,b); mn=Math.min(r,g,b);
        if((mx-mn)>45 && mx<245) cnt++;      /* لون مش أبيض ومش رمادي الحيط */
      }
      if(cnt>cw*0.02){ if(first<0) first=y; last=y; }
    }
    if(first<0) return null;
    return {y0:first/ch, y1:last/ch};
  }
  function apply(img){
    if(!img) return;
    var W=img.naturalWidth,H=img.naturalHeight;
    var fr=img.parentElement; if(!fr) return;
    if(!W||!H){ img.addEventListener("load",function(){apply(img)},{once:true}); return; }
    var fw=fr.clientWidth, fh=fr.clientHeight; if(!fw||!fh) return;
    img.style.transform="";
    if(W/H >= fw/fh){                 /* عريضة: الصورة كاملة */
      img.style.objectFit="contain";
      img.style.objectPosition="50% 50%";
      return;
    }
    img.style.objectFit="cover";      /* طويلة: تملأ الكارت */
    var k=Math.max(fw/W, fh/H), rh=H*k;
    var vis=fh/rh;                    /* نسبة الطول اللي بتظهر */
    var box=productRows(img);
    var top;
    if(box){
      if((box.y1-box.y0)<=vis*0.94){  /* المنتج داخل الإطار: نوسّطه */
        top=(box.y0+box.y1)/2 - vis/2;
      }else{                          /* المنتج أطول: نبدأ من فوقه */
        top=box.y0-0.01;
      }
    }else{
      top=(1-vis)/2;
    }
    top=Math.max(0,Math.min(1-vis,top));
    var py=(rh>fh+1)?(top*rh/(rh-fh)):0.5;
    img.style.objectPosition="50% "+(Math.min(1,Math.max(0,py))*100).toFixed(1)+"%";
  }
  window.shawhaFit=apply;
  window.shawhaFitAll=function(root){
    (root||document).querySelectorAll(".media img.sharp").forEach(function(img){ apply(img); });
  };
})();
