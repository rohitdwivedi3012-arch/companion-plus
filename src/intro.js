// The opening carousel: three banners that open Google Maps, then "Start Your Journey".
// Skip, on every banner, and the end of the last one both lead to the login page.
// Photos, all free to use: gym, StockSnap LNCLN1NE6K (CC0). Scan and pharmacy, Unsplash
// photo-1666214280557-f1b5022eb634 and photo-1642055514517-7b52288890ec (Unsplash licence).
import gym from './photos/gym.webp'
import scan from './photos/scan.webp'
import pharmacy from './photos/pharmacy.webp'
import { JOURNEY, plus } from './art.js'

export const STAY = 2500 // how long each banner stays before the next one
export const STAY_LAST = 5000 // Start Your Journey stays longer, so the figure can finish its hops
// Maps works out where "near me" is. The app never asks for or sees the location.
const near = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q + ' near me')
const BANNERS = [
  ['Locate a Gym', 'See the gyms closest to you.', 'Find a gym near me', near('gym'), gym],
  ['Book a Scan', 'Find a diagnostic centre close by, then call to book.', 'Find a centre near me', near('diagnostic centre'), scan],
  ['Buy Medicines', 'See medical stores around you. Take your prescription along.', 'Find a store near me', near('medical store'), pharmacy],
]
const LAST = BANNERS.length
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6 7-11.5a7 7 0 0 0-14 0C5 15 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>'
const PAUSE = 'M8 5v14M16 5v14', PLAY = 'M8 5l11 7-11 7z'

export function intro(root, done) {
  root.innerHTML = `<section class="intro" aria-roledescription="carousel" aria-label="Welcome">
<div class="intro-top"><b class="brand">${plus()}Companion+</b><button class="skip">Skip</button></div>
<div class="track">${BANNERS.map(([t, s, go, href, img], i) => `<div class="slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${LAST + 1}"><a href="${href}" target="_blank" rel="noopener noreferrer"><img src="${img}" alt="" ${i ? '' : 'fetchpriority="high"'}><span class="say"><strong>${t}</strong><span>${s}</span><span class="go">${PIN}${go}</span></span></a></div>`).join('')}
<div class="slide start" role="group" aria-roledescription="slide" aria-label="${LAST + 1} of ${LAST + 1}">${JOURNEY}<div class="say"><h1>Start Your Journey</h1><p>Know your cycle, check your signs, understand your medicines and walk into every visit prepared.</p><button class="go wide begin">Let’s begin</button></div></div></div>
<div class="dots"><button class="pause" aria-label="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PAUSE}"/></svg></button>${[...BANNERS.map(b => b[0]), 'Start Your Journey'].map((t, i) => `<button class="dot" data-i="${i}" aria-label="${t}"><i><b></b></i></button>`).join('')}</div></section>`
  const $ = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)]
  const box = $('.intro'), slides = all('.slide'), dots = all('.dot'), fills = all('.dot b')
  let at = -1, run = null, held = false, over = false

  const tune = () => { if (run) (held || document.hidden) ? run.pause() : run.play() }
  function show(i) {
    i = Math.max(0, Math.min(LAST, i))
    if (i === at || over) return
    at = i; run?.cancel(); run = null
    box.style.setProperty('--at', i)
    box.classList.toggle('end', i === LAST)
    slides.forEach((s, k) => { s.inert = k !== i; s.classList.toggle('on', k === i) })
    dots.forEach((d, k) => { d.toggleAttribute('aria-current', k === i); d.classList.toggle('past', k < i) })
    // The filling bar is the timer, so what you see is always what is left.
    run = fills[i].animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: i === LAST ? STAY_LAST : STAY, fill: 'forwards' })
    run.onfinish = () => i === LAST ? end() : show(i + 1)
    tune()
  }
  const end = () => { if (over) return; over = true; run?.cancel(); document.removeEventListener('visibilitychange', tune); done() }

  $('.skip').onclick = end
  $('.begin').onclick = end
  dots.forEach(d => d.onclick = () => show(+d.dataset.i))
  $('.pause').onclick = e => {
    held = !held; tune()
    e.currentTarget.setAttribute('aria-label', held ? 'Play' : 'Pause')
    e.currentTarget.querySelector('path').setAttribute('d', held ? PLAY : PAUSE)
  }
  document.addEventListener('visibilitychange', tune)
  // Swipe. A swipe must not also count as a tap on the banner's link.
  let x0 = null, swiped = false
  box.addEventListener('pointerdown', e => { x0 = e.clientX; swiped = false })
  box.addEventListener('pointerup', e => {
    if (x0 == null) return
    const dx = e.clientX - x0; x0 = null
    if (Math.abs(dx) > 45) { swiped = true; show(at + (dx < 0 ? 1 : -1)) }
  })
  box.addEventListener('pointercancel', () => x0 = null)
  box.addEventListener('dragstart', e => e.preventDefault())
  box.addEventListener('click', e => { if (swiped && e.target.closest('a')) e.preventDefault(); swiped = false }, true)
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1) })

  // Start the clock once the first photo can be seen, but never wait long for it.
  const begin = () => at < 0 && show(0), painted = () => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(begin)))
  box.style.setProperty('--at', 0); slides[0].classList.add('on')
  $('img').decode().then(painted, painted); setTimeout(begin, 2500)
}
