'use strict';
const pink='#ff347d', ink='#180d19', cream='#fbf6ec',blue='#2316bb',acid='#e6ff12',dark='#16151a';
const displays=new WeakMap();
function contextFor(canvas) {
 const ratio=Math.min(devicePixelRatio||1,2,2500/Math.max(1,canvas.clientWidth));
 const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
 if(!w||!h)return;
 let c=displays.get(canvas);
 if(!c){ c=canvas.getContext('2d',{alpha:false});displays.set(canvas,c) }
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 c.setTransform(1,0,0,1,0,0);c.textAlign='center';c.textBaseline='alphabetic';c.lineJoin='round';c.globalAlpha=1;
 return {c,w,h};
}
// Geometry uses one unit per monitor height. The laptop starts at 1.0.
const lowerHeight=.74;
const unit=v=>lim(v,0,1),lerp=(a,b,u)=>a+(b-a)*u;
function ramp(x,from=0,to=1){const v=unit((x-from)/(to-from));return v*v*(3-2*v)}
// Fifth-order interpolation has no velocity or acceleration jump at
// either end. A bell is useful for temporary bends and soft compression.
function ease(x,from=0,to=1){
 const u=unit((x-from)/(to-from));
 return u*u*u*(10+u*(6*u-15))
}
function bell(x){const t=unit(x);return (4*t*(1-t))**3}
const fontSize=128,measurements=new Map();
function clearMetrics(){measurements.clear();orbitLayouts.clear()}
function face(c){
 c.font='700 '+fontSize+'px Display, sans-serif';
 c.textBaseline='alphabetic';c.textAlign='center';c.lineWidth=fontSize*.047;
 if('letterSpacing' in c)c.letterSpacing=(-fontSize*.012)+'px';
}
function metrics(c,text){
 let m=measurements.get(text);
 if(!m){
   face(c);const box=c.measureText(text);
   m={width:Math.max(.01,box.width/fontSize),middle:(box.actualBoundingBoxAscent-box.actualBoundingBoxDescent)/(2*fontSize)};
   if(measurements.size>=1800)measurements.clear();
   measurements.set(text,m);
 }
 return m
}
function paper(o,colour){o.c.fillStyle=colour;o.c.fillRect(0,0,o.w,o.h)}
function paint(o,text,x,y,size,col,alpha=1,marker=null,stretch=1,baseline=false,thick=true){
 if(!text||alpha<.003||size<=0)return;
 const c=o.c,m=metrics(c,text);
 c.save();c.translate(x,y);c.scale(size/fontSize,size*stretch/fontSize);
 c.globalAlpha=unit(alpha);
 if(marker){
   c.fillStyle=marker;c.fillRect(-(m.width/2+.135)*fontSize,-.53*fontSize,(m.width+.27)*fontSize,1.06*fontSize)
 }
 const b=fontSize*(baseline?.303:m.middle);
 c.fillStyle=col;
 if(thick&&alpha>.48){
   c.globalAlpha=alpha*ramp(alpha,.48,1);c.strokeStyle=col;c.strokeText(text,0,b);c.globalAlpha=unit(alpha)
 }
 c.fillText(text,0,b);
 c.restore()
}
function fit(o,text,size,maxWidth){return Math.min(size,maxWidth/metrics(o.c,text).width)}
function centerWord(o,text,col,sz,wd,y=.5){
 paint(o,text,o.w/2,o.h*y,fit(o,text,sz*o.h,wd*o.w),col)
}
function motion(a,fx){
 const {at,duration,launch,text,old,k}=a.cue;
 const q=a.t>=at-1e-8||duration<.0001?1:unit((a.t-launch)/duration);
 return {q,text,old,k,fx,dir:a.serial%2?1:-1,duration}
}
// At the seam both views use the same tangent, center and type size. The two
// clipped halves meet without starting a second animation in the lower view.
function flightY(q,begin,end,bottom){
 // The same cubic glide is visible on both sides of the seam. Smooth
 // deviations far from the seam allow any source and destination height.
 const u=unit(q),t=u*2-1;
 const base=1+.46*(1.5*t-.5*t*t*t);
 // Extremely high or low lyric rows have little room for deceleration.
 // Compress the ends monotonically so a landing never needs to backtrack.
 const room=bottom?end*lowerHeight:1-begin;
 if(room<.355){
   const keep=Math.max(.001,room*.36);
   const travel=(base-1)*(bottom?1:-1)-keep;
   if(travel<=0)return base;
   const target=Math.max(.001,room-keep);
   const bend=1/target**2-1/(.46-keep)**2;
   return 1+(bottom?1:-1)*(keep+travel/Math.sqrt(1+travel*travel*bend))
 }
 const adjust=bottom?(end*lowerHeight-.46)*ease(u,.575,1):(begin-.54)*(1-ease(u,0,.425));
 return base+adjust
}
function fly(o,m,slot,bottom){
 const {c,w,h}=o,{q,text}=m;
 if(bottom?q<.39:q>.79)return;
 const marker=slot.marker;
 const unitH=bottom?h/lowerHeight:h;
 const seamSize=Math.min((marker?.128:.182),.83/(metrics(c,text).width+.27))*unitH;
 const center=w/2,fold=m.fx===4,flap=m.fx===2,echoing=m.fx===3;
 const location=u=>{
   const v=bottom?ramp(u,.548,.99):1-ramp(u,0,.452);
   const curl=Math.sin(Math.PI*v)*m.dir*ramp(m.duration,.07,.46);
   const x=lerp(center,slot.x,v)+curl*unitH*(fold?.095:flap?.04:0);
   const y=(flightY(u,slot.y/h,slot.y/h,bottom)-(bottom?1:0))*unitH;
   const size=lerp(seamSize,slot.size,v);
   const angle=curl*(fold?.255:flap?.16:0);
   return {x,y,size,angle}
 };
 const at=location(q);
 // Draw a directional wake behind the sharp leading word. Both ends are
 // sampled on the same playback timeline, so pausing mid-flight freezes it.
 const wake=ramp(q,.055,.38)*(1-ramp(q,.59,.89));
 if(wake>.01){
   const samples=fold?6:echoing?14:9;
   for(let i=samples;i>0;i--){
     const f=i/samples,v=location(q-f*.188);
     if(v.y+v.size<0||v.y-v.size>h)continue;
     if(fold){
       c.save();turn(c,v.x,v.y,v.angle);c.globalAlpha=.155*wake*(1-f);
       c.fillStyle='#deab29';
       c.fillRect(v.x-v.size*(metrics(c,text).width/2+.135),v.y-v.size*.53,v.size*(metrics(c,text).width+.27),v.size*1.06);
       c.restore()
     }else{
       const col=echoing&&f>.59?(bottom?'#db31b3':'#68edff'):slot.col;
       paint(o,text,v.x,v.y,v.size,col,wake*(.03+.24*(1-f)),marker,1+f*.27,false,false)
     }
   }
 }
 if(at.y+at.size<0||at.y-at.size>h)return;
 const impact=bell((q-.636)/.364);
 c.save();turn(c,at.x,at.y,at.angle);
 if(fold&&wake>.01){
   const width=(metrics(c,text).width+.27)*at.size;
   c.save();c.globalAlpha=wake*.26;c.fillStyle='#40253b';
   c.fillRect(at.x-width/2+at.size*.046,at.y-at.size*.42,width,at.size*1.1);
   c.restore()
 }
 if(echoing&&bottom&&q>.63){
   const time=ramp(q,.63,1);
   burst(o,at.x,at.y,time,'#3918ce',Math.min(w*.43,h*.53),m.dir,14)
 }
 const squash=flap?.068:echoing?.064:.038;
 paint(o,text,at.x,at.y,at.size*(1+squash*.62*impact),slot.col,slot.alpha??1,marker,1+(fold?.025:.079)*wake-squash*impact);
 if(fold&&wake>.04){
   const edge=at.x+(metrics(c,text).width+.27)*at.size*.5;
   const fy=at.y+at.size*.53,corner=at.size*.245*wake;
   c.beginPath();c.moveTo(edge-corner,fy);c.lineTo(edge,fy-corner);c.lineTo(edge-corner,fy-corner);c.closePath();
   c.fillStyle='#fffed3';c.fill();
   c.beginPath();c.moveTo(edge-corner,fy);c.lineTo(edge,fy-corner);c.lineTo(edge,fy);c.closePath();
   c.fillStyle='#b7b531';c.fill()
 }
 c.restore()
}
function replace(o,m,fg,scale,width,center=.5,outgoing=fg){
 const {w,h}=o,depart=ease(m.q,.29,.789);
 if(m.old&&depart<1){
   const fs=fit(o,m.old,h*scale,width*w);
   if(m.fx===1&&depart>0){
     for(let i=0;i<4;i++){
       const part=ramp(depart,i*.076,.72+i*.076);
       cSlice(o,m.old,fs,center,outgoing,part,i)
     }
   }else if(m.fx===2){
     const y=h*center+fs*.40;
     cFlip(o,m.old,fs,fg,y,depart)
   }else{
     if(m.fx===3&&depart>0){
       for(let n=1;n<=3;n++)inkOutline(o,m.old,w/2,h*(center+depart*.18),fs*(1+depart*n*.31),fg,Math.sin(Math.PI*depart)*.28)
     }
     paint(o,m.old,w/2,h*(center+depart*.31),fs*(1-depart*.17),outgoing,1-depart)
   }
 }
 fly(o,m,{x:w/2,y:h*center,size:fit(o,m.text,scale*h,width*w),col:fg},true)
}
function cSlice(o,text,size,cy,col,p,i){
 const {c,w,h}=o,y=cy*h;
 c.save();c.beginPath();c.rect(0,y-size*.56+i*size*.28,w,size*.28+.5);c.clip();
 paint(o,text,w/2+(i%2?1:-1)*p*w*.69,y,size,col,1-p);
 c.restore()
}
function cFlip(o,text,size,col,y,p){
 const {c,w}=o;
 c.save();c.translate(w/2,y);c.transform(1,0,.22*p,Math.max(.01,Math.cos(p*Math.PI*.5)),0,0);
 paint(o,text,0,-size*.40,size,col,1-p);c.restore()
}
function mixInk(bg,fg,alpha){
 const rgb=[1,3,5].map(i=>Math.round(lerp(parseInt(bg.slice(i,i+2),16),parseInt(fg.slice(i,i+2),16),alpha)));
 return 'rgb('+rgb.join(',')+')'
}
const schemes=[[ink,pink],[pink,ink],[cream,'#243de5'],[ink,pink],['#ff498a',ink],[cream,'#2639dd']];
function tiles(o,a,bottom,m){
 const {c,w,h}=o;
 const serial=a.span<.34?Math.floor(a.w[a.j].t/.55):a.serial;
 const [bg,fg]=schemes[serial%schemes.length];
 const previousSerial=a.prevSpan<.34?Math.floor(a.cue.previousAt/.55):a.serial-1;
 const [oldBg,oldFg]=schemes[(previousSerial+schemes.length)%schemes.length];
 paper(o,!bottom&&m.old?oldBg:bg);
 if(bottom){
   // Stretch a held syllable continuously, including the start of its exit.
   const hold=(word,elapsed,span)=>span>.85&&/[aeiou]/i.test(word)&&word.length>2&&word.length<10?
     bell((elapsed/span-.015)/.53):0;
   const stretch=hold(a.word,a.t-a.w[a.j].t,a.span)+hold(m.old,a.t-a.cue.previousAt,a.prevSpan)*(1-ease(m.q,0,.36));
   // Carry the incoming colour through the boundary like a drop of ink.
   const wash=m.old?ramp(m.q,.414,.845):1;
   if(wash<1){
     paper(o,oldBg);
     if(wash>0){
       const radius=Math.hypot(w*.5,h)*wash;
       c.fillStyle=bg;c.beginPath();c.arc(w/2,0,radius,0,circle);c.fill();
       c.strokeStyle=fg;c.lineWidth=h*.023*Math.sin(wash*Math.PI);c.stroke()
     }
   }
   c.save();c.translate(w/2,h/2);c.scale(1+.082*stretch,1-.036*stretch);c.translate(-w/2,-h/2);
   if(wash>0&&wash<1){
     const mix=mixInk(oldFg,fg,Math.min(1,wash*1.3));
     replace(o,m,fg,.6,.86,.5,mix)
   }else replace(o,m,wash===0?oldFg:fg,.6,.86);
   c.restore();
   return
 }
 const rows=w/h<1?10:6,step=h/rows,mid=rows/2;
 const sz=fit(o,a.word,step*.887,w*.73);
 const cell=metrics(c,a.word).width*sz+sz*.6;
 const from=(mid+.5)*step;
 const launch=ramp(m.q,.07,.315)*(1-ramp(m.q,.59,.825));
 let sx=w/2;
 for(let r=0;r<rows;r++){
   const dir=r%2?-1:1,dist=Math.abs(r+.5-mid);
   const off=dir*((a.since*.246)%1)+(r!==mid&&r%2!==mid%2?-.44:0);
   const peel=m.old?ramp(m.q,Math.abs(r-mid)*.035,.238+Math.abs(r-mid)*.035):1;
   const roll=Math.sin((peel-1)*Math.PI*.5);
   const x=w/2+off*cell+dir*roll*sz*.66;
   if(r===mid)sx=x;
   const y=(r+.5)*step;
   if(m.old&&peel>0){
     c.fillStyle=bg;c.fillRect(0,step*(r+1-peel)-.5*peel,w,step*peel+peel)
   }
   if(peel<1){
     const oldSize=fit(o,a.prev,step*.887,w*.73);
     const oldCell=metrics(c,a.prev).width*oldSize+oldSize*.6;
     const oldCount=Math.ceil(w*.5/oldCell)+2;
     c.save();
     if(peel>0){c.beginPath();c.rect(0,step*r,w,step+.6);c.clip()}
     for(let j=-oldCount;j<=oldCount;j++){
       const drift=(a.t-a.cue.previousLaunch)*.246%1;
       const px=w/2+(j+dir*drift+(r!==mid&&r%2!==mid%2?-.44:0))*oldCell;
       const shade=dist<1?1:(oldBg===ink?.58:.31)*.65**(dist-1.5);
       paint(o,a.prev,px,y-peel*step,oldSize,shade===1?oldFg:mixInk(oldBg,oldFg,shade),1-peel,null,1,true)
     }
     c.restore()
   }
   const side=bg===ink?.58:.31;
   const alpha=dist<1?1:side*Math.pow(.65,dist-1.5);
   const count=Math.ceil(w*.5/cell)+2;
   const color=alpha===1?fg:mixInk(bg,fg,alpha);
   for(let j=-count;j<=count;j++){
     const xx=x+j*cell;
     const dim=r>=mid&&Math.abs(xx-w/2)<w*.19+cell*.42?1-.85*launch:1;
     paint(o,a.word,xx,y+step*.43*(1-peel),sz,color,dim*peel,null,1,true)
   }
 }
 if(m.q<.79)fly(o,m,{x:sx,y:from,size:sz,col:fg,alpha:a.prev?ramp(m.q,.06,.21):1},false)
}
function echo(o,a,bottom,m){
 const {c,w,h}=o;
 if(bottom){paper(o,'#edff2e');replace(o,m,blue,.415,.85);return}
 paper(o,'#2111bd');
 const pump=Math.sin(Math.PI*ramp(m.q,.05,.875));
 const phase=(a.t*.76+.084*(a.serial+ramp(m.q)))%1;
 const tilt=m.dir*.063*pump;
 c.save();turn(c,w/2,h/2,tilt);
 for(let j=0;j<4;j++){
   const z=(j+phase)/4,scale=.125+1.05*z**1.76;
   const x=(1-scale)*w/2,y=(1-scale)*h/2+pump*h*.04*(1-z);
   c.strokeStyle='rgba(215,211,255,'+(.84*Math.sin(Math.PI*z))+')';c.lineWidth=Math.max(1,h*.0037);
   c.beginPath();
   if(c.roundRect)c.roundRect(x,y,w*scale,h*scale,Math.max(1,h*scale*.047));
   else c.rect(x,y,w*scale,h*scale);
   c.stroke()
 }
 c.restore();
 if(m.q<.66){
   const launch=ramp(m.q,.015,.66);
   for(let j=0;j<12;j++){
     const phi=j*circle/12+tilt;
     const r=launch*(.56+.18*Math.sin(j*97));
     c.save();c.translate(w/2,h*.49);c.rotate(phi);
     c.globalAlpha=.75*Math.sin(launch*Math.PI);
     c.fillStyle=j%2?'#9d91ff':'#eaff79';
     c.fillRect((r+.17)*h,0,h*(.039+.115*launch),h*.006);c.restore()
   }
 }
 const yellow='#f4ff41';
 const cross=m.old?ease(m.q,0,.312):1;
 function stack(word,opacity,lift,depth){
   if(opacity<=0)return;
   const fs=fit(o,word,.203*h,.49*w)*(1-lift*.29);
   for(let i=4;i>=0;i--){
     const z=i+(i?depth*.47:0);
     const yy=.49-.245*(1-Math.pow(.66,z))-.124*lift;
     paint(o,word,w/2,yy*h,fs*Math.pow(.57,z),yellow,opacity*(i?.64*Math.pow(.72,i-1):1))
   }
 }
 stack(m.old,1-cross,cross,1);
 stack(a.word,cross,0,ramp(m.q,0,.55));
 fly(o,m,{x:w/2,y:h*.49,size:fit(o,a.word,.203*h,.49*w),col:yellow,alpha:cross},false)
}
function compose(o,a,scale){
 const {c,w,h}=o,limit=.89*w;
 let size=Math.min(w*.119,h*scale);
 for(let attempt=0;attempt<48;attempt++){
   let rows=[{words:[],width:0}],gap=size*.245;
   for(const [j,word] of a.w.entries()){
     const len=metrics(c,word.s).width*size;
     if(rows.at(-1).width+gap+len>limit&&rows.at(-1).width)rows.push({words:[],width:0});
     let r=rows.at(-1);r.words.push({str:word.s,j,len});r.width+=(r.width?gap:0)+len;
   }
   if((rows.length*size*1.11<h*.87&&rows.every(r=>r.width<=limit))||attempt===47){
     // Balance adjacent rows so a short last word need not sit on its own.
     for(let i=rows.length-1;i>0;i--){
       const left=rows[i-1],right=rows[i];
       while(left.words.length>1){
         const last=left.words.at(-1),moved=last.len+gap;
         if(right.width+moved>limit||right.width+moved>=left.width)break;
         left.width-=moved;right.width+=moved;
         right.words.unshift(left.words.pop())
       }
     }
     let y=(h-(rows.length-1)*size*1.105)/2;
     const parts=[];
     for(const row of rows){
       let x=(w-row.width)/2;
       for(const token of row.words){
         parts.push({...token,x:x+token.len/2,y});x+=token.len+gap
       }
       y+=size*1.105
     }
     return {parts,size}
   }
   size*=.89
 }
}
function letters(o,a,bottom,m){
 const {c,w,h}=o;
 if(bottom){
   paper(o,'#ebff20');replace(o,m,dark,.716,.8,.421);
   const progress=m.k===0&&a.prev?ease(m.q,.22,.78):1;
   if(progress!==1)paint(o,a.prev,w/2,h*(.866+.043*progress),fit(o,a.prev,h*.086,w*.86),dark,1-progress);
   paint(o,a.word,w/2,h*(.866-.043*(1-progress)),fit(o,a.word,h*.086,w*.86),dark,progress);
   return
 }
 paper(o,cream);
 const {parts,size}=compose(o,a,.247),active=parts[a.j];
 function markerFor(token,chars,i,sizeForLetter=size){
   const prefix=chars.slice(0,i).join('');
   const left=prefix?metrics(c,prefix).width*sizeForLetter:0;
   const right=metrics(c,prefix+chars[i]).width*sizeForLetter;
   return {x:token.x-token.len/2+(left+right)/2,y:token.y,width:right-left+sizeForLetter*.086}
 }
 const target=markerFor(active,a.chars,m.k);
 const prior=m.k?active:parts[a.j-1];
 const prev=prior?markerFor(prior,Array.from(prior.str),a.cue.previousK):target;
 const glide=ramp(m.q,0,.52),sameRow=prev.y===target.y;
 const center=sameRow?lerp(prev.x,target.x,glide):target.x;
 const length=lerp(prev.width,target.width,glide);
 const enter=a.j===0&&m.k===0&&m.old?ease(m.q,0,.55):1;
 if(enter<1){
   const last=a.ls[a.i-1]?.words;
   if(last?.length){
     const line=compose(o,{w:last},.247);
     const token=line.parts.at(-1),mark=markerFor(token,Array.from(token.str),a.cue.previousK,line.size);
     c.save();c.fillStyle=acid;c.globalAlpha=1-enter;
     c.fillRect(mark.x-mark.width/2,mark.y-line.size*(.557+.47*enter),mark.width,line.size*1.114);c.restore();
     for(const part of line.parts)paint(o,part.str,part.x,part.y-line.size*.47*enter,line.size,dark,1-enter,null,1,true)
   }
 }
 c.save();c.fillStyle=acid;
 if(!sameRow){
   c.globalAlpha=1-glide;c.fillRect(prev.x-prev.width/2,prev.y-size*.557,prev.width,size*1.114)
 }
 c.globalAlpha=enter*(sameRow?1:glide);
 c.fillRect(center-length/2,active.y-size*.557,length,size*1.114);c.restore();
 for(const token of parts){
   const jump=token.j===a.j?Math.sin(Math.PI*ramp(m.q,.03,.48)):0;
   const wind=1-enter;
   const activeInk=token.j===a.j&&m.k===0&&a.j>0?lerp(.116,1,glide):1;
   paint(o,token.str,token.x,token.y+wind*size*.25-jump*size*.022,size,dark,enter*(token.j>a.j?.116:activeInk),null,1+jump*.054-wind*.14,true)
 }
 if(m.q<.79)fly(o,m,{x:center,y:active.y,size,col:dark,marker:acid,alpha:ramp(m.q,.055,.23)},false)
}
// Original English copy for the moving newspaper.
const articleLeft=[
 'Before the sun reached the roofs on the east side, a tram rattled past the market. The driver rang the bell twice and waved to a woman carrying a paper bag of oranges. A boy in a red coat was already waiting at the corner.',
 'Just across the river a line of bicycles stood outside the bakery. The doors were wide open and the smell of fresh bread drifted all the way to the station. Someone had left a blue umbrella on the platform.',
 'On the other side of town the last stars were fading. A narrow strip of light touched the water just as the first ferry left the quay. I thought of the morning we stayed up to watch the boats come in.',
 'We walked down to the old record shop on the corner of Park Street, past rows of postcards and a window full of secondhand books. A little radio was playing by the door. On the back of a ticket you had written the word'
].join(' ');
const articleRight=[
 'in blue ink. I kept the ticket folded inside my notebook for the rest of the summer. Now and then I would find it between the pages and remember the music coming from the open windows above the shop.',
 'By noon the square was crowded. A small band had taken up a spot under the clock, and people were putting down their bags to dance. The man who sold flowers brought out a wooden chair and sat in the shade.',
 'A soft rain fell on the way home. We crossed the bridge just before the street lamps came on and followed the sound of a distant piano. Every few minutes you stopped to listen for the next line.',
 'That evening the clouds turned a deep shade of violet. The last train passed the lights along the river and carried us out of the city. From the window I could see a thousand small rooms lit up against the sky.'
].join(' ');
// Overscan the print beyond the viewport, then move the reading position.
// The continuous drift keeps running throughout held notes. LRC timestamps
// provide a short extra push on each word and a carriage return on each line.
const pressCopy=articleLeft+' “remember” '+articleRight+' ';
const pressLines=[];
for(let cursor=0;cursor<pressCopy.length;){
 const next=pressCopy.indexOf('. ',cursor+122);
 const stop=next===-1||pressCopy.length-next<99?pressCopy.length:next+2;
 const line=pressCopy.slice(cursor,stop);
 if(line.length>60)pressLines.push(line);
 cursor=stop
}
const pressCache=new WeakMap();
function printPosition(a){
 const pace=Math.min(.34,a.span*.74,Math.max(.065,a.cue?a.w[a.j].t-a.cue.wordLaunch:.34));
 const extra=a.serial+ramp(a.since,0,pace);
 const slide=a.i?1-ramp(a.t-a.cue.lineLaunch,0,Math.max(.04,Math.min(.51,a.w[0].t-a.cue.lineLaunch))):0;
 return {x:a.t*1.93+extra*1.29,line:a.i,slide}
}
function movingPrint(o,a){
 const {c,w,h}=o;
 const step=h/11,size=step*.937;
 const {x,line,slide}=printPosition(a);
 c.save();c.font=size+'px Georgia, "Times New Roman", serif';
 if('letterSpacing' in c)c.letterSpacing='0px';
 c.textAlign='left';
 let cache=pressCache.get(c);
 if(!cache||cache.size!==size){
   cache={size,rows:pressLines.map(str=>({str,width:Math.max(1,c.measureText(str).width)}))};
   pressCache.set(c,cache)
 }
 for(let j=-7;j<=6;j++){
   const order=line+j,dist=j+slide;
   if(Math.abs(dist)>6.12)continue;
   const row=cache.rows[(order%cache.rows.length+cache.rows.length)%cache.rows.length];
   // Each line keeps its own phase when the next line moves into focus.
   const speed=.96+.11*Math.cos(order*2.33);
   const shift=(x*speed+order*7.37+Math.sin(a.t*.77+order)*.19)*size;
   const start=-((shift%row.width+row.width)%row.width);
   const y=h/2+step*dist+size*.318;
   c.fillStyle='#393232';c.globalAlpha=.89-Math.min(1,Math.abs(dist)/5.7)*.33;
   for(let left=start;left<w;left+=row.width)c.fillText(row.str,left,y)
 }
 c.restore()
}
function newspaper(o,a,m){
 const {c,w,h}=o;
 paper(o,'#fffdf5');movingPrint(o,a);
 const size=h/11;
 const titleSize=fit(o,a.word,size*1.027,w*.712);
 const sweep=m.old?ease(m.q,0,.287):1;
 const oldSize=m.old?fit(o,m.old,size*1.027,w*.712):0;
 const oldWidth=m.old?(metrics(c,m.old).width+.27)*oldSize:0;
 const reserve=lerp(oldWidth,(metrics(c,a.word).width+.27)*titleSize,sweep);
 const x=w*.5-Math.min(w*.014,h*.035)*bell(m.q/.37);
 const y=h*.5;
 // Keep the line moving underneath the marker. A narrow paper margin
 // clears the type at the edges without masking the neighbouring rows.
 const left=x-reserve/2,pad=size*.176;
 c.fillStyle='#fffdf5';c.fillRect(left-pad,y-size*.515,reserve+pad*2,size*1.03);
 c.fillStyle=acid;c.fillRect(left,y-size*.51,reserve,size*1.02);
 if(sweep<1)paint(o,m.old,x-sweep*size*.28,y,oldSize,dark,1-sweep);
 // The type travels with the print first. Once it has crossed the bottom
 // edge, the highlight refills from left to right at the reading position.
 if(m.q>.555){
   const reveal=ramp(m.q,.555,.88);
   c.save();c.beginPath();c.rect(left-pad,0,(reserve+2*pad)*reveal,h);c.clip();
   paint(o,a.word,x,y,titleSize,dark);c.restore()
 }
 fly(o,m,{x,y,size:titleSize,col:dark,marker:acid,alpha:sweep},false)
}
function lyricPage(o,a,m,karaoke){
 const {c,w,h}=o;
 if(karaoke){
   stageLights(o,a.t,Math.sin(Math.PI*ramp(m.q,.53,1)))
 }else{
   const grad=c.createLinearGradient(0,0,w*.26,h);
   grad.addColorStop(0,'#ffcca6');grad.addColorStop(.5,'#ffe9e9');grad.addColorStop(1,'#ad9aff');paper(o,grad);
 }
 const {parts,size}=compose(o,a,karaoke?.207:.087);
 const active=parts[a.j];
 // Slide both lines on the same clock, keeping each word's exact
 // position and highlight at the start of a line change.
 const change=a.j===0&&m.old?1-ease(m.q,0,.715):0;
 const outgoing=change?a.ls[a.i-1]?.words:null;
 const old=outgoing?.length?compose(o,{w:outgoing},karaoke?.207:.087):null;
 const step=Math.max(.134*h,size*1.31),distance=karaoke?h*.237:step;
 if(!karaoke){
   const priorStep=old?Math.max(.134*h,old.size*1.31):step;
   const gap=lerp(step,priorStep,change);
   const margin=items=>(items.at(-1).y-items[0].y)/2;
   const offset=lerp(margin(parts),old?margin(old.parts):0,change);
   for(let i=-4;i<=3;i++){
     const str=a.ls[a.i+i]?.text;
     if(!str||i===0)continue;
     const y=h/2+(i+change)*gap+Math.sign(i)*offset;
     const density=[0,.56,.32,.16,0,0];
     const alpha=lerp(density[Math.abs(i)],density[Math.abs(i+1)],change);
     paint(o,str,w/2,y,fit(o,str,h*.064,w*.875),dark,alpha,null,1,false,false)
   }
   if(old)paint(o,a.l.text,w/2,h/2+gap*change+offset,fit(o,a.l.text,h*.064,w*.875),dark,change*.56,null,1,false,false)
 }
 if(old)for(const part of old.parts){
   const last=part.j===old.parts.length-1;
   const adjust=last&&!karaoke?old.size*(.303-metrics(c,part.str).middle):0;
   paint(o,part.str,part.x,part.y-(1-change)*distance+adjust,old.size,
     karaoke?(last?'#ff4383':'#fff'):dark,change*(karaoke||last?1:.94),last&&!karaoke?acid:null,1,!last||karaoke)
 }
 const fade=ramp(m.q,.36,.732);
 for(const part of parts){
   const {str,x,j}=part,y=part.y+change*distance;
   if(a.j===j){
     const ghost=(1-change)*(1-ramp(m.q,.37,.66))*(karaoke?.34:.58);
     paint(o,str,x,y,size,karaoke?'#fff':dark,ghost,null,1,true);
     continue
   }
   if(j===a.j-1&&fade<1&&!karaoke){
     c.globalAlpha=1-fade;c.fillStyle=acid;
     const markerY=y+size*(.303-metrics(c,str).middle);
     c.fillRect(x-part.len/2-.135*size,markerY-.53*size,part.len+.27*size,1.06*size);c.globalAlpha=1
   }
   const col=karaoke?(j===a.j-1?mixInk('#ff4383','#ffffff',fade):'#fff'):dark;
   const alpha=karaoke?(j<a.j?1:.34):j<a.j?(j===a.j-1?1-.06*fade:.94):.58;
   paint(o,str,x,y,size,col,alpha*(1-change),null,1,true)
 }
 const color=karaoke?'#ff4383':dark;
 const marker=karaoke?null:acid;
 // Reconcile the word's optical midpoint with the shared baseline on landing.
 const y=active.y+change*distance+size*(.303-metrics(c,m.text).middle);
 fly(o,m,{x:active.x,y,size,col:color,marker},true)
}

// All moving decorations are functions of playback time, including the dust.
// Rewinding the song returns the same composition on both devices.
const circle=Math.PI*2;
function halo(o,x,y,r,colour,strength){
 const c=o.c,glow=c.createRadialGradient(x,y,0,x,y,r);
 glow.addColorStop(0,colour);glow.addColorStop(1,colour+'00');
 c.save();c.globalAlpha=unit(strength);c.fillStyle=glow;
 c.fillRect(x-r,y-r,r*2,r*2);c.restore()
}
function twinkle(c,x,y,r,col,opacity=1,angle=0){
 if(r<.25)return;
 c.save();c.globalAlpha=unit(opacity);c.translate(x,y);c.rotate(angle);
 c.beginPath();c.moveTo(0,-r);
 c.quadraticCurveTo(0,0,r,0);c.quadraticCurveTo(0,0,0,r);
 c.quadraticCurveTo(0,0,-r,0);c.quadraticCurveTo(0,0,0,-r)
 c.closePath();c.fillStyle=col;c.fill();c.restore()
}
function burst(o,x,y,progress,col,radius,seed,number=12){
 if(progress<=0||progress>=1)return;
 const {c}=o;
 const reach=1-(1-progress)**3,alpha=Math.sin(Math.PI*Math.pow(progress,.62));
 c.save();c.lineCap='round';c.strokeStyle=col;
 for(let j=0;j<number;j++){
   const theta=circle*(j/number+seed*.31),dx=Math.cos(theta),dy=Math.sin(theta)*.74;
   const distance=radius*(.65+.33*Math.sin(j*47+seed))*reach;
   const r=radius*.049*(.76+.25*Math.sin(j*32));
   const px=x+distance*dx,py=y+distance*dy;
   if(j%3===0)twinkle(c,px,py,r*1.8,col,alpha,progress+j);
   else{
     c.globalAlpha=alpha*.85;c.lineWidth=Math.max(1,r*.32);
     c.beginPath();c.moveTo(px,py);c.lineTo(px-dx*r*(1-progress)*4,py-dy*r*(1-progress)*4);c.stroke()
   }
 }
 c.restore()
}
function inkOutline(o,text,x,y,size,col,alpha=1,weight=.015){
 const c=o.c;
 c.save();c.translate(x,y);c.scale(size/fontSize,size/fontSize);
 c.globalAlpha=unit(alpha);c.strokeStyle=col;c.lineWidth=fontSize*weight;
 c.strokeText(text,0,fontSize*metrics(c,text).middle);c.restore()
}
function turn(c,x,y,angle){
 c.translate(x,y);c.rotate(angle);c.translate(-x,-y)
}
// The rings rotate around a tilted axis. Their moving lights use the same
// parameter as the orbital curves, so they stay attached through a seek.
function orbitRings(o,a,bottom,hit){
 const {w,h,c}=o;
 const t=a.t,hh=bottom?h*.92:h,cy=(bottom?.51:.458)*h;
 const width=Math.min(w*(bottom?.53:.397),hh*1.21);
 const tilt=(bottom?.167:-.18)+.065*Math.sin(t*1.6);
 c.save();c.translate(w/2,cy);c.rotate(tilt);
 for(let i=0;i<6;i++){
   const frac=i/5,rx=width*(.54+frac*.61+.075*hit),ry=hh*(.093+frac*.214+.061*hit);
   const angle=t*(i%2?1.72:-1.27)+i*2.52;
   const grad=c.createLinearGradient(-rx,0,rx,0);
   grad.addColorStop(0,'#ff6182');grad.addColorStop(.24,'#ff276a');grad.addColorStop(.54,'#7132c2');grad.addColorStop(.82,'#5493fd');grad.addColorStop(1,'#68eafa');
   c.save();c.rotate((i-2.5)*.049*Math.sin(t*.72+.92));
   c.strokeStyle=grad;c.globalAlpha=bottom?.41:.63;
   c.lineWidth=Math.max(.65,hh*(i===3?.0056:.0023));
   c.beginPath();c.ellipse(0,0,rx,ry,0,0,circle);c.stroke();
   c.lineWidth=Math.max(.9,hh*.005);
   c.beginPath();c.ellipse(0,0,rx,ry,0,angle-.41,angle);c.stroke();
   const x=rx*Math.cos(angle),y=ry*Math.sin(angle),warm=ramp(Math.cos(angle),-.43,.43);
   c.globalAlpha=1;
   if(i%2){
     halo(o,x,y,hh*.094,'#ff306b',.94*(1-warm));
     halo(o,x,y,hh*.094,'#55c8ff',.94*warm);
     twinkle(c,x,y,hh*(.032+.014*Math.sin(angle)),mixInk('#fff0c3','#f1fffa',warm),1,.22)
   }else{
     c.fillStyle='#fff4e9';c.beginPath();c.arc(x,y,hh*.0082,0,circle);c.fill()
   }
   c.restore()
 }
 c.restore()
}
function stars(o,t,hit){
 const {c,w,h}=o;
 for(let j=1;j<53;j++){
   const z=(j*.731)%1,xx=(j*.6180339+t*.009*(.1+z))%1,yy=(j*.4157+t*.025*z)%1;
   const x=w*xx,y=h*yy;
   const r=h*(.0017+.0034*z),alpha=.56+.36*Math.sin(j*17+t*3.1);
   if(j%9===1)twinkle(c,x,y,r*(5+2*hit),'#fff0db',alpha,.16*Math.sin(j+t));
   else{c.globalAlpha=alpha;c.fillStyle=j%2?'#ffbbd4':'#a2dcff';c.fillRect(x,y,r,r)}
 }
 c.globalAlpha=1
}
// Split simple Latin type only. Keep joined scripts, emoji and combining
// marks shaped as a single run in the browser.
function pieces(c,text){
 const chars=/^[A-Za-z0-9À-ÖØ-öø-ÿ'’!?.,-]{1,17}$/.test(text)?Array.from(text):[text];
 const total=metrics(c,text).width;

 return chars.map((letter,i)=>{
   const end=metrics(c,chars.slice(0,i+1).join('')).width;
   const center=end-metrics(c,letter).width*.5-total*.5;
   const part={letter,x:center,offset:metrics(c,text).middle-metrics(c,letter).middle,frac:chars.length===1?.5:i/(chars.length-1)};

   return part
 })
}
// Each word uses a single shaped layout from approach to departure.
// The outgoing word starts at exactly the landed pose of the last cue.
const orbitLayouts=new Map();
function orbitLetters(c,text){
 let parts=orbitLayouts.get(text);
 if(!parts){
   parts=pieces(c,text);
   if(orbitLayouts.size>384)orbitLayouts.clear();
   orbitLayouts.set(text,parts)
 }
 return parts
}
const nightSkies=new WeakMap();
function nightSky(o){
 const {c,w,h}=o;
 const host=c.canvas.ownerDocument;
 const base=(ctx)=>{
   paper(ctx,'#080719');
   halo(ctx,ctx.w*.18,ctx.h*.75,ctx.h*1.06,'#b40c5d',.395);
   halo(ctx,ctx.w*.86,ctx.h*.14,ctx.h*.93,'#214ec8',.436)
 };
 if(!host){base(o);return}
 let cached=nightSkies.get(c);
 if(!cached||cached.w!==w||cached.h!==h){
   const sky=host.createElement('canvas');
   sky.width=Math.min(780,w);sky.height=Math.max(1,Math.round(sky.width*h/w));
   base({c:sky.getContext('2d',{alpha:false}),w:sky.width,h:sky.height});
   cached={w,h,sky};nightSkies.set(c,cached)
 }
 c.drawImage(cached.sky,0,0,w,h)
}
const frost='#fff3e2',comet='#ff3779',aqua='#76efff';
function orbitSeat(o,text,bottom,time){
 const {w,h,c}=o;
 const width=metrics(c,text).width;
 const scale=fit(o,text,h*(bottom?.414:.326),w*(bottom?.794:.56));
 const drift=time*2.05+(bottom?.91:0);
 return {x:w/2+h*.008*Math.sin(drift*.73),y:h*((bottom?.509:.455)+.013*Math.sin(drift)),
   scale:scale*(1+.009*Math.sin(drift*.914)),angle:.016*Math.sin(drift*.705),width}
}
function orbitInk(o,letter,x,y,size,angle,alpha,stretch=1){
 if(alpha<.002)return;
 const c=o.c;
 c.save();turn(c,x,y,angle);
 paint(o,letter,x,y+size*.039,size,comet,alpha,null,stretch);
 paint(o,letter,x,y,size,frost,alpha,null,stretch);
 c.restore()
}
function orbitAfterglow(o,text,seat,opacity){
 if(opacity<.002)return;
 const {x,y,scale,angle,width}=seat,{c,h}=o;
 c.save();turn(c,x,y,angle);
 inkOutline(o,text,x,y,scale,'#ff9cc3',opacity*.88,.017);
 paint(o,text,x,y,scale,frost,.25*opacity,null,1,false,false);
 const dx=scale*(width*.5+.239);
 twinkle(c,x-dx,y+h*.064,h*.052,aqua,opacity*.76,.12);
 twinkle(c,x+dx,y-h*.107,h*.064,'#ffc553',opacity*.93,-.18);
 c.restore()
}
// A single world-space path runs through both panels. The phase of each
// letter bends gently around the middle, with zero delay at either end.
function orbitPath(o,text,bottom,t,hand,duration){
 const home=orbitSeat(o,text,bottom,t),H=bottom?o.h/lowerHeight:o.h;
 const seam=H*Math.min(.193,.754/(home.width+.22));
 const energy=ramp(duration,.076,.56);
 const stagger=.028+.105*energy;
 const bend=(.077+.077*energy)*hand;
 return function point(part,progress){
   const q=unit(progress);
   const u=q+hand*(.5-part.frac)*stagger*bell(q);
   const seat=bottom?ramp(q,.621,1):1-ramp(q,0,.379);
   const size=lerp(seam,home.scale,seat);
   const mid=bell(u);
   const sway=Math.sin(q*circle)*bell(q);
   const wave=Math.sin(u*circle)*mid;
   const drift=(sway*.84+wave*.16)*bend;
   const angle=seat*home.angle+hand*(.135+.13*energy)*wave;
   const baseline=part.offset*(1-.91*mid);
   const settle=bottom?bell((u-.693)/.307):0;
   const tilt=home.angle*seat;
   const x=o.w/2+seat*(home.x-o.w/2)+H*drift+size*(part.x*Math.cos(tilt)-baseline*Math.sin(tilt));
   const y=H*(flightY(u,.455,.509,bottom)-Number(bottom))+size*(baseline*Math.cos(tilt)+part.x*Math.sin(tilt))
         +seat*(home.y-(bottom?.509:.455)*o.h)+H*.006*settle;
   return {x,y,size,angle,stretch:1+.058*mid-.029*settle,u}
 }
}
function orbitRetire(o,text,bottom,t,hand,q){
 if(!text)return;
 const d=bottom?ease(q,.185,.736):ease(q,0,.335);
 if(d>=1)return;
 const seat=orbitSeat(o,text,bottom,t),opacity=1-d;
 if(!bottom){
   orbitAfterglow(o,text,{...seat,x:seat.x-hand*o.h*.26*d,y:seat.y-o.h*.174*d,
     scale:seat.scale*(1-d*.23),angle:seat.angle+hand*d*.112},opacity);
   return
 }
 // Sweep away tangent to the lower rings, with the very same glyphs,
 // weight and shadow used on arrival. No whole-word sprite swap.
 const {h}=o,theta=seat.angle+hand*d*.196,scale=seat.scale*(1-.209*d);
 const x=seat.x+hand*h*.271*d,y=seat.y+h*(.366*d+.065*d*d);
 const cos=Math.cos(theta),sin=Math.sin(theta);
 for(const part of orbitLetters(o.c,text)){
   orbitInk(o,part.letter,x+(part.x*cos-part.offset*sin)*scale,
     y+(part.offset*cos+part.x*sin)*scale,scale,theta,opacity)
 }
}
function orbitRibbon(o,path,q,width){
 const {c,h}=o;
 const alpha=bell((q-.04)/.912);
 if(alpha<.003)return;
 c.save();c.lineCap='round';c.lineJoin='round';
 for(const sign of [-1,1]){
   const side=sign===1?aqua:comet;
   const part={x:sign*(width*.5+.21),offset:0,frac:.5};
   const tail=path(part,q-.32),tip=path(part,q+.025);
   const fade=c.createLinearGradient(tail.x,tail.y,tip.x,tip.y);
   fade.addColorStop(0,side+'00');fade.addColorStop(.67,side);fade.addColorStop(1,side+'12');
   c.beginPath();
   for(let i=0;i<=21;i++){
     const phase=q-.32+i*.345/21,p=path(part,phase);
     if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y)
   }
   c.strokeStyle=fade;c.globalAlpha=.115*alpha;c.lineWidth=h*.028;c.stroke();
   c.globalAlpha=.72*alpha;c.lineWidth=Math.max(1,h*.0048);c.stroke()
 }
 c.restore()
}
function orbit(o,a,bottom,m){
 const {c,w,h}=o,{text,q,duration}=m;
 const t=a.t,hand=a.serial%2===0?1:-1;
 const hit=bell((q-.535)/.465);
 nightSky(o);stars(o,t,hit);orbitRings(o,a,bottom,hit*.48);
 orbitRetire(o,m.old,bottom,t,hand,q);
 const seat=orbitSeat(o,text,bottom,t);
 const path=orbitPath(o,text,bottom,t,hand,duration);
 const intro=m.old?ease(q,0,.239):1;
 if(!bottom){
   orbitAfterglow(o,text,seat,ease(q,.052,.481));
 }else{
   burst(o,w/2,seat.y,ramp(q,.525,1),aqua,Math.min(.565*h,.45*w),a.serial,12)
 }
 orbitRibbon(o,path,q,seat.width);
 if(bottom?q<.305:q>.781)return;
 const parts=orbitLetters(c,text);
 const trail=bell((q-.06)/.863)*intro;
 // Sample the original curve at previous phases, rather than drawing
 // disconnected coloured copies at the current x coordinate.
 if(trail>.002){
   for(let i=4;i>0;i--){
     const lag=i*.018;
     for(const part of parts){
       const p=path(part,q-lag);
       if(p.y+p.size<0||p.y-p.size>h)continue;
       c.save();turn(c,p.x,p.y,p.angle);
       paint(o,part.letter,p.x,p.y,p.size,i>2?comet:aqua,trail*(.255-i*.05),null,p.stretch,false,false);
       c.restore()
     }
   }
 }
 for(const part of parts){
   const p=path(part,q);
   if(p.y+p.size<0||p.y-p.size>h)continue;
   orbitInk(o,part.letter,p.x,p.y,p.size,p.angle,intro,p.stretch)
 }
}

// A different cut for each destination. Hold the last frame of the outgoing
// scene while the next one is revealed. Automatic cuts run on the song clock.
const transitions=new WeakMap();
function changeScene(el,o,a,fx,mode,now,bottom){
 if(now===undefined||!el.ownerDocument)return;
 let state=transitions.get(el);
 if(!state||state.w!==o.w||state.h!==o.h){
   transitions.set(el,{w:o.w,h:o.h,fx,mode,t:a.t,ls:a.ls});
   return
 }
 const manual=mode!==state.mode,skipped=Math.abs(a.t-state.t)>.38||a.t<state.t-.095||a.ls!==state.ls;
 if(skipped)state.old=null;
 if(!skipped&&state.fx!==fx&&a.t>=0){
   const image=el.ownerDocument.createElement('canvas');
   image.width=o.w;image.height=o.h;image.getContext('2d',{alpha:false}).drawImage(el,0,0);
   state.old=image;state.auto=!manual;
   state.start=manual?now/1000:a.cue.lineLaunch;
   state.duration=manual?.34:Math.max(.001,(a.w[0].t-a.cue.lineLaunch)*.67);
 }
 state.fx=fx;state.mode=mode;state.t=a.t;state.ls=a.ls;
 if(!state.old)return;
 const elapsed=(state.auto?a.t:now/1000)-state.start;
 const p=unit((elapsed/state.duration-(bottom?.205:0))/(bottom?.795:.88));
 if(p>=1){state.old=null;return}
 return {p,old:state.old,manual:!state.auto}
}
function reveal(o,cut,fx,bottom){
 const {w,h,c}=o,{p,old}=cut;
 if(p<=0){c.drawImage(old,0,0);return}
 const k=ramp(p);
 c.save();
 if(fx===3||fx===6){
   // An iris follows the handoff point between the two screens.
   const y=(bottom?.07:.5)*h;
   const r=Math.hypot(w/2,Math.max(y,h-y))*k;
   c.save();c.beginPath();c.rect(0,0,w,h);c.moveTo(w/2+r,y);c.arc(w/2,y,r,0,circle);
   c.clip('evenodd');c.drawImage(old,0,0);c.restore();
   for(let j=0;j<2;j++){
     c.strokeStyle=j?'#fff4d2':fx===3?'#eaff1c':'#ff4684';
     c.lineWidth=h*(j?.009:.066)*Math.sin(p*Math.PI);
     c.beginPath();c.arc(w/2,y,r+j*h*.045,0,circle);c.stroke()
   }
 }else if(fx===4){
   // Paper corner rolling away across the page.
   const x=(w+.45*h)*k-.32*h;
   c.beginPath();c.moveTo(x,0);c.lineTo(w+h,0);c.lineTo(w+h,h);c.lineTo(x+.32*h,h);c.closePath();
   c.clip();c.drawImage(old,0,0);
   const fold=c.createLinearGradient(x,0,x+h*.136,-.04352*h);
   for(const [v,col] of [[0,'#fdfaed'],[.3,'#f8f1d3'],[.72,'#aea58d'],[.76,'#13101766'],[1,'#13101700']])fold.addColorStop(v,col);
   paper(o,fold)
 }else{
   const vertical=fx===2,n=vertical?10:6;
   const band=(vertical?w:h)/n;
   for(let j=0;j<n;j++){
     const delay=(vertical?j/n:Math.abs((j+.5)/n-.5)*2)*.24;
     const march=ramp(p,delay,.76+delay),d=(j%2?1:-1)*march;
     if(march>=1)continue;
     const x=vertical?j*band:0,y=vertical?0:j*band;
     c.save();c.beginPath();c.rect(x,y,vertical?band+.6:w,vertical?h:band+.6);c.clip();
     c.drawImage(old,vertical?0:d*w,vertical?d*h:0);
     if(march>0){
       c.fillStyle=fx===2?acid:pink;
       const edge=d>0?march:1-march;
       if(vertical)c.fillRect(x,edge*h-.019*h,band+1,.038*h);
       else c.fillRect(edge*w-.017*w,y,.034*w,band+1)
     }
     c.restore()
   }
 }
 c.restore()
}
// Karaoke stage with moving bands of light and a stack of outlined lyrics.
// The bottom keeps the whole line in view while the active token drops in.
function stageLights(o,t,pulse){
 const {w,h}=o;
 paper(o,'#130d20');
 halo(o,w*(.13+.18*Math.sin(t*1.4)),h*(.16+.18*Math.cos(t*.99)),w*.67,'#008dac',.69+.21*pulse);
 halo(o,w*(.77+.23*Math.sin(t*.85)),h*.99,w*.73,'#d70944',.82+.16*pulse)
}
function concert(o,a,m){
 const {c,w,h}=o,q=m.q;
 const entering=m.old?ease(q,0,.32):1;
 const pulse=at=>Math.exp(-Math.abs(a.t-at)*6);
 const beatPulse=lerp(pulse(a.cue.previousAt),pulse(a.cue.at),entering);
 stageLights(o,a.t,beatPulse);
 const wobble=.025*Math.sin(a.t*2.2);
 const cy=h*(.46+wobble),x=w/2;
 function tower(word,dir,opacity,lift,progress){
   if(opacity<=0)return;
   const fs=fit(o,word,h*.365,w*.714)*(1-.18*lift);
   const y=cy-.199*lift*h;
   c.save();turn(c,x,y,-.07+.023*Math.sin(a.t*1.23));
   for(let j=-4;j<=4;j++){
     if(!j)continue;
     const offset=(.05+.195*(1-ramp(progress,.015,.71)))*w*Math.sign(j)*dir;
     inkOutline(o,word,x+offset,y+j*fs*.922,fs,'#ffe5ed',opacity*.78/Math.abs(j),.011)
   }
   c.restore();
   const size=fs*(1+.084*beatPulse);
   paint(o,word,x+dir*h*.012,y+h*.02,size,'#f3327c',opacity);
   paint(o,word,x,y,size,'#fffbee',opacity*(1-.67*ramp(progress,.1,.57)));
   const side=size*metrics(c,word).width*.53+fs*.19;
   twinkle(c,x+side,y-fs*.27,fs*.16,'#fff6ce',opacity,a.t*1.5);
   twinkle(c,x-side,y+fs*.26,fs*.099,'#ff71ab',opacity,-a.t*1.3)
 }
 tower(m.old,-m.dir,1-entering,entering,1);
 tower(m.text,m.dir,entering,0,q);
 const size=fit(o,m.text,h*.365,w*.714)*(1+.084*beatPulse);
 fly(o,m,{x,y:cy,size,col:'#fff7ef',alpha:entering*ramp(m.q,.018,.23)},false)
}
// Keep the press running through instrumental gaps. Display credits
// separately from timed lyrics, keeping the microphone-free setup intact.
function pressCredits(o,t,title,artist,bottom){
 const {c,w,h}=o;
 if(bottom){
   const wash=c.createLinearGradient(0,0,w*.26,h);
   wash.addColorStop(0,'#ffcca6');wash.addColorStop(.5,'#ffe9e9');wash.addColorStop(1,'#ad9aff');
   paper(o,wash);centerWord(o,title,dark,.116,.86,artist?.44:.5);
   if(artist)centerWord(o,artist,'#795965',.066,.87,.607);
   return
 }
 paper(o,'#fffdf5');
 movingPrint(o,{t,span:1,since:0,serial:0,i:0});
 const font=fit(o,title,h*.093,w*.76);
 c.fillStyle='#fffdf5';c.fillRect(w*.5-(metrics(c,title).width*.5+.23)*font,h*.448,(metrics(c,title).width+.46)*font,h*.104);
 paint(o,title,w*.5,h*.5,font,dark,1,acid)
}
function draw(el,a,mode,bottom,waiting,now,credits){
 const o=contextFor(el);if(!o)return false;
 const {c,w,h}=o;face(c);
 if(!a||a.empty){
   transitions.delete(el);
   if(mode===4&&credits?.title)pressCredits(o,credits.t,credits.title,credits.artist,bottom);
   else{paper(o,ink);centerWord(o,waiting||'•••',pink,.22,.85)}
   return false
 }
 const fx=mode||a.l.effect,m=motion(a,fx);
 const cut=changeScene(el,o,a,fx,mode,now,bottom);
 if(fx===1)tiles(o,a,bottom,m);
 if(fx===2)letters(o,a,bottom,m);
 if(fx===3)echo(o,a,bottom,m);
 if(fx===4)bottom?lyricPage(o,a,m,false):newspaper(o,a,m);
 if(fx===5)bottom?lyricPage(o,a,m,true):concert(o,a,m);
 if(fx===6)orbit(o,a,bottom,m);
 const g=c.createLinearGradient(0,0,0,h);
 g.addColorStop(0,'rgba(255,248,254,.032)');g.addColorStop(.5,'rgba(50,10,27,0)');g.addColorStop(1,'rgba(21,1,21,.044)');
 c.fillStyle=g;c.fillRect(0,0,w,h);
 if(cut)reveal(o,cut,fx,bottom);
 return !!cut?.manual
}
