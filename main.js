const bar = document.querySelector('header')
const menu = bar.querySelector('button')
function toggle(open) {
  bar.classList.toggle('open',open)
  menu.textContent = open ? 'Close ×' : 'Menu +'
  menu.setAttribute('aria-expanded',open)
}
menu.onclick = () => toggle(!bar.classList.contains('open'))
document.addEventListener('click',e=>{if(e.target!==menu) toggle(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape') toggle(false)})
const hero = document.querySelector('#home')
const motion = matchMedia('(prefers-reduced-motion: no-preference)')
let headerLimit=0
function measureHeader(){
  headerLimit=hero ? hero.offsetHeight-60 : -1
  updateBar()
}
function updateBar(){
  const light=scrollY>headerLimit
  if(bar.classList.contains('light')!==light) bar.classList.toggle('light',light)
}
addEventListener('scroll',updateBar,{passive:true})
addEventListener('resize',measureHeader)
measureHeader()

// Ease wheel input using elapsed time, independent of the display refresh rate.
// Native scroll positions keep anchor links, sticky UI and browser history intact.
let frame=0, target=0, previous=0, lastWrite=0
function stopWheel(){
  cancelAnimationFrame(frame)
  frame=0
}
function advance(now){
  const dt=Math.min(64,Math.max(1,now-previous))
  previous=now
  const current=scrollY
  if(Math.abs(current-lastWrite)>2) return stopWheel()
  const remaining=target-current
  const done=Math.abs(remaining)<2
  const step=Math.max(1,Math.abs(remaining)*(1-Math.exp(-dt/103)))
  const next=done ? target : current+Math.sign(remaining)*step
  window.scrollTo({top:next,behavior:'instant'})
  lastWrite=scrollY
  frame=done || lastWrite===current ? 0 : requestAnimationFrame(advance)
}
function wheel(event){
  if(!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey ||
     event.shiftKey || !event.deltaY || Math.abs(event.deltaX)>Math.abs(event.deltaY) ||
     bar.classList.contains('open')) return stopWheel()
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1)
  const here=scrollY
  const limit=document.documentElement.scrollHeight-innerHeight
  if(limit<=0) return
  if(!frame || Math.sign(target-here)!==Math.sign(delta)) target=here
  target=Math.max(0,Math.min(limit,target+delta))
  if(target===here) return stopWheel()
  event.preventDefault()
  if(frame) return
  lastWrite=here
  previous=performance.now()-12
  frame=requestAnimationFrame(advance)
}
function configureWheel(){
  stopWheel()
  removeEventListener('wheel',wheel)
  if(motion.matches) addEventListener('wheel',wheel,{passive:false})
}
for(const type of ['pointerdown','touchstart','keydown','hashchange','resize','pagehide','blur']){
  addEventListener(type,stopWheel,{passive:true})
}
motion.addEventListener('change',configureWheel)
configureWheel()

// Keep the hit area fixed while the inner circle follows the pointer.
for(const link of document.querySelectorAll('.actions a')){
  const circle = link.querySelector('span')
  link.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch' || !motion.matches) return
    const box=link.getBoundingClientRect()
    const x=(event.clientX-box.left-box.width/2)*.25
    const y=(event.clientY-box.top-box.height/2)*.25
    circle.style.transform='translate('+x+'px,'+y+'px)'
  })
  for(const type of ['pointerleave','pointercancel','blur']){
    link.addEventListener(type,()=>circle.style.removeProperty('transform'))
  }
}

if(motion.matches && 'IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting) continue
      entry.target.classList.add('arrive')
      observer.unobserve(entry.target)
    }
  })
  document.querySelectorAll('article,.row,.sheet').forEach(item=>observer.observe(item))
}

// Drive each word from the paragraph's position so upward scrolling reverses it.
const intro = document.querySelector('#intro .lead')
if(intro){
  const words=intro.textContent.trim().split(/\s+/).map(text=>{
    const span=document.createElement('span')
    span.textContent=text
    return span
  })
  intro.replaceChildren(...words.flatMap((word,i)=>i?[' ',word]:[word]))
  let queued=false, lastCursor=-1
  function reveal(){
    queued=false
    const top=intro.getBoundingClientRect().top / innerHeight
    const end=words.length+2
    const cursor=motion.matches ? Math.max(0,Math.min(end,(.92-top)/.55*end)) : end
    if(lastCursor===cursor) return
    lastCursor=cursor
    words.forEach((word,i)=>{
      const amount=Math.min(1,Math.max(0,(cursor-i)/3))
      const opacity=.16+.84*amount
      if(Number(word.style.opacity)!==opacity) word.style.opacity=opacity
    })
  }
  function schedule(){
    if(!queued) requestAnimationFrame(reveal)
    queued=true
  }
  for(const event of ['scroll','resize','pageshow']) addEventListener(event,schedule,{passive:true})
  motion.addEventListener('change',schedule)
  reveal()
}

const filters=document.querySelector('.filters')
if(filters){
  const projects=[...document.querySelectorAll('#projects article')]
  const buttons=[...filters.querySelectorAll('button')]
  filters.hidden=false
  buttons.forEach((button,i)=>{
    const matches=project=>!i || project.classList.contains('featured')
    button.textContent=(i?'Live demos':'All projects')+' ('+projects.filter(matches).length+')'
    button.onclick=()=>{
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      projects.forEach(project=>project.hidden=!matches(project))
    }
  })
}

for(const gallery of document.querySelectorAll('.gallery')){
  const track=gallery.querySelector('.slides')
  const pager=gallery.querySelector('.pager')
  const [prev,next]=pager.querySelectorAll('button')
  const count=track.children.length
  const label=pager.querySelector('output')
  let current=0
  pager.hidden=false
  function update(index){
    current=index
    prev.disabled=index===0
    next.disabled=index===count-1
    label.value=(index+1)+' / '+count
  }
  function move(step){
    update(Math.max(0,Math.min(count-1,current+step)))
    track.scrollTo({left:current*track.clientWidth,behavior:motion.matches?'smooth':'instant'})
  }
  prev.onclick=()=>move(-1)
  next.onclick=()=>move(1)
  function syncSlide(){
    if(!track.clientWidth) return
    const index=Math.round(track.scrollLeft/track.clientWidth)
    if(index!==current && index>=0 && index<count) update(index)
  }
  let settle
  track.addEventListener('scroll',()=>{
    clearTimeout(settle)
    settle=setTimeout(syncSlide,120)
  },{passive:true})
  new ResizeObserver(()=>{
    clearTimeout(settle)
    if(track.clientWidth) track.scrollTo({left:current*track.clientWidth,behavior:'instant'})
  }).observe(track)
  gallery.addEventListener('keydown',event=>{
    if(!['ArrowRight','ArrowLeft'].includes(event.key)) return
    event.preventDefault()
    move(event.key==='ArrowRight'?1:-1)
    if(track.contains(event.target)) track.children[current].focus({preventScroll:true})
  })
}

