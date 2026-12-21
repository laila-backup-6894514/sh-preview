"use strict";
/* تأطير صورة الصنف وقت العرض: كل المنتج يبان + يتوسّط + ياخد مساحة معقولة من الكارت.
   مفيش أي تعديل على الملف الأصلي — بس transform على الصورة المعروضة. */
(function(){
  function bbox(img){
    var W=img.naturalWidth,H=img.naturalHeight;
    if(!W||!H) return null;
    var s=Math.min(1,160/Math.max(W,H));
    var cw=Math.max(1,Math.round(W*s)), ch=Math.max(1,Math.round(H*s));
    var c=document.createElement("canvas");c.width=cw;c.height=ch;
    var x=c.getContext("2d",{willReadFrequently:true});
    try{ x.drawImage(img,0,0,cw,ch); }catch(e){ return null; }
    var d;
    try{ d=x.getImageData(0,0,cw,ch).data; }catch(e){ return null; }
    var pts=[[0,0],[cw-1,0],[0,ch-1],[cw-1,ch-1]],br=0,bg=0,bb=0,i,c;
    for(i=0;i<4;i++){ c=(pts[i][1]*cw+pts[i][0])*4; br+=d[c];bg+=d[c+1];bb+=d[c+2]; }
    br/=4;bg/=4;bb/=4;
    var TOL=26,x0=cw,y0=ch,x1=-1,y1=-1,px,py,j,dr,dg,db;
    for(py=0;py<ch;py++){ for(px=0;px<cw;px++){
      j=(py*cw+px)*4; dr=d[j]-br; dg=d[j+1]-bg; db=d[j+2]-bb;
      if(dr*dr+dg*dg+db*db>TOL*TOL){ if(px<x0)x0=px; if(px>x1)x1=px; if(py<y0)y0=py; if(py>y1)y1=py; }
    }}
    if(x1<0||y1<0) return null;
    var cover=((x1-x0+1)*(y1-y0+1))/(cw*ch);
    if(cover>0.94) return null;                 /* مفيش خلفية تتقص */
    return {x0:x0/cw,y0:y0/ch,x1:(x1+1)/cw,y1:(y1+1)/ch};
  }
  function fit(img,frame,margin){
    margin = (margin==null?0.06:margin);
    function run(){
      var b=bbox(img); if(!b) { img.style.transform=""; return; }
      var W=img.naturalWidth,H=img.naturalHeight;
      var fw=frame.clientWidth, fh=frame.clientHeight;
      if(!fw||!fh) return;
      var ar=W/H, far=fw/fh, rw, rh;
      if(ar>far){ rw=fw; rh=fw/ar; } else { rh=fh; rw=fh*ar; }
      var bw=(b.x1-b.x0)*rw, bh=(b.y1-b.y0)*rh;
      if(bw<2||bh<2) return;
      var k=Math.min((fw*(1-2*margin))/bw, (fh*(1-2*margin))/bh);
      if(!isFinite(k)||k<=0) return;
      var cx=(b.x0+b.x1)/2, cy=(b.y0+b.y1)/2;
      var dx=(0.5-cx)*rw*k, dy=(0.5-cy)*rh*k;
      img.style.transform="translate("+dx.toFixed(1)+"px,"+dy.toFixed(1)+"px) scale("+k.toFixed(3)+")";
    }
    if(img.complete&&img.naturalWidth) run(); else img.addEventListener("load",run,{once:true});
  }
  window.shawhaFit=fit;
  window.shawhaFitAll=function(root){
    (root||document).querySelectorAll(".media img, .bthumb img, .bph img").forEach(function(img){
      var f=img.parentElement; if(f) fit(img,f);
    });
  };
})();
