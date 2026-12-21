"use strict";
/* معالجة صورة الصنف قبل الرفع: قص الخلفية + توسيط + وضوح بسيط */
(function(){
function prep(file){
  /* قصّ الخلفية الفاضية + توسيط المنتج + تحسين وضوح بسيط، كله قبل الرفع */
  return new Promise((res,rej)=>{
    const img=new Image();
    img.onload=()=>{
      try{
        const W=img.naturalWidth||img.width, H=img.naturalHeight||img.height;
        const src=document.createElement("canvas");src.width=W;src.height=H;
        const sx=src.getContext("2d");sx.drawImage(img,0,0,W,H);
        let box={x0:0,y0:0,x1:W,y1:H};
        try{ box=trimBox(sx,W,H); }catch(e){}
        const bw=Math.max(1,box.x1-box.x0), bh=Math.max(1,box.y1-box.y0);
        const OUT=1000, PAD=Math.round(OUT*0.05);
        const inner=OUT-PAD*2;
        const k=Math.min(inner/bw,inner/bh);
        const dw=Math.round(bw*k), dh=Math.round(bh*k);
        const c=document.createElement("canvas");c.width=OUT;c.height=OUT;
        const x=c.getContext("2d");
        x.fillStyle="#ffffff";x.fillRect(0,0,OUT,OUT);
        try{ x.filter="contrast(1.05) brightness(1.02) saturate(1.03)"; }catch(e){}
        x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";
        x.drawImage(src,box.x0,box.y0,bw,bh,Math.round((OUT-dw)/2),Math.round((OUT-dh)/2),dw,dh);
        c.toBlob(b=>b?res(b):rej(new Error("blob")),"image/jpeg",0.86);
      }catch(e){rej(e)}
      URL.revokeObjectURL(img.src);
    };
    img.onerror=rej;
    img.src=URL.createObjectURL(file);
  });
}
function trimBox(ctx,W,H){
  const d=ctx.getImageData(0,0,W,H).data;
  const step=Math.max(1,Math.round(Math.min(W,H)/400));
  function px(px_,py_){const i=(py_*W+px_)*4;return [d[i],d[i+1],d[i+2]]}
  // لون الخلفية = متوسط الأركان
  const pts=[[0,0],[W-1,0],[0,H-1],[W-1,H-1]];
  let br=0,bg=0,bb=0;
  for(const [cx,cy] of pts){const c=px(cx,cy);br+=c[0];bg+=c[1];bb+=c[2]}
  br/=4;bg/=4;bb/=4;
  const TOL=26;
  let x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0;y<H;y+=step){
    for(let x=0;x<W;x+=step){
      const i=(y*W+x)*4;
      const dr=d[i]-br, dg=d[i+1]-bg, db=d[i+2]-bb;
      if(Math.sqrt(dr*dr+dg*dg+db*db)>TOL){
        if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y;
      }
    }
  }
  if(x1<0||y1<0) return {x0:0,y0:0,x1:W,y1:H};
  // لو المنتج واخد الصورة كلها تقريبًا، منقصش
  const cover=((x1-x0)*(y1-y0))/(W*H);
  if(cover>0.94) return {x0:0,y0:0,x1:W,y1:H};
  const m=Math.round(Math.max(x1-x0,y1-y0)*0.03)+2;
  return {x0:Math.max(0,x0-m),y0:Math.max(0,y0-m),x1:Math.min(W,x1+m),y1:Math.min(H,y1+m)};
}

window.shawhaPrepPhoto=prep;
})();
