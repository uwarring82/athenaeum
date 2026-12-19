import {entries,records} from './collection.js'
/* The Athenaeum. Page breaks follow the viewport, bookmarks follow the text.
   Each locator below marks the start of the narrative. All earlier material
   stays in the book on the leaves before the display title. */
const catalogue = {
 11:['Alice’s Adventures in Wonderland','Lewis Carroll','1865','#762717',/CHAPTER I\.\s+Down the Rabbit-Hole\s+Alice was beginning/],
 84:['Frankenstein','Mary Shelley','1818','#364126',/Letter 1\s+_To Mrs\. Saville/],
 74:['The Adventures of Tom Sawyer','Mark Twain','1876','#212443',/CHAPTER I\s+“Tom!”/],
 120:['Treasure Island','Robert Louis Stevenson','1883','#174035',/PART ONE--The Old Buccaneer/],
 200:['The Project Gutenberg Encyclopedia','Volume I','1911','#603827',/A\. This letter of ours/],
 345:['Dracula','Bram Stoker','1897','#772014',/CHAPTER I\s+JONATHAN HARKER’S JOURNAL\s+\(_Kept/],
 1342:['Pride and Prejudice','Jane Austen','1813','#1c3246',/Chapter I\.\]\s+It is a truth/],
 1661:['The Adventures of Sherlock Holmes','Arthur Conan Doyle','1892','#203f52',/I\. A SCANDAL IN BOHEMIA\s+I\./],
 2701:['Moby-Dick','Herman Melville','1851','#21201e',/CHAPTER 1\. Loomings\.\s+Call me Ishmael/]
}
for(const entry of entries){
 if(!catalogue[entry.id])catalogue[entry.id]=[entry.title,entry.author,null,entry.lang==='de'?'#4c2620':'#19403b',/^/]
}
function sections(raw,mark){
 const content=raw.replace(/\r/g,'').split(/\*\*\* START OF[^\n]+\n/)[1].split('*** END OF')[0].trim()
 const i=Math.max(0,content.search(mark))
 // Preserve list, table and verse lines while joining hard-wrapped prose.
 function reflow(s){
  return s.replace(/^[ \t]*(?:#{6,}|={9,}|-{10,}|\*{9,})[ \t]*$/gm,'❧').trim().replace(/\n(?:[ \t]*\n)+/g,'\u0001')
  .replace(/\n(?![ \t]|CHAPTER |Chapter |[A-Z]+\.|\[)/g,' ')
  .replace(/[\u0001\n]/g,'\n').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n')
  .replace(/_([^_\n]{1,250})_/g,'$1').replace(/^Chapter I\.\]/,'Chapter I.')
 }
 return [reflow(content.slice(0,i)),reflow(content.slice(i))]
}
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
const fleuron=`<svg class="ar-fleur" viewBox="0 0 230 58" aria-hidden="true">
 ${[0,1].map(m=>`<g transform="${m?'translate(230 0) scale(-1 1)':''}">
 <g fill="none" stroke="currentColor" stroke-width="1"><path d="M7 34C39 49 69 14 92 31S109 44 115 45 M34 35Q86 4 113 43 M62 26C32 45 12 23 25 17S40 32 30 25 M84 24C42 5 38 24 53 24 M92 33Q66 27 61 46 M97 41Q80 49 77 37 M107 37Q83 14 97 11T100 18"/></g>
 <path fill="currentColor" d="M25 38Q9 41 2 31Q14 31 25 38 M57 28Q46 18 42 21Q47 27 57 28 M62 44Q53 47 54 54Q61 51 62 44 M96 41Q85 38 84 46Q92 45 96 41 M113 38Q92 23 106 21Q105 28 113 38 M115 32Q106 15 115 3Z"/></g>`).join('')}
 </svg>`
const limit=(v,min,max)=>Math.min(max,Math.max(min,v))
function typesetter(ctx,width,rows,size){
 const widths = new Map(),space=ctx.measureText(' ').width
 function measure(word){
  if(!widths.has(word)) widths.set(word,ctx.measureText(word).width)
  return widths.get(word)
 }
 const token=/[^\s]+/gy
 return (text,offset)=>{
  const lines=[]
  let pos=offset
  while(pos<text.length && lines.length<rows){
   const start=pos,indent=pos>0&&text[pos-1]==='\n'
   let used=indent?size*.95:0,run=''
   while(pos<text.length && text[pos]!=='\n'){
    if(text[pos]===' '){pos++;continue}
    token.lastIndex=pos
    let word=token.exec(text)?.[0]
    if(!word){pos++;continue}
    let cost=(run?space:0)+measure(word)
    if(used+cost>width){
     if(run)break
     // Some tables and long URLs have no break opportunities.
     let n=Math.max(1,Math.floor(word.length*(width-used)/cost))
     while(n>1&&measure(word.slice(0,n))>width-used)n--
     word=word.slice(0,n)
    }
    run+=(run?' ':'')+word
    used+=cost
    pos+=word.length
   }
   const end=pos===text.length||text[pos]==='\n'
   if(text[pos]==='\n')pos++
   const heading=end&&(!start||indent)&&run.length<46&&/^(?:CHAPTER\b|Chapter\b|PART |Letter [0-9]|[IVX]+\.|[A-Z ’,.—–-]{5,}$)/.test(run)
   if(heading&&rows-lines.length<3 && lines.length){pos=start;break}
   const sole=heading&&rows>=10&&lines.length<=rows-4
   lines.push({start,run,heading,sole,indent:indent&&!heading,justify:!end&&used>width*.78})
   if(sole)lines.push(null)
  }
  return {start:offset,end:pos,lines}
 }
}
function roman(n){
 let r=''
 for(const [k,s] of [[100,'c'],[90,'xc'],[50,'l'],[40,'xl'],[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']])
  while(n>=k){n-=k;r+=s}
 return r
}
export function installReader(data,onClose){
 const root=document.createElement('div')
 root.id='ath-reader'
 root.hidden=true
 root.tabIndex=-1
 root.lang='en'
 root.setAttribute('role','dialog')
 root.setAttribute('aria-modal','true')
 root.innerHTML=`<div class="ar-volume"><div class="ar-leaves"></div></div><div class="ar-sr" role="status"></div>`
 document.body.append(root)
 const volume=root.firstChild,leaves=volume.firstChild,status=root.lastChild
 let book,id,documents,front=[],story=[],mode=2,index=-2,turning=false,loadId=0
 let sourceText,compose,focusBefore,reading=false,speechId=0,pageWidth,pageHeight,fontScale=1
 let touch,hold,resize,hit,searchTerm='',transition,resizeId=0
 function stop(){
  speechId++
  if(reading)window.speechSynthesis?.cancel()
  reading=false
 }
 function shelf(){
  ++loadId; ++resizeId
  stop()
  clearTimeout(hold);touch=null
  clearTimeout(resize); cancelAnimationFrame(transition)
  root.hidden=true;leaves.replaceChildren();turning=false;documents=null;sourceText=null;volume.style.visibility='hidden'
  front=[];story=[];compose=null
  focusBefore?.focus({preventScroll:true})
  onClose?.()
 }
 function remember(){
  if(!documents)return
  try{localStorage.setItem('ath-leaf-'+id,JSON.stringify(bookmark()))}catch{}
 }
 function bookmark(){
  if(index< -2)return [0,front[front.length+2+index]?.start||0]
  if(index<0)return [2,index]
  return [1,story[index]?.start||0]
 }
 function nextPage(){
  const pos=story.at(-1)?.end||0
  if(pos>=documents[1].length)return false
  story.push(compose(documents[1],pos))
  return true
 }
 function ensure(n){
  while(n>=story.length&&nextPage()){}
  return n>=-front.length-2&&n<story.length
 }
 function layout(saved){
  stop()
  ++resizeId;turning=false
  cancelAnimationFrame(transition)
  const w=root.clientWidth,h=root.clientHeight
  mode=(w<690&&w<h*1.35)||w<h*.99?1:2
  pageWidth=Math.floor(Math.min((w-(mode===2&&w>950?w*.13:48))/mode,h*(mode===2?.604:.8),718))
  pageHeight=Math.floor(Math.min(h-58,pageWidth*(mode===2?1.39:1.75)))
  let size=limit(pageWidth*.041,16,23)*fontScale
  if(h<460)size=Math.min(size,15*fontScale)
  const rows=Math.max(4,Math.floor(pageHeight*.785/(size*1.38)))
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.font=size+'px Georgia, "Times New Roman", serif'
  compose=typesetter(ctx,pageWidth*.784-3,rows,size)
  volume.style.cssText=`--ar-cover:${book[3]};--ar-p:${pageWidth}px;--ar-h:${pageHeight}px;--ar-font:${size}px;--ar-line:${size*1.38}px;width:${pageWidth*mode}px;height:${pageHeight}px`
  volume.classList.toggle('ar-single',mode===1)
  front=[];story=[]
  for(let pos=0;pos<documents[0].length;){const p=compose(documents[0],pos);front.push(p);pos=p.end}
  if(mode===2&&front.length%2)front.unshift(null)
  if(saved&&saved[0]!==2)jump(saved[0],saved[1])
  else paint(mode===1&&saved?.[1]===-2?-2:mode===1?-1:-2)
 }
 function jump(section,pos){
  const token=++resizeId
  function find(){
   if(token!==resizeId||root.hidden)return
   if(section===1){
    const t=performance.now()
    while((story.at(-1)?.end||0)<=pos&&nextPage()){
     if(performance.now()-t>20){requestAnimationFrame(find);return}
    }
   }
   const set=section?story:front
   let i=set.findIndex(p=>p&&p.end>pos)
   if(i<0)i=set.length-1
   paint(Math.floor(i/mode)*mode-(section?0:set.length+2))
  }
  find()
 }
 function renderPage(i,side){
  const sheet=document.createElement('div')
  sheet.className='ar-sheet ar-'+side
  const [title,author,year]=book
  const prefix=sourceText.slice(0,2000).replace(/\s+/g,' ')
  const license=prefix.match(/This eBook is for the use.*?before using this ebook\./i)?.[0]
  const notice=license?'<div class="ar-notice" lang="en">'+esc(license).replace('Project Gutenberg License','<a class="ar-terms" href="https://www.gutenberg.org/policy/license.html" target="_blank" rel="noopener">Project Gutenberg License</a>')+'</div>':''
  const imprint=year?(id==200?'Based on ':'First published ')+year:'Nº '+id
  const historical=!!year&&id!==200
  if(i===-2){
   const src=data[id][1]
   sheet.innerHTML=`<div class="ar-plate ar-source">${src?`<img src="${src}" alt="Book cover">`:`<div class="ar-letter">A</div>`}<span>${historical?'Cover from the digital edition':id===200?'Volume I':'Athenaeum binding'}</span></div>${notice}`
  }else if(i===-1){
   sheet.innerHTML=`<div class="ar-title${mode===1?' ar-source':''}"><div class="ar-small">The Athenæum</div><div class="ar-author">${esc(author)}</div><div class="ar-name">${esc(title)}</div>${fleuron}<div class="ar-imprint"><a target="_blank" rel="noopener" href="https://www.gutenberg.org/ebooks/${id}">Project Gutenberg</a><br><span>${imprint}</span></div></div>${mode===1?notice:''}`
  }else{
   const p=i>=0?story[i]:front[i+front.length+2]
   if(!p)return sheet
   const label=i< -2?roman(front.length+3+i):String(i+1)
   const lines=p.lines.map(l=>{
    if(!l)return '<div class="ar-line"></div>'
    let text=esc(l.run)
    if(hit&&hit.section===+(i>=0)&&hit.start>=l.start&&hit.start<l.start+l.run.length){
     const n=hit.start-l.start,m=n+searchTerm.length
     text=esc(l.run.slice(0,n))+'<mark>'+esc(l.run.slice(n,m))+'</mark>'+esc(l.run.slice(m))
    }
    return `<div class="ar-line${l.heading?' ar-heading':''}${l.indent?' ar-indent':''}${l.justify?' ar-justify':''}">${text}</div>`
   }).join('')
   sheet.innerHTML=`<div class="ar-running">${esc(i%2===0?author:title)}</div><div class="ar-copy">${lines}</div><div class="ar-folio">${label}</div>`
   for(const line of sheet.querySelectorAll('.ar-line'))line.append(document.createTextNode(' '))
  }
  return sheet
 }
 function paint(n){
  volume.style.visibility='visible'
  ensure(n+mode-1)
  index=n
  leaves.replaceChildren(renderPage(n,mode===2?'left':'right'))
  if(mode===2)leaves.append(renderPage(n+1,'right'))
  remember()
 }
 function turn(dir,auto=false,after){
  if(!documents||turning||!leaves.children.length)return
  if(!auto)stop()
  hit=null; ++resizeId
  const dest=index+mode*dir
  if(!ensure(dest)){if(auto)stop();else if(dir===1)shelf();return}
  const old=Array.from(leaves.children)
  paint(dest)
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!old.length){after?.();return}
  turning=true
  const forward=dir>0
  const resting=old[forward?0:1],face=old[forward?mode-1:0]
  const reverse=leaves.children[forward?0:mode-1].cloneNode(true)
  const flipper=document.createElement('div')
  flipper.setAttribute('aria-hidden','true')
  flipper.className='ar-turn '+(forward?'ar-forward':'ar-back')
  if(mode===2){
   resting.setAttribute('aria-hidden','true')
   leaves.append(resting)
  }
  // Bend a single leaf around the binding. Each strip keeps its arc length,
  // carries the actual print on both faces and shares its edge with the next.
  const count=pageWidth>380?12:9,step=pageWidth/count
  const strips=[]
  for(let j=0;j<count;j++){
   const strip=document.createElement('div')
   strip.className='ar-strip'
   strip.style.width=(step+.62)+'px'
   for(const [k,sheet] of [face,reverse].entries()){
    const slice=document.createElement('div')
    slice.className='ar-slice'
    const copy=sheet.cloneNode(true)
    const edge=(forward===!k)?'left':'right'
    copy.style.left=copy.style.right='auto'
    copy.style[edge]=-step*j+'px'
    slice.append(copy)
    strip.append(slice)
   }
   strips.push(strip)
   flipper.append(strip)
  }
  leaves.append(flipper)
  const cast=document.createElement('div')
  cast.className='ar-shadow'
  cast.setAttribute('aria-hidden','true')
  leaves.insertBefore(cast,flipper)
  let started=performance.now()
  function move(now){
   if(!flipper.isConnected)return
   const t=limit((now-started)/605,0,1)
   const phase=t*t*(3-2*t),lift=Math.sin(phase*Math.PI)
   // Near the middle of the turn, the outer edge leads the bound edge.
   let x=0,z=.7
   for(let j=0;j<count;j++){
    const angle=Math.PI*phase+lift*.76*(2*(j+.5)/count-1)
    const strip=strips[j]
    strip.style.transform='translate3d('+x+'px,0,'+z+'px) rotateY('+(-dir*angle)+'rad)'
    // Grazing light at the curved edge of the paper.
    strip.style.setProperty('--ar-shade',Math.max(0,Math.sin(angle)*.21+lift*.08*Math.cos(angle)*dir))
    x+=dir*step*Math.cos(angle)
    z+=step*Math.sin(angle)
   }
   cast.style.opacity=lift*.43
   cast.style.transform='translateX('+(x*.43)+'px)'
   if(t<1){transition=requestAnimationFrame(move);return}
   flipper.remove();cast.remove()
   if(mode===2)resting.remove()
   turning=false;after?.()
  }
  move(started)
 }
 function speak(which=0,continuous=false){
  if(reading){stop();return}
  if(!documents||!window.speechSynthesis||turning)return
  const token=++speechId
  reading=true
  function start(n){
   if(token!==speechId)return
   const i=index+n
   const p=i>=0?story[i]:front[i+front.length+2]
   const str=(i===-1||i===-2)?book[0]+', '+book[1]:p?documents[+(i>=0)].slice(p.start,p.end):''
   const parts=str.match(/[\s\S]{1,180}(?:\s|$)|[\s\S]{1,180}/g)||[]
   function say(){
    if(token!==speechId)return
    if(!parts.length){
     if(!continuous){stop();return}
     if(n+1<mode)start(n+1)
     else turn(1,true,()=>start(0))
     return
    }
    const u=new SpeechSynthesisUtterance(parts.shift());u.lang=records.get(id).lang==='de'?'de-DE':'en-US'
    u.onend=say;u.onerror=()=>{if(token===speechId)stop()}
    window.speechSynthesis.speak(u)
   }
   say()
  }
  start(index===-2&&continuous?mode-1:which)
 }
 function search(){
  stop()
  const term=prompt('Find in '+book[0],searchTerm)?.trim()
  if(!term)return
  let [section,pos]=bookmark()
  if(section===2){section=1;pos=0}
  if(hit&&term===searchTerm){section=hit.section;pos=hit.start+1}
  searchTerm=term
  const re=new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'ig')
  for(let n=0;n<3;n++){
   re.lastIndex=n?0:pos
   const s=(section+n)%2,m=re.exec(documents[s])
   if(m){hit={section:s,start:m.index};jump(s,m.index);return}
  }
  alert('No match in this book.')
 }
 root.addEventListener('contextmenu',e=>e.preventDefault())
 root.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('a'))return
  e.stopPropagation()
  root.setPointerCapture(e.pointerId)
  const inside=volume.contains(e.target)
  const side=e.clientX>=root.clientWidth/2?1:0
  touch={x:e.clientX,y:e.clientY,side,inside}
  if(inside)hold=setTimeout(()=>{if(touch){touch.long=true;speak(mode===2?side:0)}},600)
 })
 root.addEventListener('pointermove',e=>{
  if(touch&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>12)clearTimeout(hold)
 })
 root.addEventListener('pointercancel',()=>{clearTimeout(hold);touch=null})
 root.addEventListener('pointerup',e=>{
  if(!e.isPrimary||!touch)return
  e.stopPropagation()
  clearTimeout(hold)
  const {x,y,inside,side,long}=touch;touch=null
  if(long)return
  const dx=e.clientX-x,dy=e.clientY-y
  if(!inside||dy>65&&dy>Math.abs(dx)){shelf();return}
  if(Math.abs(dx)>30&&Math.abs(dx)>Math.abs(dy))turn(dx<0?1:-1)
  else if(Math.hypot(dx,dy)<20)turn(side?1:-1)
 })
 root.addEventListener('click',e=>e.stopPropagation())
 window.addEventListener('keydown',e=>{
  if(root.hidden)return
  e.stopImmediatePropagation()
  if(e.key==='Escape'){e.preventDefault();shelf();return}
  if(!documents||turning)return
  if(e.key==='ArrowRight'||e.key==='PageDown')turn(1)
  else if(e.key==='ArrowLeft'||e.key==='PageUp')turn(-1)
  else if(e.code==='KeyL'){
   const url=URL.createObjectURL(new Blob([sourceText],{type:'text/plain;charset=utf-8'}))
   window.open(url,'_blank','noopener')
   setTimeout(()=>URL.revokeObjectURL(url),90000)
  }
  else if(e.code==='KeyG')window.open('https://www.gutenberg.org/ebooks/'+id,'_blank','noopener')
  else if(e.key==='Home'){stop();hit=null;++resizeId;paint(-mode)}
  else if(e.key===' '&&!e.repeat)speak(0,e.shiftKey)
  else if(e.key==='/'||(e.ctrlKey||e.metaKey)&&e.key==='f')search()
  else if((e.key==='+'||e.key==='-'||e.key==='=')&&!e.ctrlKey&&!e.metaKey){
   fontScale=limit(fontScale+(e.key==='-'?-.1:.1),.8,1.5)
   layout(bookmark())
  }else return
  e.preventDefault()
 },true)
 window.addEventListener('resize',()=>{
  clearTimeout(resize)
  if(!root.hidden&&documents)resize=setTimeout(()=>{if(documents)layout(bookmark())},140)
 })
 return {
  get active(){return !root.hidden},
  close(){if(!root.hidden)shelf()},
  async open(key){
   if(!root.hidden)return
   id=key;book=catalogue[id];root.lang=records.get(id).lang
   if(!book||!data[id])throw Error('Missing book '+key)
   const token=++loadId
   focusBefore=document.activeElement
   root.setAttribute('aria-label',book[0]+'. Arrow keys turn pages. Escape returns the book. Space reads aloud. Slash searches.')
   volume.style.visibility='hidden';root.hidden=false;root.focus({preventScroll:true})
   searchTerm='';hit=null;index=-2;status.textContent=book[0]
   try{
    const bytes=data[id][0]
    const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
    if(token!==loadId)return
    sourceText=raw;documents=sections(raw,book[4])
    let saved
    try{saved=JSON.parse(localStorage.getItem('ath-leaf-'+id))}catch{}
    layout(saved)
   }catch(e){if(token===loadId)shelf();throw e}
  }
 }
}
