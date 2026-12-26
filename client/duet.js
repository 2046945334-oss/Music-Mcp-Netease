const DC=(()=>{
 const app=document.getElementById('app'),q=(s,r=document)=>r.querySelector(s),pending=new Map()
 let d={me:{},him:{},posts:[],days:[],tracks:[]},faces=[],seq=0,last=0,minutes=null,who='me',words=false
 function paint(){document.querySelectorAll('.dc-clock').forEach(n=>n.textContent=minutes===null?'同步累计时长…':'一起听了 '+minutes+' 分钟')}
 async function clock(){try{const r=await api('/music/together-minutes');if(r.ok&&Number.isFinite(r.minutes))minutes=Math.max(minutes||0,r.minutes)}catch{}paint()}
 const nick=k=>d[k].nick||(k==='me'?'我':'池沐屿'),bg=u=>'url('+JSON.stringify(u)+')'
 function face(n,k){let u=d[k].avatar||faces[k==='me'?1:0];if(u&&u.startsWith('/'))u=PARENT_ORIGIN+u;n.textContent=u?'':nick(k)[0];n.style.backgroundImage=u?bg(u):''}
 function refresh(){document.querySelectorAll('[data-face]').forEach(n=>face(n,n.dataset.face));paint()}
 window.addEventListener('message',e=>{const r=e.data;if(e.source!==parent||e.origin!==PARENT_ORIGIN||r?.type!=='duet:response'||!pending.has(r.seq))return
 if(r.data&&r.seq>last){last=r.seq;d=r.data;faces=r.avatars||[];refresh()}pending.get(r.seq)(!!r.data)})
 function rpc(action='read',args={}){return new Promise(resolve=>{const id=++seq;const done=ok=>{if(!pending.delete(id))return;if(!ok&&action!=='read'&&action!=='listen')showToast('未能同步，请重试');resolve(ok)};pending.set(id,done);setTimeout(()=>done(false),4500);if(parent===window)return done(false);parent.postMessage({type:'duet:request',seq:id,args:{...args,action}},PARENT_ORIGIN)})}
 const meta=s=>({songId:String(s.songId||s.id||''),name:s.name,artist:s.artist,cover:s.cover})
 const get=async path=>{try{return await api('/music/'+path)}catch{return {}}}
 const btn=(n,text,fn)=>{let b=document.createElement('button');b.textContent=text;b.onclick=fn;n.append(b);return b}
 const el=(n,tag,cls='',text='')=>{let x=document.createElement(tag);x.className=cls;x.textContent=text;n.append(x);return x}
 function sheet(title){const n=el(document.body,'dialog','dc-sheet'),h=el(n,'header','dc-actions');el(h,'strong','',title);btn(h,'关闭',()=>n.close());n.onclose=()=>n.remove();n.showModal();return n}

 // A release carried over from the launcher must not activate a song.
 function guardTap(node){
   let press=null;
   const reset=()=>{press=null};
   node.addEventListener('pointerdown',e=>{
     press=e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
   },true);
   node.addEventListener('pointercancel',reset,true);
   node.addEventListener('pointerup',e=>{
     if(!press||press.id!==e.pointerId||Math.hypot(e.clientX-press.x,e.clientY-press.y)>14)return reset();
     press.end=performance.now();
   },true);
   node.addEventListener('click',e=>{
     const tap=press;reset();
     if(!window.PointerEvent||e.detail===0||e.target.closest('button,input,a'))return;
     if(!tap?.end||performance.now()-tap.end>750){e.preventDefault();e.stopImmediatePropagation()}
   },true);
 }
 function rows(n,a,source){if(!a.length)el(n,'small','','暂无歌曲');a.forEach((s,i)=>{let r=el(n,'div','dc-row');guardTap(r);r.innerHTML=coverBox(s.cover,'dc-art');let m=el(r,'div');el(m,'strong','',s.name);el(m,'small','',s.artist);r.onclick=()=>{n.closest('dialog')?.close();playSong(meta(s),a.slice(i+1).concat(a.slice(0,i)).map(meta),source);openLyrics()}})}
 function posts(n,s){n.replaceChildren();let items=d.posts.filter(x=>!s||x.songId===String(s.songId));if(!items.length)el(n,'small','','还没有留言');for(const x of items){let r=el(n,'div','dc-post');btn(r,nick(x.who)+' · '+x.name,()=>{if(!s)thread(x)});el(r,'small','',new Date(x.at).toLocaleString());let ref=d.posts.find(y=>y.id===x.reply);if(ref)el(r,'blockquote','',nick(ref.who)+'：'+ref.text);el(r,'p','',x.text);let h=el(r,'div','dc-actions');btn(h,(x.likes.includes('me')?'已赞 ':'赞 ')+x.likes.length,async()=>{if(await rpc('heart',{target:x.id}))posts(n,s)});btn(h,'回复',()=>thread(x,x.id,()=>posts(n,s)))}}
 async function thread(s,target,after){const n=sheet((target?'回复 · ':'私人评论 · ')+s.name),f=el(n,'form','dc-actions'),i=el(f,'input');i.placeholder='写下想说的话';i.maxLength=800;const send=btn(f,'发送',()=>{}),box=el(n,'div');f.onsubmit=async e=>{e.preventDefault();if(!i.value.trim()||send.disabled)return;send.disabled=true;if(await rpc('post',{...meta(s),text:i.value,target})){i.value='';if(target){n.close();after()}else posts(box,s)}send.disabled=false};await rpc();posts(box,s)}
 function pick(done){let i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=async()=>{try{const b=await createImageBitmap(i.files[0]),c=document.createElement('canvas'),k=Math.min(1,720/Math.max(b.width,b.height));c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();let u=c.toDataURL('image/jpeg',.68);if(u.length>150000)return showToast('请选择小一点的图片');done(u)}catch{showToast('图片读取失败')}};i.click()}
 function wallpaper(){app.style.setProperty('--pond',bg(localStorage.duetWall||'/pond.svg'))}
 function edit(){let n=sheet('编辑音乐主页'),p={};for(const [key,label] of [['nick','昵称'],['bio','签名']]){let i=el(n,'input');i.placeholder=label;i.value=d.me[key]||'';i.maxLength=100;i.oninput=()=>p[key]=i.value}n.classList.add('dc-editor');const pics=el(n,'div','dc-pics');for(const [key,label] of [['avatar','换头像'],['background','换背景']])btn(pics,label,()=>pick(u=>{p[key]=u;showToast('已选择，点保存生效')}));btn(n,'保存',async()=>{if(await rpc('profile',p)){n.close();renderTab()}})}
 async function page(n,tab){n.className='cloud';wallpaper();let h=el(n,'header');btn(h,'返回',()=>q('#music-home-btn').click());el(h,'strong','',tab==='river'?'一起听':tab==='his'?'音乐动态':'音乐主页');btn(h,'歌单',()=>{playlistOrigin=tab;playlistDetail=null;currentTab='playlists';renderTab();updateNavActive()});clock();const sync=rpc();
 if(tab==='his'){const area=el(n,'div');await sync;posts(area);await renderHis(el(n,'div'));return}
 if(tab==='mine'){const k=who;await sync;const p=d[k];if(n.isConnected&&p.background)app.style.setProperty('--pond',bg(p.background));const a=el(n,'div','dc-row');face(el(a,'span','dc-face'),k);let m=el(a,'div');el(m,'h2','',nick(k));el(m,'small','',p.bio||'');
 const bar=el(n,'div','dc-links');const link=btn(bar,k==='me'?'他的主页':'我的主页',()=>{who=k==='me'?'him':'me';renderTab()});
 const thumb=el(link,'span','dc-face');face(thumb,k==='me'?'him':'me');link.prepend(thumb);
 if(k==='me')btn(bar,'编辑主页',edit).insertAdjacentHTML('afterbegin','<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"/></svg>');
 el(n,'div','dc-clock');paint();el(n,'small','',d.tracks.length+' 首 · '+d.days.length+' 天');let lib=p.library||[];for(const key of new Set(['喜欢',...lib.map(x=>x.list)])){el(n,'h3','',key);let list=lib.filter(x=>x.list===key);if(k==='me'&&key==='喜欢')list=(await get('playlist')).songs||list;rows(n,list,key)}if(k==='him')await renderHis(el(n,'div'));else{el(n,'h3','','最近播放');rows(n,(await get('recent')).songs||[])}return}
 const line=el(n,'header');el(line,'h2','','今天听什么');btn(line,'换壁纸',()=>pick(u=>{localStorage.duetWall=u;wallpaper()}));let strip=el(n,'div','dc-strip');for(const [title,path] of [['每日推荐','netease/daily'],['他在听','heard'],['共同喜欢','playlist']]){let tracks=[];let b=btn(strip,title,()=>rows(sheet(title),tracks,title));get(path).then(async r=>{tracks=r.songs||r.items||[];if(path==='playlist'){await sync;tracks=tracks.filter(x=>d.him.library?.some(y=>y.list==='喜欢'&&y.songId===String(x.songId)))}if(tracks[0]?.cover)b.style.backgroundImage=bg(tracks[0].cover)})}el(n,'h3','','最近一起听');rows(n,((await get('recent')).songs||[]).slice(0,15))}
 function player(lv,s){const head=q('.ly-header',lv),tools=q('.ly-head-tools',lv),deck=q('.ly-deck',lv);if(tools){deck.before(tools);btn(tools,'私评',()=>thread(s))}head.append(q('.ly-song-info',lv));q('.ly-eyebrow',head)?.remove();let stage=q('.ly-cover-area',lv);stage.className='dc-stage';let art=q('.ly-cover-sq',stage);stage.replaceChildren();let disc=el(stage,'div','dc-disc');disc.append(art);art.classList.remove('ly-cover-sq');lv.style.setProperty('--sleeve',bg(s.cover||'/pond.svg'));let pair=document.createElement('div');pair.className='dc-pair';pair.innerHTML='<svg viewBox="0 0 100 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.35"><path d="M24 32 C24 53 43 48 50 57 C57 48 76 53 76 32"/><path stroke-width="3" d="M50 57V61"/></svg><span class="dc-face" data-face="him"></span><span class="dc-face" data-face="me"></span><div class="dc-clock"></div>';stage.before(pair);refresh();clock();rpc();const style=()=>disc.classList.toggle('record',localStorage.duetStyle!=='square');style();btn(head,'切换',()=>{localStorage.duetStyle=disc.classList.contains('record')?'square':'record';style()});let change=()=>{lv.classList.toggle('words',words);currentLyricIdx=-2;renderLyricsProgress()};const lines=q('.ly-lines',lv);
 let down=null;
 lines.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,t:performance.now()}};
 lines.onpointercancel=()=>down=null;
 lines.onpointermove=e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>10)down=null};
 lines.addEventListener('click',e=>{
   if(!words||e.target.closest('button,a,input'))return;
   e.stopImmediatePropagation();
   if(e.detail&&(!down||performance.now()-down.t>=500))return;
   down=null;words=false;change();
 },true);
 stage.onclick=()=>{words=true;change()};pair.onclick=()=>{words=!words;change()};q('.ly-song-info',head).onclick=pair.onclick;lv.classList.toggle('words',words);let mode=btn(deck,'',()=>{q('#np-mode-btn')?.click();mode.innerHTML=MODE_ICONS[playMode]});mode.innerHTML=MODE_ICONS[playMode];mode.classList.add('dc-heart-mode');deck.prepend(mode);syncIcon();btn(deck,'队列',openQueue);let y;lv.ontouchstart=e=>y=e.target.closest('.dc-stage,.ly-header,.dc-pair')?e.touches[0].clientY:null;lv.ontouchend=e=>{if(y!=null&&e.changedTouches[0].clientY-y>80)closeLyrics()}}
 function start(){
 const mini=q('#np-bar');if(mini)guardTap(mini);
 window.addEventListener('message',e=>{
   if(parent===window||e.source!==parent||e.origin!==PARENT_ORIGIN||e.data?.type!=='music:edges')return
   for(const side of ['top','bottom'])document.documentElement.style.setProperty('--dc-'+side,Math.min(140,Math.max(0,Number(e.data[side])||0))+'px')
   parent.postMessage({type:'music:edges-ready'},PARENT_ORIGIN)
 })
 updateNavActive();onAudioChange(()=>app.classList.toggle('flowing',!!state.playing));audio.addEventListener('playing',()=>{if(state.song)rpc('listen',meta(state.song))});setInterval(()=>{if(!document.hidden&&q('.dc-clock'))clock()},15000);window.addEventListener('focus',clock)}

 const heartIcon='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z"/></svg>';
 const titles={me:'我的心动',him:'他的心动',both:'双人心动'};
 let previous=null,revision=0;
 const resumeKey='duet.resume.v1';
 let checkpoint=0;
 function saveSession(){
   if(!state.song?.songId||audio.ended||pendingResume)return;
   try{
     const compact=s=>({...meta(s),heartPick:!!s.heartPick});
     const data={time:Date.now(),song:compact(state.song),at:audio.currentTime||0,playing:!audio.paused,
       mode:playMode,source:queueSource,queue:state.queue.map(compact),ctx:state.ctx.map(compact),
       previous:previous&&{source:previous.source,list:previous.list.map(compact)}};
     sessionStorage.setItem(resumeKey,JSON.stringify(data));checkpoint=data.time;
   }catch{}
 }
 function resumeSession(){
   window.addEventListener('pagehide',saveSession);
   document.addEventListener('visibilitychange',()=>{if(document.hidden)saveSession()});
   for(const e of ['pause','playing','seeked'])audio.addEventListener(e,saveSession);
   audio.addEventListener('timeupdate',()=>{if(Date.now()-checkpoint>4000)saveSession()});
   audio.addEventListener('ended',()=>{try{sessionStorage.removeItem(resumeKey)}catch{}});
   try{
     const x=JSON.parse(sessionStorage.getItem(resumeKey));
     if(state.song||!x?.song?.songId||Date.now()-x.time>21600000||!Array.isArray(x.ctx)||!Array.isArray(x.queue))return;
     if(!['order','one','shuffle','heart'].includes(x.mode)||x.mode==='heart'&&!Array.isArray(x.previous?.list))return;
     previous=x.previous;playMode=x.mode;queueSource=x.source;state.queue=x.queue;state.ctx=x.ctx;
     loadAndPlay(x.song,x);renderNpBar();syncIcon();
   }catch{}
 }
 function chooseHeart(){
   const panel=sheet('心动模式');panel.classList.add('dc-choices');
   for(const key of Object.keys(titles))btn(panel,titles[key],()=>{panel.close();beginHeart(key)});
   btn(panel,'顺序播放',()=>{panel.close();setPlayMode('order')});
 }
 function leaveHeart(){
   revision++;
   if(previous){state.ctx=previous.list;queueSource=previous.source;previous=null;prefetchedNext=null}
 }
 function mixHeart(key,mine,his,pool){
   const id=x=>String(x.songId??x.id??'');
   const artists=x=>String(x.artist||'').toLowerCase().split(/[,、&/，]/).map(x=>x.trim()).filter(Boolean);
   const prefs=list=>new Set(list.flatMap(artists));
   const left=prefs(mine),right=prefs(his);
   const score=x=>artists(x).reduce((v,k)=>v+Number(key!=='him'&&left.has(k))+Number(key!=='me'&&right.has(k)),0);
   const shuffle=list=>{const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
   const seen=new Set([state.song,...state.queue].filter(Boolean).map(id));
   const fresh=x=>{const k=id(x);if(!k||seen.has(k))return false;seen.add(k);return true};
   const a=shuffle(mine),b=shuffle(his);
   const seeds=(key==='me'?a:key==='him'?b:Array.from({length:Math.max(a.length,b.length)},(_,i)=>[a[i],b[i]]).flat().filter(Boolean)).filter(fresh);
   for(const s of [...mine,...his,...state.history.slice(-30)])seen.add(id(s));
   const candidates=shuffle(pool).filter(fresh).sort((a,b)=>score(b)-score(a));
   const out=[];
   for(let i=0;i<Math.max(seeds.length,candidates.length);i++){
     if(seeds[i])out.push({...seeds[i],songId:id(seeds[i]),heartPick:false});
     if(candidates[i])out.push({...candidates[i],songId:id(candidates[i]),heartPick:true});
   }
   return out;
 }
 async function beginHeart(key){
   const ticket=++revision;
   try{
     const [likes,daily,recent,heard]=await Promise.all(['playlist','netease/daily','recent','heard'].map(path=>get(path).catch(()=>({})) ).concat([rpc()]));
     if(ticket!==revision)return;
     const mine=likes.songs||[],his=(d.him.library||[]).filter(x=>x.list==='喜欢');
     if((key!=='him'&&!mine.length)||(key!=='me'&&!his.length))return showToast('先在对应主页收藏喜欢的歌');
     const list=mixHeart(key,mine,his,[...(daily.songs||[]),...(recent.songs||[]),...(heard.items||heard.songs||[])]);
     if(!list.length)return showToast('暂时没有可加入的歌曲');
     previous??={list:state.ctx,source:queueSource};
     state.ctx=list;queueSource=titles[key];prefetchedNext=null;playMode='heart';
     npSig='';renderNpBar();renderQueue();syncIcon();saveSession();showToast(queueSource+'模式');
   }catch{if(ticket===revision)showToast('心动歌单加载失败，请稍后再试')}
 }
 function syncIcon(){const n=q('.dc-heart-mode');if(n){n.innerHTML=MODE_ICONS[playMode];n.style.color=playMode==='heart'?'#ff8396':''}}
 return {page,player,start,resumeSession,saveSession,chooseHeart,leaveHeart,syncIcon,heartIcon,beginHeart,mixHeart}
})()