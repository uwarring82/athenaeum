// The register only exists in the DOM while the ledger is open.
export function installRegister(entries,onPick){
 const fold = s => String(s).normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
   .replace(/ß/g,'ss').replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
 const ordered=entries.map(e=>({
  ...e,sort:fold(e.title).replace(/^(the|a|an) /,''),
  match:fold([e.title,e.author,e.lang==='de'?'German Deutsch':'English',e.id].join(' '))
 })).sort((a,b)=>a.sort.localeCompare(b.sort,'en')||a.id-b.id)
 let root,ledger,field,list,totals,range,prev,next,life,focusBefore
 let results=ordered,term='',start=0,per=10,down
 const atEnd=()=>Math.max(0,Math.ceil(results.length/per)-1)
 const count=n=>n===1?'1 volume':n+' volumes'
 function pick(id){close();onPick(id)}
 function render(){
  const page=Math.min(atEnd(),Math.floor(start/per))
  start=page*per
  const stop=Math.min(start+per,results.length)
  totals.textContent=count(results.length)
  prev.textContent=page>0?'p. '+page:''
  next.textContent=page<atEnd()?'p. '+(page+2):''
  prev.disabled=page<=0
  next.disabled=page>=atEnd()
  range.textContent=results.length?'—   '+(page+1)+'   /   '+(atEnd()+1)+'   —':'❦'
  list.replaceChildren()
  if(!results.length){
   const note=document.createElement('p')
   note.textContent='No matching volumes'
   list.append(note)
  }
  for(const entry of results.slice(start,stop)){
   const row=document.createElement('button')
   row.type='button'
   row.className='rg-entry'
   row.innerHTML='<span><strong></strong><em></em></span><i></i>'
   row.firstChild.firstChild.textContent=entry.title
   row.firstChild.lastChild.textContent=entry.author
   row.lastChild.textContent=entry.shelf+' · '+entry.row
   row.setAttribute('aria-label',entry.title+', '+entry.author+', case '+entry.shelf+', row '+entry.row)
   row.dataset.id=entry.id
   row.title=entry.title+' — '+entry.author
   list.append(row)
  }
  if(list.children.length)list.style.setProperty('--line',Math.floor(list.clientHeight/per)+'px')
 }
 function turn(delta){
  const n=Math.max(0,Math.min(atEnd(),Math.floor(start/per)+delta))
  if(n*per===start)return
  start=n*per
  render()
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   list.animate?.([{opacity:.25,transform:'translateX('+Math.sign(delta)*9+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:225})
 }
 function layout(){
  if(!root)return
  const vp=window.visualViewport
  root.style.top=(vp?.offsetTop||0)+'px'
  root.style.height=(vp?.height||innerHeight)+'px'
  const h=root.clientHeight
  ledger.classList.toggle('rg-low',h<530)
  ledger.classList.toggle('rg-tiny',h<300)
  per=Math.max(1,Math.floor(list.clientHeight/(h<530?45:innerWidth<621?61:h<770?51:56)))
  render()
 }
 function query(){
  term=field.value
  const words=fold(term).split(' ')
  results=ordered.filter(e=>words.every(w=>e.match.includes(w)))
  start=0
  render()
 }
 function key(e){
  e.stopImmediatePropagation()
  if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey)return
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab')return
  const typing=e.target===field
  if(e.key==='PageUp'||(!typing&&e.key==='ArrowLeft')){e.preventDefault();turn(-1);return}
  if(e.key==='PageDown'||(!typing&&e.key==='ArrowRight')){e.preventDefault();turn(1);return}
  if(e.key==='Enter'&&(typing||e.target===root)){
   e.preventDefault()
   if(results[start])pick(results[start].id)
   return
  }
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault()
   const current=Array.from(list.children).indexOf(e.target)
   const shift=e.key==='ArrowDown'?1:-1
   const dest=Math.min(results.length-1,Math.max(0,start+current+shift))
   if(dest<0)return
   if(dest<start||dest>=start+per)turn(shift)
   list.children[dest-start]?.focus({preventScroll:true})
   return
  }
  if(!typing&&e.key.length===1&&e.key!==' '){
   e.preventDefault()
   field.focus({preventScroll:true})
   if(e.key==='/')field.select()
   else{field.value+=e.key;query()}
  }
 }
 function close(){
  if(!root)return
  life.abort()
  root.close()
  root.remove()
  root=ledger=field=list=totals=range=prev=next=down=null
  focusBefore?.focus({preventScroll:true})
 }
 function open(){
  if(root)return
  focusBefore=document.activeElement
  life=new AbortController()
  const listen=(el,k,f,capture=false)=>el?.addEventListener(k,f,{capture,signal:life.signal})
  root=document.createElement('dialog')
  root.id='ath-register'
  root.setAttribute('aria-label','Library catalogue. Type to filter, Page Up and Page Down to browse. Escape closes the catalogue.')
  root.innerHTML=`
   <section>
    <header>
     <div><span>The Athenæum</span><span class="rg-total" aria-live="polite"></span></div>
     <h1>Catalogue</h1>
     <label><input type="text" aria-label="Search by title or author" placeholder="Title or author" enterkeyhint="search" autocapitalize="off" autocomplete="off" spellcheck="false"><span>Case · Row</span></label>
    </header>
    <div class="rg-list"></div>
    <footer><button aria-label="Previous page"></button><span aria-live="polite"></span><button aria-label="Next page"></button></footer>
   </section>`
  ledger=root.firstElementChild
  field=root.querySelector('input')
  list=root.querySelector('.rg-list')
  totals=root.querySelector('.rg-total')
  range=root.querySelector('footer span')
  prev=range.previousElementSibling
  next=range.nextElementSibling
  field.value=term
  // Focus the ledger without summoning a touch keyboard on entry.
  field.readOnly=true
  document.body.append(root)
  root.showModal()
  field.blur();field.readOnly=false
  layout()
  listen(window,'keydown',key,true)
  listen(window,'resize',layout)
  listen(window.visualViewport,'resize',layout)
  listen(root,'cancel',e=>{e.preventDefault();close()})
  listen(field,'input',query)
  listen(root,'pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||e.target===field)return
   e.preventDefault()
   down={x:e.clientX,y:e.clientY,target:e.target.closest('button'),outside:!ledger.contains(e.target)}
   root.setPointerCapture(e.pointerId)
  })
  listen(root,'pointercancel',()=>{down=null})
  listen(root,'pointerup',e=>{
   if(!e.isPrimary||!down)return
   e.stopPropagation()
   const {x,y,target,outside}=down;down=null
   const dx=e.clientX-x,dy=e.clientY-y
   if(outside||dy>65&&dy>Math.abs(dx)){close();return}
   if(Math.abs(dx)>30&&Math.abs(dx)>Math.abs(dy)){turn(dx<0?1:-1);return}
   if(Math.hypot(dx,dy)>20)return
   if(target){activate(target);return}
   const b=ledger.getBoundingClientRect()
   if(y>b.bottom-52)turn(x>b.left+b.width/2?1:-1)
   else if(y<b.top+100){field.focus({preventScroll:true});field.select()}
  })
  // Native keyboard and assistive-technology activation has no pointerup.
  function activate(target){
   if(target===prev)turn(-1)
   else if(target===next)turn(1)
   else if(target?.dataset.id)pick(Number(target.dataset.id))
  }
  listen(root,'click',e=>{if(e.detail===0)activate(e.target.closest('button'))})
 }
 return {open,close,get active(){return !!root}}
}
