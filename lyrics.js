'use strict';
const beat = .54;
const example = [
  'wanted','one more night','under','electric skies',
  'We drew stars on the last train home','Your jacket smelled like summer rain',
  'Hold on','to that glow',
  'All the streetlights traced our names','As the windows filled with gold',
  'Take the long way back with me','I can hear the city breathing','In the space between two beats',
  'Every little light is turning green','Slow down','Stay here','with me',
  'wanted','one more night','with you'
];
const order=[1,6,6,1,2,2,3,3,4,4,5,5,2,4,3,6,6,3,1,1];
const lim=(v,a,b)=>Math.max(a,Math.min(b,v));
const timeLabel=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
const stamp=s=>timeLabel(Math.round(s*100)/100)+'.'+String(Math.round(s*100)%100).padStart(2,'0');
const demoText=example.map((l,i)=>'['+stamp(i*beat*4)+'] '+l).join('\n');
function readLyrics(input,duration=0,demo=false) {
  const offset= +(input.match(/\[offset:\s*([+-]?\d+)\s*\]/i)?.[1]||0)*.001;
  const stampSec=(m,s)=>Math.max(0,+m*60+Number(s.replace(',','.'))-offset);
  let timed=[],plain=[];
  for (let l of input.split(/\r?\n/)){
    l=l.trim();
    if(!l||/^\[[a-z]+:.*\]$/i.test(l))continue;
    const tags=[...l.matchAll(/\[(\d+):(\d{1,2}(?:[.,]\d+)?)\]/g)];
    let lyric=l.replace(/\[\d+:\d{1,2}(?:[.,]\d+)?\]/g,'').trim();
    const tagged=[...lyric.matchAll(/<(\d+):(\d{1,2}(?:[.,]\d+)?)>([^<]*)/g)];
    const text=lyric.replace(/<\d+:\d{1,2}(?:[.,]\d+)?>/g,'').trim();
    if(tags.length){
      for(let tag of tags){
        let start=stampSec(tag[1],tag[2]);
        let words=tagged.filter(x=>x[3].trim()).map(x=>({t:stampSec(x[1],x[2])+start-stampSec(tags[0][1],tags[0][2]),s:x[3].trim()}));
        timed.push({start,text,words});
      }
    }else if(text)plain.push(text);
  }
  if(!timed.some(x=>x.text)&&!plain.length)throw Error('Tambahkan lirik dulu. Masukkan satu baris untuk setiap bagian lagu.');
  let approx=!timed.some(x=>x.text);
  if(approx)timed=plain.map((text,i)=>({start:(duration||plain.length*4)*i/plain.length,text,words:[]}));
  timed.sort((a,b)=>a.start-b.start);
  if(!duration)duration=Math.max(timed.at(-1).start+4,...timed.map(x=>(x.words.at(-1)?.t||0)+.8));
  let lines=timed.filter((x,i)=>i===timed.length-1||timed[i+1].start!==x.start||x.text&&!timed[i+1].text);
  lines=lines.filter((x,i)=>x.start<duration&&x.start!==(lines[i-1]?.start));
  if(!lines.some(l=>l.text))throw Error('Waktu lirik melewati akhir audio. Periksa versi lagu atau pilih lirik lain.');
  let serial=0,estimatedWords=false;
  for(let i=0;i<lines.length;i++){
    let l=lines[i],end=lines[i+1]?.start??duration;
    l.end=end;l.effect=demo?(order[i]||1):1;
    let split=l.text.split(/\s+/).filter(Boolean);
    let sum=0, weights=split.map(word=>{let w=.68+Math.min(11,Array.from(word).length)*.115;sum+=w;return w});
    if(!l.words.length||l.words.some((x,j,a)=>x.t>=end||x.t<l.start-.01||j>0&&x.t<=a[j-1].t)){
      if(l.text&&!demo)estimatedWords=true;
      let passed=0;
      l.words=split.map((s,j)=>{let t=l.start+(demo?j/split.length:passed/sum)*Math.min(end-l.start,Math.max(4,split.length*1.1));passed+=weights[j];return {s,t}});
    }
    l.words.forEach((x,j)=>{x.end=l.words[j+1]?.t??end;x.serial=serial++});
  }
  if(!demo)arrange(lines);
  return {lines,duration,approx,estimatedWords};
}
// Use the same score in both windows. It comes from the words and their
// timestamps, so jumping to the middle of a song also picks the right style.
function arrange(lines){
 const counts=new Map();
 const key=t=>t.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 for(const line of lines){
   const k=key(line.text);
   if(k)counts.set(k,(counts.get(k)||0)+1)
 }
 let start=-Infinity,last=0,previousHook=false;
 const used=new Map();
 for(const line of lines){
   const n=line.words.length;
   if(!n){start=-Infinity;continue}
   const repeated=counts.get(key(line.text))>1;
   const span=(line.end-line.start)/n;
   // Keep a coherent look for short neighbouring phrases.
   if(line.start-start<3.5&&!(repeated&&!previousHook&&line.start-start>=2)){
     line.effect=last;continue
   }
   const choices=repeated?(n>3?[1,5,3]:[3,6,1]):
     n>=8||span<.34?[4,5,1]:n===1||span>=1.1?[6,2,3]:
     n<=3?[3,6,2]:[4,2,5];
   let next=choices[0];
   for(const fx of choices){
     if(fx!==last&&(next===last||(used.get(fx)??-1)<(used.get(next)??-1)))next=fx
   }
   start=line.start;previousHook=repeated;last=line.effect=next;
   used.set(next,start)
 }
}
// Cue times describe the arrival of the word, not the start of its flight.
// Compute one timeline per presentation and reuse it for both viewports.
// The lead is shortened between rapid cues so a word always has a hold.
const performances=new WeakMap();
function scoreFor(data,mode=0){
 let plans=performances.get(data);
 if(!plans){plans=new Map();performances.set(data,plans)}
 const key=mode===0?0:mode===2?2:mode===6?6:1;
 if(plans.has(key))return plans.get(key);
 const schedule=[];
 for(const [i,line] of data.lines.entries()){
   const singleLetters=(mode||line.effect)===2;
   let lineLaunch;
   for(const [j,word] of line.words.entries()){
     const chars=Array.from(word.s),span=word.end-word.t;
     const count=singleLetters?lim(Math.round(span/.175),1,chars.length):1;
     let wordLaunch;
     for(let n=0;n<count;n++){
       const k=Math.round(n*(chars.length-1)/Math.max(1,count-1));
       const at=word.t+span*n/count;
       const prior=schedule.at(-1);
       const gap=Math.max(0,at-(prior?.at??0));
       // Leave a longer runway for an orbit. Short syllables keep the
       // same arrival time without a hard stop in between.
       const orbital=(mode||line.effect)===6;
       const duration=orbital?Math.min(.76,gap*.91):
         singleLetters?Math.min(.208,gap*.81):Math.min(.61,gap*.82);
       const launch=Math.max(0,at-duration);
       if(n===0)wordLaunch=launch;
       if(n===0&&j===0)lineLaunch=launch;
       const linked=prior&&prior.end>=launch;
       const old=linked?(singleLetters?prior.text:prior.word):'';
       schedule.push({at,launch,wordLaunch,lineLaunch,duration,i,j,k,
         text:singleLetters?chars[k]:word.s,word:word.s,end:word.end,old,
         previousAt:prior?.at??at,previousLaunch:prior?.wordLaunch??launch,
         previousK:linked?prior.k:0})
     }
   }
 }
 plans.set(key,schedule);
 return schedule
}
function atTime(data,t,mode=0){
 const ls=data.lines,score=scoreFor(data,mode);
 let lo=0,hi=score.length;
 while(lo<hi){
   const mid=(lo+hi)>>1;
   if(score[mid].launch<=t+1e-8)lo=mid+1;else hi=mid
 }
 const cue=score[lo-1];
 if(!cue||t>=cue.end)return {empty:true,t,i:-1,wait:(score[lo]?.launch??data.duration)-t};
 const {i,j,k}=cue,l=ls[i],w=l.words,word=w[j],chars=Array.from(word.s);
 const prev=w[j-1]||ls[i-1]?.words.at(-1);
 const span=word.end-word.t,p=lim((t-word.t)/(span||1),0,1);
 return {i,j,k,p,l,w,chars,t,word:word.s,letter:chars[k],since:Math.max(0,t-cue.wordLaunch),
   frac:lim((t-l.start)/(l.end-l.start),0,1),ls,cue,prev:prev?.s||'',
   prevSpan:prev?prev.end-prev.t:0,span,serial:word.serial}
}
if(typeof module!=='undefined')module.exports={atTime,readLyrics,demoText,stamp,example,scoreFor};
