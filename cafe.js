const room = document.querySelector('#cafe-room')
const controls = document.querySelector('#view-switch')
const menu = document.querySelector('#menu-target')
const status = document.querySelector('#room-status')
const background = document.querySelectorAll('body > header, body > main, body > footer, body > .skip')
let loading
let scene
function visibility() {
  controls.hidden = room.hidden && scrollY < Math.min(260,innerHeight*.35)
}
function setView(cafe) {
  room.hidden = !cafe
  background.forEach(node => { node.inert = cafe })
  for (const button of controls.children) button.setAttribute('aria-pressed', String((button.dataset.view === 'cafe') === cafe))
  visibility()
  if (!cafe) {
    scene?.focusMenu(false,true)
    return
  }
  status.textContent = scene ? '' : 'Opening café…'
  loading ??= import('./cafe-scene.js').then(module => module.createCafe(document.querySelector('#room-world'),menu))
  loading.then(result => {
    scene = result
    status.textContent = ''
    scene.draw()
  }).catch(() => { status.textContent = 'The room could not open. Select Standard to read the portfolio.' })
}
controls.onclick = event => {
  if (event.target.dataset.view) setView(event.target.dataset.view === 'cafe')
}
document.addEventListener('keydown',event => {
  if (!room.hidden && event.key === 'Escape') {
    if (scene?.isReading()) scene.focusMenu(false)
    else { setView(false); controls.firstElementChild.focus() }
  }
})
window.addEventListener('scroll',visibility,{passive:true})
visibility()
