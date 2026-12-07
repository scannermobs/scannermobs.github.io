const disc = document.querySelector('.cursor-disc')
const cursorMedia = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)')
const root = document.documentElement

function hideDisc() {
  root.classList.remove('has-disc-cursor')
  disc.hidden = true
  delete disc.dataset.pressed
}

window.addEventListener('pointermove', event => {
  if (!cursorMedia.matches || event.pointerType !== 'mouse') {
    hideDisc()
    return
  }

  const target = event.target
  const link = target.closest('a[href]')
  if (target.closest('select, input, textarea, [contenteditable]')) {
    hideDisc()
    return
  }

  disc.style.transform = 'translate3d(' + event.clientX + 'px,' + event.clientY + 'px,0)'
  disc.dataset.link = Boolean(link)
  disc.hidden = false
  root.classList.add('has-disc-cursor')
}, { passive: true })

window.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && !disc.hidden) disc.dataset.pressed = 'true'
})
window.addEventListener('pointerup', () => delete disc.dataset.pressed)
window.addEventListener('pointercancel', hideDisc)
window.addEventListener('blur', hideDisc)
root.addEventListener('pointerleave', hideDisc)
cursorMedia.addEventListener('change', hideDisc)
