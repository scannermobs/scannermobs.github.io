// Set the type against the same measure used to paginate the printed objects.
export function printedPages(sections) {
  const ctx = document.createElement('canvas').getContext('2d')
  const pages = []
  ctx.font = '42px Georgia'
  for (const [title, selector] of sections) {
    let lines = []
    function finish() {
      if (lines.length) pages.push({title, lines})
      lines = []
    }
    for (const node of document.querySelectorAll(selector)) {
      let line = ''
      for (const word of node.textContent.trim().split(/\s+/)) {
        const next = line ? line+' '+word : word
        if (line && ctx.measureText(next).width > 880) {
          lines.push(line)
          if (lines.length === 15) finish()
          line = word
        } else line = next
      }
      lines.push(line)
      if (lines.length >= 14) finish()
      else lines.push('')
    }
    finish()
  }
  return pages
}

export function printPage(ctx, page, number, total, imprint) {
  ctx.fillStyle='#f4ead5'
  ctx.fillRect(0,0,1024,1280)
  ctx.fillStyle='#684e39'
  ctx.font='28px sans-serif'
  ctx.fillText(imprint,66,83)
  ctx.fillStyle='#282723'
  ctx.font='italic 76px Georgia'
  ctx.fillText(page.title,62,212,890)
  ctx.fillRect(66,253,892,2)
  ctx.font='42px Georgia'
  page.lines.forEach((line,i)=>ctx.fillText(line,66,330+i*55,892))
  ctx.font='28px sans-serif'
  ctx.fillText('Swipe, scroll or use arrow keys',66,1152)
  ctx.fillText(String(number+1)+' / '+total,66,1206)
}
