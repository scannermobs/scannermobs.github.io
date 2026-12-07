import * as T from './vendor/three/three.module.min.js'

import {printedPages, printPage} from './cafe-pages.js'

export function createCafe(host, menu) {
  const renderer = new T.WebGLRenderer({antialias:true, powerPreference:'low-power'})
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  host.append(renderer.domElement)
  const scene = new T.Scene()
  scene.background = new T.Color(0xdbd3bb)
  const camera = new T.PerspectiveCamera(43, 1, .1, 80)
  const box = new T.BoxGeometry()
  const surfaces = new Map()
  const centre = new T.Vector3(-2.0,2.65,-4.52)
  let active = 'menu'
  let returnFocus = false
  let progress = 0, start = 0, goal = 0, since = 0
  function focusMenu(on, immediate=false) {
    returnFocus = !on && !immediate && !!goal
    links.hidden = !on || active === "menu"
    start = progress
    goal = Number(on)
    since = performance.now()
    if (immediate || matchMedia('(prefers-reduced-motion: reduce)').matches) progress = start = goal
    for(const [key,button] of Object.entries(targets)){
      const reading=on && active===key
      button.setAttribute('aria-pressed',String(reading))
      button.setAttribute('aria-label',reading?'Step back':button.dataset.hint)
    }
    draw()
  }
  menu.onclick = () => select("menu")
  const canvas = renderer.domElement
  const orbitCentre = new T.Vector3(-.1,1.75,-3.1)
  const orbit = new T.Spherical()
  const orbitOffset = new T.Vector3()
  let yaw = 0, pitch = 0
  let drag
  canvas.addEventListener('pointerdown',event => {
    if (goal || progress || drag || event.button !== 0) return
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,yaw,pitch}
    canvas.setPointerCapture(event.pointerId)
    canvas.classList.add('is-grabbing')
  })
  canvas.addEventListener('pointermove',event => {
    if (event.pointerId !== drag?.id) return
    yaw = T.MathUtils.clamp(drag.yaw-(event.clientX-drag.x)*.0009,-.11,.11)
    pitch = T.MathUtils.clamp(drag.pitch-(event.clientY-drag.y)*.0009,-.06,.06)
    draw()
  })
  canvas.addEventListener('lostpointercapture',() => {
    drag = undefined
    canvas.classList.remove('is-grabbing')
  })
  let frame = 0
  function draw() {
    if (frame || !host.clientHeight) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const w = host.clientWidth, h = host.clientHeight
      if (!h || !w) return
      if (renderer.domElement.clientWidth !== w || renderer.domElement.width !== Math.floor(w*renderer.getPixelRatio()) || renderer.domElement.height !== Math.floor(h*renderer.getPixelRatio())) renderer.setSize(w,h,false)
      camera.aspect = w / h
      const t = Math.min(1,(performance.now()-since)/950)
      progress = start + (goal-start)*t*t*(3-2*t)
      camera.position.set(.45,2.45,Math.max(4,7.4/camera.aspect-3.1))
      orbit.setFromVector3(orbitOffset.copy(camera.position).sub(orbitCentre))
      orbit.theta += yaw
      orbit.phi += pitch
      camera.position.copy(orbitOffset.setFromSpherical(orbit).add(orbitCentre))
      const bookProgress = active==='book' ? progress : 0
      const opening = T.MathUtils.smoothstep(bookProgress,.38,1)
      volume.position.set(1.85,1.55+bookProgress*.19,-3.94+bookProgress*1.1)
      volume.rotation.y=(1-bookProgress)*Math.PI/2
      cover.rotation.y=-Math.PI*opening
      const subject = active==='menu' ? centre : active==='leaflet' ? leaflet.position : new T.Vector3(2.07,1.74,-2.82)
      const distance = active==='menu' ? Math.max(2.65,2/camera.aspect) : Math.max(1.16,.86/camera.aspect)
      camera.position.lerp(subject.clone().add(active==='leaflet'?new T.Vector3(0,distance*.98,distance*.2):new T.Vector3(0,.025,distance)),progress)
      camera.lookAt(orbitOffset.copy(orbitCentre).lerp(subject,progress))
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      for(const [key,button,point,width,height] of [
        ['menu',menu,centre,1.44,1.77],
        ['book',bookButton,new T.Vector3(2.02,1.56,-3.88),1.26,.78],
        ['leaflet',leafButton,leaflet.position,.54,.68]
      ]) {
        button.hidden=(progress>.01 || goal===1) && key!==active
        if(button.hidden) continue
        if(goal && key===active){
          Object.assign(button.style,{left:'0',top:'0',width:'100%',height:'100%'})
          continue
        }
        if(key==='leaflet'){
          const corners=[-.27,.27].flatMap(x=>[-.34,.34].map(y=>leaflet.localToWorld(new T.Vector3(x,y,0)).project(camera)))
          const xs=corners.map(p=>(1+p.x)*w/2),ys=corners.map(p=>(1-p.y)*h/2)
          Object.assign(button.style,{left:Math.min(...xs)+'px',top:Math.min(...ys)+'px',width:(Math.max(...xs)-Math.min(...xs))+'px',height:Math.max(24,Math.max(...ys)-Math.min(...ys))+'px'})
          continue
        }
        const low=point.clone().add(new T.Vector3(-width/2,-height/2,0)).project(camera)
        const high=point.clone().add(new T.Vector3(width/2,height/2,0)).project(camera)
        Object.assign(button.style,{left:(1+low.x)*w/2+'px',top:(1-high.y)*h/2+'px',width:(high.x-low.x)*w/2+'px',height:(high.y-low.y)*h/2+'px'})
      }
      if (returnFocus && progress===0) {
        returnFocus=false
        const button=active==='book'?bookButton:active==='leaflet'?leafButton:menu
        button.focus({preventScroll:true})
      }
      if (progress !== goal && t<1) draw()
    })
  }
  function material(colour) {
    if (typeof colour !== 'string') return colour
    if (!surfaces.has(colour)) surfaces.set(colour,new T.MeshStandardMaterial({color:colour, roughness:.78}))
    return surfaces.get(colour)
  }
  function mesh(shape, colour, x,y,z, key) {
    const item = new T.Mesh(shape,material(colour))
    item.position.set(x,y,z)
    item.castShadow = item.receiveShadow = true
    scene.add(item)
    return item
  }
  function slab(x,y,z,w,h,d,colour,key) {
    const item = mesh(box,colour,x,y,z,key)
    item.scale.set(w,h,d)
    return item
  }
  function round(x,y,z,top,base,h,colour,key) {
    return mesh(new T.CylinderGeometry(top,base,h,48),colour,x,y,z,key)
  }
  function canvasMap(width,height,paint) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    paint(canvas.getContext('2d'))
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy())
    return map
  }
  let seed = 29
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  const timber = new T.MeshStandardMaterial({map:canvasMap(512,128,ctx => {
    ctx.fillStyle = '#a57751'
    ctx.fillRect(0,0,512,128)
    for (let i=0;i<900;i++) {
      const y=random()*128, x=random()*512
      ctx.strokeStyle = random()>.45 ? 'rgba(59,31,14,.13)' : 'rgba(248,211,151,.15)'
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.quadraticCurveTo(x+40,y+random()*2,x+90+random()*170,y)
      ctx.stroke()
    }
  }),roughness:.57})
  const cream='#e9ddc5', linen='#8a8176', dark='#39372e', brass='#b99558'
  slab(0,-.12,1,24,.24,18,'#96989a')
  // Fine joints divide the limestone floor into large slabs.
  for(let i=-8;i<=8;i+=2) {
    slab(i,.001,1,.012,.003,17,'#a79883')
    slab(0,.001,i,22,.003,.012,'#a79883')
  }
  const plasterMap=canvasMap(512,512,ctx=>{
    ctx.fillStyle='#b6b8b6'
    ctx.fillRect(0,0,512,512)
    for(let i=0;i<26000;i++){
      ctx.fillStyle=random()>.5?'rgba(109,90,69,.1)':'rgba(255,249,233,.22)'
      ctx.fillRect(random()*512,random()*512,2,2)
    }
  })
  plasterMap.wrapS=plasterMap.wrapT=T.RepeatWrapping
  plasterMap.repeat.set(6,2)
  slab(0,3,-4.9,8,6.1,.25,new T.MeshStandardMaterial({map:plasterMap,bumpMap:plasterMap,bumpScale:.025}))
  const shadeMap=canvasMap(128,128,ctx=>{
    const fade=ctx.createRadialGradient(64,64,2,64,64,64)
    fade.addColorStop(0,'rgba(40,25,14,.45)')
    fade.addColorStop(.6,'rgba(48,31,19,.19)')
    fade.addColorStop(1,'rgba(48,31,19,0)')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,128,128)
  })
  function contactShade(x,z,w,d){
    const shadow=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false}),x,.008,z)
    shadow.rotation.x=-Math.PI/2
    shadow.castShadow=shadow.receiveShadow=false
  }
  contactShade(-2.55,-2.9,3.5,1.9)
  contactShade(.87,-3.78,5.4,2.6)

  slab(3.4,3,0,.2,6,10,cream)
  slab(0,.13,-4.65,16,.24,.1,timber)
  // Tall windows and deep reveals cast shadows across the counter.
  for(let z=-4.6;z<6;z+=1.7) slab(-3.9,2.7,z,.2,5.4,.09,dark)
  for(const y of [.55,3.8,5.3]) slab(-3.9,y,.3,.23,.1,11,dark)
  slab(-3.95,.28,.3,.32,.56,11,cream)
  const sky = new T.MeshBasicMaterial({color:0xffedcc})
  slab(-4.1,2.9,0,.04,5.2,12,sky).castShadow=false
  function framed(x,y,w,h,map,key) {
    slab(x,y,-4.66,w+.12,h+.12,.12,timber,key)
    slab(x,y,-4.57,w,h,.08,'#f7f1de',key)
    const face = mesh(new T.PlaneGeometry(w-.16,h-.16),new T.MeshStandardMaterial({map}),x,y,-4.52,key)
    face.castShadow=false
  }
  function art(file) {
    const map=new T.TextureLoader().load(file,draw)
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  framed(.58,3.18,1.55,1.18,art('connection.webp'),'prints')
  const drinks=[['Espresso','2.80'],['Long black','3.20'],['Flat white','3.60'],['Filter of the day','3.80'],['Loose-leaf tea','3.00']]
  const details=[document.querySelector('.strip span').textContent,document.querySelector('#rates h2').textContent.trim(),document.querySelector('#rates p').textContent]
  menu.setAttribute('aria-description',[...drinks.map(([name,price])=>name+' § '+price),...details].join('. '))
  const sign=canvasMap(1024,1280,ctx=>{
    ctx.fillStyle='#ede2c7'
    ctx.fillRect(0,0,1024,1280)
    ctx.fillStyle='#2d4037'
    ctx.font='28px sans-serif'
    ctx.fillText('S T U D I O   C A F É',72,102)
    ctx.fillRect(72,150,880,2)
    ctx.font='27px sans-serif'
    ctx.fillText('COFFEE & TEA',72,278)
    drinks.forEach(([name,price],i)=>{
      ctx.font='40px Georgia'
      ctx.fillText(name,72,366+i*82)
      ctx.textAlign='right'
      ctx.fillText('§ '+price,952,366+i*82)
      ctx.textAlign='left'
    })
    ctx.fillRect(72,807,880,2)
    ctx.font='26px sans-serif'
    ctx.fillText('FROM THE DESIGN STUDIO',72,901)
    ctx.font='34px Georgia'
    details.forEach((line,i)=>ctx.fillText(line,72,982+i*63,880))
  })
  framed(-2,2.65,1.35,1.65,sign,'menu')
  // Fluted oak counter with a limestone lip and recessed plinth.
  // Mineral flecks and overlapping facets distinguish split stone from the smooth wall.
  const stoneMap=canvasMap(512,512,ctx=>{
    ctx.fillStyle='#848789'
    ctx.fillRect(0,0,512,512)
    for(let i=0;i<28000;i++){
      const x=random()*512,y=random()*512,r=(i<200?20:2)*random()+.5
      ctx.fillStyle=random()<.5?'rgba(33,36,38,.19)':'rgba(232,227,213,.24)'
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+r,y-r*.8)
      ctx.lineTo(x+r*.5,y+r*.6)
      ctx.fill()
    }
  })
  const basalt = new T.MeshStandardMaterial({map:stoneMap,bumpMap:stoneMap,bumpScale:.019,roughness:.97})
  slab(0,5.72,-.4,7.7,.22,9,basalt)

  for(let i=0;i<5;i++) slab(-3.53+i*.49,.59,-2.9,.48,1.15,1.05,basalt)
  slab(-2.55,1.19,-2.9,2.56,.09,1.15,timber)
  slab(.1,4.38,-4.36,7.2,.3,.45,timber)
  slab(2.98,2.2,-4.46,.26,4.4,.32,timber)
  // Espresso machine, drip tray, front panel and cup stacks.
  slab(-3.04,1.62,-2.98,1.12,.55,.58,linen,'menu')
  slab(-3.04,1.35,-2.62,1.12,.07,.32,dark,'menu')
  slab(-3.04,1.78,-2.68,1.12,.16,.09,brass,'menu')
  function cup(x,y,z,key) {
    round(x,y+.012,z,.147,.139,.025,cream,key)
    round(x,y+.075,z,.095,.067,.12,cream,key)
    round(x,y+.137,z,.082,.082,.005,'#513323',key)
    mesh(new T.TorusGeometry(.042,.012,8,16),cream,x+.099,y+.083,z,key)
  }
  cup(-3.24,1.39,-2.62,'menu')
  cup(-2.86,1.39,-2.62,'menu')
  cup(-2.2,1.25,-2.8,'menu')
  // Built-in bookcase with staggered cloth-bound volumes.
  for(const x of [1.38,2.73]) slab(x,1.55,-4.24,.06,.88,.73,timber)
  for(const y of [1.12,2]) slab(2.055,y,-4.24,1.41,.055,.73,timber)
  for(let i=0;i<5;i++) {
    const x=2.03+i*.12
    const height=.49+random()*.18
    slab(x,1.15+height/2,-4.18,.098,height,.46,['#88766b','#484854','#c6b797'][i%3])
    slab(x,1.26,-3.944,.077,.012,.01,cream)
  }
  function stool(x,z) {
    round(x,.54,z,.36,.34,.12,timber)
    for(const dx of [-.21,.21]) for(const dz of [-.18,.18]) round(x+dx,.25,z+dz,.034,.044,.5,timber)
  }
  function table(x,z,key) {
    contactShade(x,z,2.5,1.8)
    round(x,.035,z,.39,.43,.07,dark,key)
    round(x,.48,z,.07,.09,.9,dark,key)
    round(x,.98,z,.82,.8,.09,timber,key)
    cup(x-.32,1.03,z+.08,key)
    stool(x-.88,z+.44)
    stool(x+.85,z-.18)
  }
  table(.32,-1.35)
  const leafPages=printedPages([
    ['Ben Crossman','.hero p,.strip span'],
    ['Working together','#rates h2,#rates p'],
    ['Get in touch','#contact p,#contact a,footer a[href^="https"]']
  ])
  const bookPages=printedPages([
    ...Array.from(document.querySelectorAll('#services article'),(article,i)=>[article.querySelector('h3').textContent,'#services article:nth-child('+(i+1)+') p']),
    ['My approach','#approach > div p'],
    ['Design prototypes','.prototype-service p'],
    ['iOS development','#ios p'],
    ['Support & privacy','#privacy p']
  ])
  const leaflet=mesh(new T.PlaneGeometry(.54,.68),new T.MeshBasicMaterial(),.55,1.029,-1.32)
  leaflet.rotation.order='YXZ'
  leaflet.rotation.set(-Math.PI/2,-.22,0)
  const volume=new T.Group(), cover=new T.Group()
  scene.add(volume)
  volume.add(cover)
  function bookPart(parent,geometry,surface,x,z) {
    const part=new T.Mesh(geometry,surface)
    part.position.set(x,0,z)
    parent.add(part)
    return part
  }
  bookPart(volume,new T.BoxGeometry(.54,.69,.055),material('#ddd1b8'),.27,0)
  const bookPage=bookPart(volume,new T.PlaneGeometry(.53,.67),new T.MeshBasicMaterial(),.27,.031)
  bookPart(cover,new T.BoxGeometry(.55,.71,.022),material('#744631'),.275,.051)
  const endpaper=canvasMap(512,640,ctx=>{
    ctx.fillStyle='#9a694c'
    ctx.fillRect(0,0,512,640)
    ctx.fillStyle='#fff0d3'
    ctx.font='italic 56px Georgia'
    ctx.fillText('Studio notes',45,310,420)
  })
  const lining=bookPart(cover,new T.PlaneGeometry(.52,.68),new T.MeshBasicMaterial({map:endpaper}),.275,.038)
  lining.rotation.y=Math.PI
  const roomElement=host.parentElement
  function target(key,label) {
    const button=document.createElement('button')
    button.className='cafe-target'
    button.hidden=true
    button.dataset.hint=label
    button.setAttribute('aria-label',label)
    button.onclick=()=>select(key)
    roomElement.append(button)
    return button
  }
  menu.classList.add('cafe-target')
  menu.dataset.hint='Read menu'
  const bookButton=target('book','Open book'), leafButton=target('leaflet','Read leaflet')
  const targets={menu,book:bookButton,leaflet:leafButton}
  const links=document.createElement('div')
  links.className='reading-links'
  links.hidden=true
  roomElement.append(links)
  links.innerHTML='<a hidden>Email</a><a hidden>LinkedIn</a>'
  const [link,linkedin]=links.children
  let pageIndex=0
  function showPage(key,index) {
    const pages=key==='book'?bookPages:leafPages
    const page=pages[index]
    const surface=(key==='book'?bookPage:leaflet).material
    surface.map?.dispose()
    surface.map=canvasMap(1024,1280,ctx=>printPage(ctx,page,index,pages.length,key==='book'?'STUDIO NOTES':'BEN CROSSMAN  /  STUDIO'))
    surface.needsUpdate=true
    const button=key==='book'?bookButton:leafButton
    button.setAttribute('aria-description',page.title+'. '+page.lines.join(' '))
    const contact=page.title==='Get in touch'||page.title==='Support & privacy'
    link.hidden=!contact
    link.href=document.querySelector('#contact .email').href
    link.textContent='Email'
    linkedin.hidden=page.title!=='Get in touch'
    linkedin.href=document.querySelector('footer a[href^="https"]').href
    draw()
  }
  function turnPage(step){
    if(!goal || active==='menu') return
    const count=active==='book'?bookPages.length:leafPages.length
    const index=T.MathUtils.clamp(pageIndex+step,0,count-1)
    if(index!==pageIndex) showPage(active,pageIndex=index)
  }
  let wheelTime=0
  roomElement.addEventListener('wheel',event=>{
    if(!goal || active==='menu' || Math.abs(event.deltaY)<1) return
    const now=performance.now()
    if(now-wheelTime>200) turnPage(Math.sign(event.deltaY))
    wheelTime=now
  },{passive:true})
  roomElement.addEventListener('keydown',event=>{
    if(!goal || active==='menu') return
    if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault()
      turnPage(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)
    }
  })
  for(const button of [bookButton,leafButton]){
    let origin,swiped=false
    button.onpointerdown=event=>{origin=[event.clientX,event.clientY];swiped=false}
    button.onpointerup=event=>{
      if(!origin || !goal) return
      const dx=event.clientX-origin[0],dy=event.clientY-origin[1]
      const delta=Math.abs(dx)>Math.abs(dy)?dx:dy
      if(Math.abs(delta)>36){swiped=true;turnPage(-Math.sign(delta))}
      origin=null
    }
    button.addEventListener('click',event=>{
      if(swiped && event.detail){event.stopImmediatePropagation();swiped=false}
    },true)
  }
  function select(key) {
    if(goal){focusMenu(false);return}
    active=key
    if(key!=='menu') {pageIndex=0;showPage(key,0)}
    focusMenu(true)
    targets[key].focus()
  }
  showPage('book',0)
  showPage('leaflet',0)
  // Olive branches in a thrown stoneware vase soften the counter silhouette.
  const vase=mesh(new T.LatheGeometry([[.09,0],[.14,.03],[.17,.2],[.15,.29],[.08,.38],[.071,.46],[.057,.46],[.057,.4]].map(([r,h])=>new T.Vector2(r,h)),48),'#b68160',-1.58,1.25,-3.04,'menu')
  const leafShape=new T.SphereGeometry(1,8,6)
  for(let i=0;i<7;i++) {
    const start=vase.position.clone().add(new T.Vector3(0,.4,0))
    const end=start.clone().add(new T.Vector3((random()-.5)*.62,.36+random()*.42,(random()-.5)*.48))
    const growth=end.clone().sub(start)
    const stem=round(0,0,0,.005,.011,growth.length(),'#68583a','menu')
    stem.position.copy(start).lerp(end,.5)
    stem.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),growth.normalize())
    for(let j=2;j<10;j++){
      const point=start.clone().lerp(end,j/10)
      const side=j%2?1:-1
      const leaf=mesh(leafShape,j%3?'#566246':'#808760',point.x+side*.034,point.y,point.z,'menu')
      leaf.scale.set(.073,.021,.027)
      leaf.rotation.set(random(),random(),side*.48)
    }
  }
  // A low upholstered banquette sits beneath the gallery.
  slab(-.02,.32,-3.78,2.1,.58,.94,timber)
  slab(-.02,.65,-3.72,2.12,.18,.98,linen)
  slab(-.02,1,-4.14,2.12,.65,.14,linen)
  function pendant(x,z,bottom) {
    round(x,(bottom+5.9)/2,z,.014,.014,5.9-bottom,dark)
    const shade=mesh(new T.LatheGeometry([new T.Vector2(.03,.35),new T.Vector2(.09,.28),new T.Vector2(.19,.21),new T.Vector2(.36,.04),new T.Vector2(.38,0)],48),linen,x,bottom,z)
    shade.material.side=T.DoubleSide
    round(x,bottom,z,.37,.37,.014,new T.MeshBasicMaterial({color:0xffe5af}))
  }
  pendant(-3.24,-1.93,3.6)
  
  pendant(.75,-1.45,3.82)
  for (const x of [-3.24,-2.51]) {
    const pool=new T.SpotLight(0xffcf91,28,8,.78,.85)
    pool.position.set(x,3.52,-1.93)
    pool.target.position.set(x,1,-2.55)
    scene.add(pool,pool.target)
  }
  scene.add(new T.HemisphereLight(0xe5edf7,0x948778,1.6))
  const sun=new T.DirectionalLight(0xffe5ca,2.5)
  sun.position.set(-6,6.2,3.8)
  sun.target.position.set(.6,.4,-3.8)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:7,bottom:-7,near:.2,far:25})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.018
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  sun.shadow.radius=4
  sun.shadow.blurSamples=6
  scene.add(sun,sun.target)
  new ResizeObserver(draw).observe(host)
  focusMenu(false,true)
  return {draw,focusMenu,isReading:()=>Boolean(goal)}
}
