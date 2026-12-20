'use strict';
const $=id=>document.getElementById(id), local=document.documentElement.dataset.build==='local';
const child=new URLSearchParams(location.search).has('monitor');
const audio=$('audio'), demo=readLyrics(demoText,43.2,true);
const ic=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
function label(el,name,title=''){el.innerHTML=ic(name);if(title){el.title=title;el.setAttribute('aria-label',title)}}
document.querySelectorAll('[data-i]').forEach(e=>e.insertAdjacentHTML('afterbegin',ic(e.dataset.i)));
document.querySelectorAll('.close').forEach(e=>e.onclick=()=>e.closest('dialog').close());
document.querySelectorAll('dialog:not(#pair)').forEach(e=>e.onclick=ev=>{if(ev.target===e){let b=e.getBoundingClientRect();if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)e.close()}});
let info={role:'host'},isMonitor=child,popup=null,channel=null,disconnected=false;
let s={mode:'demo',title:'Wanted',artist:'Larik',duration:43.2,track:0,playing:false,pos:0,at:0,shift:0,rev:0,effect:0,status:'ready',lyrics:''};
let data=demo,dirty=true,lastReadout=-Infinity,gen=0,tipTimeout,hideTimeout,foundTrack=-1,oldQuery=0,scrub=false;
let lookupRequest=null,candidateTrack=null;
let auto=false;try{auto=localStorage.getItem('autoLarik')==='yes'}catch{}
$('auto').checked=auto;
const isDemo=()=>s.mode==='demo';
// Two windows on one computer read the same clock, including seeks and pauses.
// The LAN client still uses the server clock with round-trip compensation.
if(!child)window.larikClock=()=>({pos:pos(),rev:s.rev,track:s.track,mode:s.mode,effect:s.effect,shift:s.shift,playing:s.playing});
function parentClock(){
 if(!isMonitor||!child)return null;
 try{
   const snap=window.opener?.larikClock?.();
   if(snap&&snap.rev===s.rev&&snap.track===s.track&&snap.mode===s.mode)return snap
 }catch{}
 return null
}
function pos(){
 if(!isMonitor&&(!local||(isDemo()&&audio.src&&!audio.paused)))return audio.currentTime||0;
 const elapsed=s.playing&&!disconnected?Math.max(0,(performance.now()-s.at)/1000):0;
 return lim(s.pos+elapsed+(s.correction||0)*ramp(elapsed,0,.19),0,s.duration||0)
}
function toast(str,ms=3500){clearTimeout(tipTimeout);$('toast').textContent=str;$('toast').hidden=false;tipTimeout=setTimeout(()=>$('toast').hidden=true,ms)}
function wake(){
 $('projection').classList.remove('idle');clearTimeout(hideTimeout);
 hideTimeout=setTimeout(()=>$('projection').classList.add('idle'),2950)
}
let useWifi=false;
function bottomPanel(){
 if(info.role==='viewer')return !!s.viewerBottom;
 if(isMonitor)return false;
 return !useWifi||!s.viewerBottom
}
function positionLabel(){
 $('role').textContent=bottomPanel()?'Layar bawah':'Layar atas'
}
function project(){
 $('float').hidden=false;$('projection').hidden=false;positionLabel();
 $('back').hidden=info.role==='viewer';dirty=true;wake();
}
function collapse(){
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 if(info.role==='viewer')return;
 if(isMonitor){if(window.opener)window.close();else location.assign(location.pathname);return}
 $('projection').hidden=true;dirty=true;
}
async function full(){
 if(document.fullscreenElement){await document.exitFullscreen().catch(()=>{});return}
 if(!document.documentElement.requestFullscreen){
   if($('projection').hidden)project();
   toast('Putar perangkat mendatar dan sembunyikan bilah browser untuk tampilan lebih luas.');return
 }
 if($('projection').hidden)project();
 try{await document.documentElement.requestFullscreen()}catch{toast('Gunakan mode layar penuh di menu browser.')}
 dirty=true;wake()
}
function openWindow(){
 useWifi=false;
 if(popup&&!popup.closed){popup.focus();project();return}
 const u=new URL(location.href);u.searchParams.set('monitor','1');
 popup=window.open(u.href,'LarikMonitor','popup=yes,width=1080,height=630,resizable=yes');
 if(!popup){toast('Izinkan pop-up untuk Larik, lalu klik Dua layar lagi.',5800);return}
 project();toast('Pindahkan jendela baru ke monitor. Tekan F di tiap layar. Esc untuk kembali.',5300);
 const timer=setInterval(()=>{if(!popup||popup.closed){clearInterval(timer);popup=null;if(!$('projection').hidden)collapse()}},650)
}
function deviceUI(){
 const bottom=!!s.viewerBottom;
 $('below').setAttribute('aria-pressed',String(bottom));
 $('above').setAttribute('aria-pressed',String(!bottom));
 $('direction').textContent=bottom?'Lirik turun dari komputer ke layar kedua. Letakkan HP mendatar di bawah komputer.':'Lirik turun dari layar kedua ke komputer. Sejajarkan bagian tengah kedua layar.';
 $('connection').textContent=s.online?'Layar kedua terhubung':'Menunggu layar kedua…';
 $('connection').classList.toggle('ready',!!s.online);
 positionLabel()
}
$('dual').onclick=()=>{
 const ready=!!info.addresses?.length;
 $('wifi').hidden=!ready;$('noWifi').hidden=ready;
 if(!local)$('wifiInfo').textContent='Mode Wi-Fi tersedia setelah Larik dijalankan di Mac atau Windows. Buka Cara pakai untuk panduan. Demo ini bisa dibuka di dua jendela pada komputer yang sama.';
 if(ready){
   $('addresses').textContent=info.addresses.join('\n');$('code').textContent=info.pin;
   deviceUI()
 }
 $('devices').showModal()
};
$('wired').onclick=()=>{$('devices').close();openWindow()};
$('below').onclick=()=>control({viewerBottom:true});
$('above').onclick=()=>control({viewerBottom:false});
$('showHost').onclick=()=>{$('devices').close();useWifi=true;project();full()};
$('screen').onclick=full;$('expand').onclick=full;$('back').onclick=collapse;
$('projection').onpointermove=wake;$('projection').onpointerdown=wake;$('large').ondblclick=full;
document.addEventListener('fullscreenchange',()=>{dirty=true;wake();label($('expand'),document.fullscreenElement?'fold':'full',document.fullscreenElement?'Keluar dari layar penuh':'Layar penuh')});
window.onresize=()=>dirty=true;
document.fonts.load('700 64px Display').then(()=>{clearMetrics();dirty=true});
const modes=Array.from(document.querySelectorAll('[data-fx]'));
function modeUI(){for(let m of modes)m.setAttribute('aria-pressed',String(+m.dataset.fx===s.effect))}
function sendPreview(){
 if(!channel||isMonitor)return;
 channel.postMessage({pos:pos(),playing:!audio.paused,effect:s.effect,time:Date.now()})
}
async function setEffect(n){
 if(isMonitor||n<0||n>6)return;
 if(local){await control({effect:n});return}
 s.effect=n;modeUI();dirty=true;sendPreview()
}
modes.forEach(m=>m.onclick=()=>setEffect(+m.dataset.fx));
function setRange(el,n){el.style.setProperty('--pct',(n*100)+'%')}
const msg={waiting:'Menunggu Spotify',error:'Periksa Spotify Desktop',denied:'Izinkan Automasi Spotify',off:'Buka Spotify Desktop',idle:'Putar lagu di komputer',missingWinRT:'Buka Mulai-Windows.cmd',noTimeline:'Waktu lagu belum tersedia'};
function render(now){
 requestAnimationFrame(render);
 const main=parentClock();
 const running=main?main.playing:s.playing&&!disconnected;
 const effect=main?.effect??s.effect;
 const t=main?.pos??pos(),stamp=t+(main?.shift??s.shift);
 if(!dirty&&!running&&render.stamp===stamp&&render.fx===effect)return;
 // Draw once per display refresh. Only throttle the HTML controls.
 const readout=dirty||!running||now-lastReadout>=32;
 render.stamp=stamp;render.fx=effect;
 if(readout)lastReadout=now;dirty=false;
 const a=data?atTime(data,stamp,effect):null;
 if(a&&!a.empty&&t===0&&!running&&isDemo())a.poster=true;
 const credits=effect===4&&(!a||a.empty)&&s.status==='ready'?{t,title:s.title,artist:s.artist}:null;
 let waiting=a?.empty?'•••':s.status==='noTimeline'?msg.noTimeline:s.title||msg[s.status]||'Larik';
 if(!$('projection').hidden)dirty=draw($('large'),a,effect,bottomPanel(),waiting,now,credits);
 else{
   const upper=draw($('wide'),a,effect,false,waiting,now,credits);
   const lower=draw($('mini'),a,effect,true,waiting,now,credits);
   dirty=upper||lower;
   if(readout&&!scrub){$('seek').value=t;setRange($('seek'),t/(s.duration||1));$('pos').textContent=timeLabel(t)}
 }
 if(readout&&$('linesDlg').open)Array.from($('lines').children).forEach((e,i)=>e.classList.toggle('on',i===a?.i))
}
function songUI(){
 const demoMode=isDemo();
 $('title').textContent=s.title||msg[s.status]||'Spotify';
 $('artist').textContent=s.status==='noTimeline'?msg.noTimeline:demoMode?'Larik · Demo instrumental':s.artist?(s.artist+' · '+(data?'Spotify':'Pilih lirik')):'Spotify Desktop';
 $('seek').max=s.duration||1;$('duration').textContent=timeLabel(s.duration||0);
 $('seek').disabled=!demoMode;
 $('controls').hidden=$('vol').hidden=!demoMode;$('liveControls').hidden=demoMode;
 $('switch').textContent=demoMode?'Ikuti Spotify Desktop':'Coba demo instrumental';
 document.querySelector('.playing img').src=demoMode?'cover.png':'logo.svg';
 if(local){
  $('source').innerHTML=demoMode?ic('lyrics')+'Ikuti Spotify':ic('lyrics')+'Atur lirik';
  if(!demoMode&&$('lyricsDlg').open)updateLyricsForm()
 }
 dirty=true;
}
function applyState(v,rt=0){
 const prev=s,now=performance.now(),trackChange=v.track!==prev.track||v.mode!==prev.mode;
 const newData=trackChange||prev.rev!==v.rev;
 if(trackChange){
   cancelLookup();candidateTrack=null;
   clearTimeout(tipTimeout);$('toast').hidden=true;
 }
 const p=pos();
 s={...prev,...v,at:now,correction:0};
 if(s.playing)s.pos+=Math.min(rt*.0005,.09);
 // Ease in small clock corrections instead of skipping backwards
 // between Spotify samples. Seeks, pauses and track changes snap to source.
 if(!trackChange&&!disconnected&&prev.playing&&s.playing&&Math.abs(s.pos-p)<.086){
   s.correction=s.pos-p;s.pos=p
 }
 if(disconnected){disconnected=false;toast('Kembali terhubung.')}
 if(newData){
   if(v.lyrics===undefined)s.lyrics='';
   data=isDemo()?demo:null;
   if(!data&&s.lyrics)try{data=readLyrics(s.lyrics,s.duration)}catch{}
 }
 if(newData||prev.status!==s.status)songUI();
 if(prev.viewerBottom!==s.viewerBottom||prev.online!==s.online){
   if(info.role==='viewer')positionLabel();else if(info.addresses?.length)deviceUI();
   dirty=true
 }
 if(prev.effect!==s.effect)modeUI();
 if(prev.shift!==s.shift){
   const offset=(s.shift>0?'+':'')+Math.round(s.shift*1000)+' ms';
   $('reset').innerHTML=ic('time')+offset;
   if(!trackChange&&!isMonitor&&!$('projection').hidden)toast('Waktu lirik '+offset,1050)
 }
 if(!isMonitor&&!isDemo()&&s.status==='ready'&&!data&&foundTrack!==s.track){
   foundTrack=s.track;
   if(auto){updateLyricsForm();lookUp(true)}
   else if(!$('lyricsDlg').open)toast('Pilih Atur lirik untuk mencari lirik atau membuka LRC.',5100)
 }
 dirty=dirty||newData||prev.playing!==s.playing||prev.effect!==s.effect||prev.shift!==s.shift||Math.abs(p-s.pos)>.03||s.playing;
}
async function api(url,body){
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),3500);
 try{
 const res=await fetch('/api/'+url,{cache:'no-store',signal:abort.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 if(!res.ok)throw Error(String(res.status));
 return await res.json()
 }finally{clearTimeout(timeout)}
}
let posting=Promise.resolve();
function control(body){
 if(!local||isMonitor)return Promise.resolve(false);
 const run=async()=>{
  gen++;
  try{const at=performance.now();let v=await api('control',{v:s.rev,...body});gen++;applyState(v,performance.now()-at);return true}
  catch(e){toast(e.message==='409'?'Lagu berubah. Silakan pilih lirik lagi.':'Cek apakah Terminal Larik masih berjalan.');return false}
 };
 posting=posting.then(run,run);return posting
}
let failures=0;
async function poll(){
 let before=gen;
 try{
   let start=performance.now(),v=await api('state?v='+s.rev);
   if(before===gen)applyState(v,performance.now()-start);
   failures=0;
 }catch(e){
   if(e.message==='401'){location.reload();return}
   if(++failures>3&&!disconnected){s.pos=pos();s.correction=0;disconnected=true;toast('Koneksi terputus. Periksa Larik di komputer utama.',30000)}
 }
 setTimeout(poll,disconnected?1400:document.hidden?560:isDemo()?260:125);
}
function demoCommand(){
 if(isMonitor||!isDemo())return;
 const value=audio.currentTime||0;
 if(local)control({pos:value,playing:!audio.paused});
 else{s.playing=!audio.paused;s.pos=value;s.at=performance.now();sendPreview()}
 label($('play'),audio.paused?'play':'pause',audio.paused?'Putar demo':'Jeda demo');dirty=true;
}
async function toggle(){
 if(!isDemo()||isMonitor)return;
 if(!audio.paused){audio.pause();return}
 try{if(!audio.src)audio.src='wanted.mp3';if(audio.ended||audio.currentTime>=43.19)audio.currentTime=0;await audio.play()}catch{toast('Audio belum bisa diputar. Coba muat ulang halaman.')}
}
function seekTo(value){
 if(!isDemo()||isMonitor)return;
 if(!audio.src)audio.src='wanted.mp3';
 audio.currentTime=lim(value,0,43.2);demoCommand()
}
function lineStep(dir){
 const t=pos();
 if(dir>0)seekTo(demo.lines.find(l=>l.start>t+.06)?.start??0);
 else seekTo([...demo.lines].reverse().find(l=>l.start<t-.35)?.start??0)
}
function changeTime(n){
 if(!isDemo()&&!isMonitor)control(n===0?{track:s.track,shift:0}:{track:s.track,adjust:n})
}
$('minus').onclick=()=>changeTime(-.05);$('plus').onclick=()=>changeTime(.05);$('reset').onclick=()=>changeTime(0);
$('play').onclick=toggle;
$('next').onclick=()=>lineStep(1);$('prev').onclick=()=>lineStep(-1);
audio.volume=.65;audio.onplay=demoCommand;audio.onpause=demoCommand;audio.onseeked=demoCommand;
audio.onended=()=>{if($('repeat').getAttribute('aria-pressed')==='true'){audio.currentTime=0;toggle()}};
$('repeat').onclick=()=>{let active=$('repeat').getAttribute('aria-pressed')==='true';$('repeat').setAttribute('aria-pressed',String(!active));toast(active?'Pengulangan mati':'Pengulangan aktif',1300)};
$('seek').oninput=e=>{scrub=true;setRange(e.target,e.target.value/e.target.max);$('pos').textContent=timeLabel(+e.target.value);if(!local)seekTo(+e.target.value)};
$('seek').onchange=e=>{scrub=false;seekTo(+e.target.value)};
$('volume').oninput=e=>{audio.muted=false;audio.volume=+e.target.value};
$('mute').onclick=()=>{if(!audio.volume){audio.volume=.65;audio.muted=false}else audio.muted=!audio.muted};
audio.onvolumechange=()=>{let v=audio.muted?0:audio.volume;$('volume').value=v;setRange($('volume'),v);label($('mute'),v?'volume':'mute',v?'Bisukan demo':'Aktifkan suara')};
$('list').onclick=()=>{
 let list=$('lines');list.replaceChildren();
 demo.lines.forEach(l=>{let item=document.createElement('button'),time=document.createElement('time');time.textContent=timeLabel(l.start);item.append(time,l.text);item.onclick=()=>{seekTo(l.start);$('linesDlg').close()};list.appendChild(item)});
 $('linesDlg').showModal();dirty=true;
 requestAnimationFrame(()=>list.querySelector('.on')?.scrollIntoView({block:'center'}));
};
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='Escape'&&!$('projection').hidden&&!document.fullscreenElement){collapse();return}
 if(e.key.toLowerCase()==='f'){full();return}
 if(isMonitor)return;
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
  if(e.target.type==='range')return;
  let d=e.key==='ArrowLeft'?-1:1;isDemo()?seekTo(pos()+d*2):changeTime(d*.05)
 }
 if(/^[0-6]$/.test(e.key))setEffect(+e.key);
 if(e.key.toLowerCase()==='l'&&local&&!isDemo())showLyrics()
});
$('help').onclick=()=>$('guide').showModal();
$('source').onclick=()=>!local?$('guide').showModal():isDemo()?switchMode():showLyrics();
async function switchMode(){
 const fromDemo=isDemo();audio.pause();
 if($('guide').open)$('guide').close();
 if(await control({mode:fromDemo?'spotify':'demo'})){
   if(fromDemo){if(!data&&!$('lyricsDlg').open)showLyrics()}else{audio.currentTime=0;toggle()}
 }
}
$('switch').onclick=switchMode;
function updateLyricsForm(){
 $('trackName').textContent=s.title||msg[s.status]||'Spotify';$('query').value=[s.title,s.artist].filter(Boolean).join(' ');
 $('typed').value=s.lyrics||'';$('results').replaceChildren();$('feedback').textContent=s.status==='ready'?'Gunakan LRC per kata untuk waktu yang lebih akurat.':'Putar lagu di Spotify Desktop. Periksa izin Automasi di Mac atau sesi media di Windows.';
 $('find').disabled=$('saveLyrics').disabled=s.status!=='ready';
}
function showLyrics(){
 if(candidateTrack!==s.track&&!lookupRequest)updateLyricsForm();
 $('lyricsDlg').showModal()
}
async function useText(str,track=s.track){
 if(track!==s.track)return;
 try{
  const parsed=readLyrics(str,s.duration);
  if(parsed.approx)throw Error('Lirik memerlukan waktu per baris, misalnya [00:10.00] di awal baris.');
  if(!await control({track,lyrics:str})||track!==s.track)return;
  candidateTrack=null;
  if($('lyricsDlg').open)$('lyricsDlg').close();
  if($('projection').hidden)toast(parsed.estimatedWords?'Lirik per baris. Waktu tiap kata diperkirakan.':'Waktu lirik per kata dimuat.',2800)
 }catch(e){$('feedback').textContent=e.message}
}
$('saveLyrics').onclick=()=>useText($('typed').value);
$('lrc').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 if(f.size>200000){$('feedback').textContent='File terlalu besar. Pilih satu file LRC untuk lagu ini.';return}
 $('typed').value=await f.text();$('feedback').textContent=f.name+' · Klik Terapkan lirik.';e.target.value='';
};
$('auto').onchange=e=>{
 auto=e.target.checked;
 try{localStorage.setItem('autoLarik',auto?'yes':'no')}catch{}
 if(auto&&s.status==='ready'&&!data)lookUp(true);
 if(!auto){cancelLookup();candidateTrack=null;$('results').textContent='Pencarian otomatis nonaktif.'}
};
$('find').onclick=()=>lookUp(false);
$('query').onkeydown=e=>{if(e.key==='Enter')lookUp(false)};
function comparable(str){return str.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
function cancelLookup(){
 oldQuery++;
 lookupRequest?.abort();lookupRequest=null;
 $('find').textContent='Cari'
}
async function lookUp(automatic){
 cancelLookup();candidateTrack=null;
 let track=s.track,marker=++oldQuery,query=automatic?s.title+' '+s.artist:$('query').value.trim();
 if(!query)return;
 const box=$('results');box.replaceChildren();
 $('feedback').textContent='Mencari lirik dengan waktu…';
 $('find').textContent='Tunggu';
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),11500);
 lookupRequest=abort;
 try{
  const addr='https://lrclib.net/api/search?q='+encodeURIComponent(query);
  const options={referrerPolicy:'no-referrer',credentials:'omit',signal:abort.signal};
  let r;
  try{r=await fetch(addr,{...options,headers:{'Lrclib-Client':'Larik/1.1 (local lyrics viewer)'}})}
  catch(err){if(err.name!=='TypeError')throw err;r=await fetch(addr,options)}
  if(!r.ok)throw Error(r.status===429?'Pencarian terlalu sering. Coba lagi nanti.':'LRCLIB tidak tersedia.');
  let arr=await r.json();
  if(marker!==oldQuery||track!==s.track)return;
  const diff=t=>Math.abs(t.duration-s.duration);
  arr=arr.filter(x=>typeof x.syncedLyrics==='string'&&x.syncedLyrics.trim()&&x.syncedLyrics.length<65000&&x.artistName&&x.trackName&&x.duration>0).sort((a,b)=>diff(a)-diff(b));
  const best=arr.find(x=>diff(x)<=3&&comparable(x.trackName)===comparable(s.title)&&comparable(x.artistName)===comparable(s.artist));
  if(automatic&&(data||!auto))return;
  if(automatic&&best){
    try{
      if(!readLyrics(best.syncedLyrics,s.duration).approx){await useText(best.syncedLyrics,track);return}
    }catch{}
  }
  candidateTrack=track;
  box.replaceChildren();
  $('feedback').textContent=arr.length?'Pilih salah satu dari '+Math.min(arr.length,12)+' hasil pencarian.':'Belum ada hasil dengan waktu. Coba judul yang lebih singkat atau buka file LRC.';
  for(let x of arr.slice(0,12)){
   const b=document.createElement('button');b.textContent=timeLabel(x.duration)+' · '+x.trackName+' — '+x.artistName+' · '+(x.albumName||'');
   b.onclick=()=>useText(x.syncedLyrics,track);box.appendChild(b)
  }
  if(automatic&&!data){
   if(!$('lyricsDlg').open)toast('Lirik belum cocok. Tekan L untuk memilih versi atau buka LRC.',4200);
   $('feedback').textContent=arr.length?'Pilih versi yang sesuai atau buka file LRC.':'Belum ada lirik dengan waktu untuk lagu ini. Coba judul lain atau buka file LRC.';
  }
 }catch(e){
   if(marker!==oldQuery||track!==s.track)return;
   $('feedback').textContent=e.message.includes('sering')?e.message:'Pencarian gagal. Periksa internet atau buka file LRC.';
   if(automatic)toast('Lirik belum tersedia. Tekan L untuk membuka file LRC.',5000)
 }finally{
   clearTimeout(timer);
   if(marker===oldQuery){lookupRequest=null;$('find').textContent='Cari'}
 }
}
async function init(){
 if(local){
   $('guideTitle').textContent='Gunakan dua layar';$('download').hidden=true;$('switch').hidden=false;
   $('desc').textContent='Putar lagu atau playlist lewat Spotify Desktop. Di Atur lirik, centang Cari otomatis saat lagu berganti. Pilihan ini juga berlaku saat Shuffle aktif.';
   $('install').hidden=true;
   try{info=await api('config')}catch{toast('Buka kembali Larik di komputer utama.',30000);return}
   isMonitor=child||info.role==='viewer';
   useWifi=!!info.addresses?.length;
   if(!info.canSync){$('switch').hidden=true;$('source').hidden=true;$('desc').textContent='Mode demo. Jalankan Larik di macOS atau Windows untuk mengikuti Spotify Desktop.'}
   if(info.role==='viewer'){
     document.body.classList.add('viewer');
     $('projection').hidden=false;$('float').hidden=true;
   }
   if(info.role==='viewer'&&!info.paired){
    $('pair').oncancel=e=>e.preventDefault();$('pair').showModal();
    $('pairForm').onsubmit=async e=>{
     e.preventDefault();
     try{await api('pair',{pin:$('pin').value});$('pair').close();project();poll()}
     catch(err){$('pairErr').textContent=err.message==='429'?'Tunggu sebentar, lalu coba lagi.':'Periksa PIN terbaru di komputer utama.'}
    };return
   }
   if(isMonitor)project();
   poll();
   setInterval(()=>{if(isDemo()&&!isMonitor&&audio.src&&!audio.paused)demoCommand()},4000)
 }else{
   const pages=location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
   const projectSlug=location.pathname.split('/').filter(Boolean)[0];
   if(pages&&projectSlug&&/^[a-z0-9_-]+$/i.test(projectSlug)){
     $('download').href='https://github.com/'+pages[1]+'/'+projectSlug;
     $('download').textContent='Buka proyek di GitHub'
   }
   const style=new URLSearchParams(location.search).get('gaya');
   const selected=modes.find(m=>m.textContent.trim().toLowerCase()===style);
   if(selected){
     s.effect=Number(selected.dataset.fx);modeUI();
     // Direct links show a held frame of the transfer. Audio starts on play.
     const stamp=[0,0,9.18,14.04,18,21.6,3.60][s.effect];
     const cue=scoreFor(demo,s.effect).find(x=>Math.abs(x.at-stamp)<.001);
     const point=cue?cue.launch+cue.duration*(s.effect===6?.263:.36):0;
     if(point&&!isMonitor)seekTo(point)
   }
   if('BroadcastChannel' in window){
    channel=new BroadcastChannel('larik-display');
    channel.onmessage=e=>{
      if(!isMonitor){if(e.data.hello)sendPreview();return}
      if(e.data.hello||typeof e.data.pos!=='number')return;
      s.pos=e.data.pos+(e.data.playing?lim((Date.now()-e.data.time)/1000,0,.3):0);
      s.at=performance.now();s.playing=e.data.playing;s.effect=e.data.effect;dirty=true
    }
    if(isMonitor){project();channel.postMessage({hello:true})}else setInterval(()=>{if(!audio.paused)sendPreview()},440);
   }else {$('dual').onclick=()=>toast('Gunakan browser versi terbaru untuk membuka monitor kedua.')}
 }
}
init();requestAnimationFrame(render)
