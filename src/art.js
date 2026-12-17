// Isometric drawings. x runs down-right, y runs down-left, z runs up. Draw back to front.
const at = (x, y, z = 0) => [(x - y) * .866, (x + y) * .5 - z]
const n = v => Math.round(v * 10) / 10

// Each material is [top, left side, right side].
export const M = {
  slab: ['var(--slab1)', 'var(--slab2)', 'var(--slab3)'],
  white: ['#ffffff', '#dfe9e6', '#c3d5d0'],
  teal: ['#2fa594', '#13806f', '#0b6256'],
  deep: ['#1c5f58', '#12433e', '#0c322e'],
  mint: ['#b4e2d6', '#8bcabb', '#6bb0a0'],
  coral: ['#ff8a73', '#e8604b', '#c74634'],
  sun: ['#ffd166', '#efb036', '#cf8f1c'],
  leaf: ['#7cc98f', '#4fa868', '#38864f'],
  wood: ['#e7b98d', '#cd9564', '#ad764a'],
  water: ['#8fdcec', '#5dbfd6', '#3fa3bd'],
}

M.blush = ['#ffc4b5', '#eda08e', '#d98775']
M.day = ['var(--day1)', 'var(--day2)', 'var(--day3)']

function scene(fn, cls = 'art', pad = 4) {
  let o = '', x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
  const see = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const poly = (pts, fill) => { pts = pts.map(p => at(...p)); pts.forEach(p => see(...p)); return `<path d="M${pts.map(p => p.map(n).join(' ')).join('L')}Z" fill="${fill}" stroke="${fill}" stroke-width="1.6" stroke-linejoin="round"/>` }
  const s = {
    raw: t => { o += t },
    box(x, y, z, w, d, h, m) {
      const t = z + h, X = x + w, Y = y + d
      o += poly([[x, Y, z], [X, Y, z], [X, Y, t], [x, Y, t]], m[1]) + poly([[X, y, z], [X, Y, z], [X, Y, t], [X, y, t]], m[2]) + poly([[x, y, t], [X, y, t], [X, Y, t], [x, Y, t]], m[0])
    },
    cyl(x, y, z, r, h, m) {
      const [cx, b] = at(x, y, z), t = b - h, a = r * 1.2247, e = r * .7071
      see(cx - a, t - e); see(cx + a, b + e)
      o += `<path d="M${n(cx - a)} ${n(t)}V${n(b)}A${n(a)} ${n(e)} 0 0 0 ${n(cx + a)} ${n(b)}V${n(t)}Z" fill="${m[1]}"/><path d="M${n(cx + a * .25)} ${n(t)}V${n(b + e * .97)}A${n(a)} ${n(e)} 0 0 0 ${n(cx + a)} ${n(b)}V${n(t)}Z" fill="${m[2]}"/><ellipse cx="${n(cx)}" cy="${n(t)}" rx="${n(a)}" ry="${n(e)}" fill="${m[0]}"/>`
    },
    ball(x, y, z, r, m) {
      const [cx, cy] = at(x, y, z); see(cx - r, cy - r); see(cx + r, cy + r)
      o += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${r}" fill="${m[1]}"/><circle cx="${n(cx - r * .2)}" cy="${n(cy - r * .24)}" r="${n(r * .72)}" fill="${m[0]}"/>`
    },
    // Flat artwork laid on a surface: 'top', 'left' (faces down-left) or 'right' (faces down-right).
    on(side, x, y, z, body) {
      const [a, b] = at(x, y, z), m = { top: '.866 .5 -.866 .5', left: '.866 .5 0 1', right: '.866 -.5 0 1' }[side]
      o += `<g transform="matrix(${m} ${n(a)} ${n(b)})">${body}</g>`
    },
    // A flat shape given thickness: up for 'top', towards the viewer for 'left'.
    solid(side, x, y, z, d, depth, m, r = 40) {
      for (let i = 0; i < depth; i++) side === 'top' ? s.on(side, x, y, z + i, `<path d="${d}" fill="${m[1]}" stroke="${m[1]}"/>`) : s.on(side, x, y + i, z, `<path d="${d}" fill="${m[2]}" stroke="${m[2]}"/>`)
      side === 'top' ? s.on(side, x, y, z + depth, `<path d="${d}" fill="${m[0]}" stroke="${m[0]}"/>`) : s.on(side, x, y + depth, z, `<path d="${d}" fill="${m[0]}" stroke="${m[0]}"/>`)
      const [a, b] = at(x, y, z); see(a - r, b - r); see(a + r, b + r)
    },
    plant(x, y, z, k = 1) {
      s.cyl(x, y, z, 8 * k, 13 * k, M.white)
      const [a, b] = at(x, y, z + 13 * k)
      see(a, b - 44 * k)
      o += `<g transform="translate(${n(a)} ${n(b)}) scale(${k})"><path d="M0 2C-20-2-24-16-22-26-8-24 0-14 0 2Z" fill="${M.leaf[1]}"/><path d="M0 2C20-4 24-18 20-30 6-26-2-14 0 2Z" fill="${M.leaf[2]}"/><path d="M0 2C-11-12-10-30 1-42 11-28 11-12 0 2Z" fill="${M.leaf[0]}"/></g>`
    },
    tree(x, y, z) { s.cyl(x, y, z, 2.4, 12, M.wood); s.ball(x, y, z + 24, 15, M.leaf) },
  }
  fn(s)
  return `<svg class="${cls}" viewBox="${n(x0 - pad)} ${n(y0 - pad)} ${n(x1 - x0 + pad * 2)} ${n(y1 - y0 + pad * 2)}" aria-hidden="true">${o}</svg>`
}
const base = (s, w, d) => s.box(0, 0, -8, w, d, 8, M.slab)
const rr = (x, y, w, h, r, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`
const PLUS = 'M-9-27H9V-9H27V9H9V27H-9V9H-27V-9H-9Z'
const HEART = 'M0 34C-58-4-46-46-20-46-8-46-2-38 0-30 2-38 8-46 20-46 46-46 58-4 0 34Z'
const tickPath = (x, y, c) => `<path d="M${x} ${y}l4 4 7-8" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`

/* ---------- one scene per screen ---------- */
export const SCENE = {
  // A desk with a cycle calendar, a phone, a medicine bottle and a plant.
  desk: scene(s => {
    base(s, 190, 150)
    s.plant(24, 24, 0, 1.35)
    s.box(62, 14, 0, 104, 14, 72, M.white)
    s.box(62, 28, 58, 104, 2, 14, M.coral)
    let d = ''
    for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) { const i = r * 7 + c; d += rr(7 + c * 13, 21 + r * 15, 10, 10, 2.5, i < 4 ? M.coral[1] : i > 17 ? M.sun[0] : M.mint[0]) }
    s.on('left', 62, 30, 72, d)
    s.box(22, 72, 0, 62, 46, 5, M.teal); s.box(26, 72, 5, 58, 43, 3, M.white)
    s.on('top', 26, 72, 8, rr(8, 8, 34, 4, 2, M.mint[2]) + rr(8, 18, 42, 4, 2, M.mint[0]) + rr(8, 28, 26, 4, 2, M.mint[0]))
    s.cyl(150, 68, 0, 15, 32, M.sun); s.cyl(150, 68, 32, 12, 9, M.white)
    s.box(106, 96, 0, 34, 46, 5, M.deep)
    s.on('top', 106, 96, 5, rr(3, 4, 28, 38, 3, '#e8f5f1') + `<path d="M17 14v16M9 22h16" stroke="${M.coral[1]}" stroke-width="7"/>`)
    s.cyl(164, 120, 0, 8, 5, M.coral)
  }),
  check: scene(s => {
    s.box(0, 0, 0, 84, 112, 6, M.wood); s.box(7, 10, 6, 70, 96, 3, M.white)
    s.on('top', 7, 10, 9, [20, 43, 66].map((y, i) => rr(8, y - 5, 16, 16, 4, i < 2 ? M.teal[1] : '#cfe0db') + (i < 2 ? tickPath(11, y + 3, '#fff') : '') + rr(31, y - 2, i ? 24 : 31, 5, 2.5, M.mint[2]) + rr(31, y + 6, 18, 4, 2, M.mint[0])).join(''))
    s.box(26, -2, 6, 32, 14, 9, M.teal)
    s.box(92, 26, 0, 9, 62, 9, M.sun); s.box(92, 88, 0, 9, 12, 9, M.coral)
  }),
  explain: scene(s => {
    s.cyl(26, 18, 0, 20, 46, M.sun)
    s.cyl(26, 18, 46, 16, 12, M.white)
    s.box(62, 4, 0, 46, 82, 4, M.teal)
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) s.cyl(75 + c * 20, 16 + r * 19, 4, 6, 5, r === 3 && c === 1 ? M.deep : M.white)
    s.cyl(34, 74, 0, 9, 6, M.coral); s.cyl(14, 62, 0, 9, 6, M.coral)
  }),
  visit: scene(s => {
    base(s, 130, 116)
    s.tree(18, 22, 0)
    s.box(34, 12, 0, 78, 58, 62, M.white); s.box(30, 8, 62, 86, 66, 6, M.teal)
    s.on('left', 34, 70, 62, rr(9, 14, 15, 17, 2, M.water[1]) + rr(54, 14, 15, 17, 2, M.water[1]) + rr(30, 30, 20, 32, 2, M.deep[0]))
    s.on('right', 112, 70, 62, rr(9, 14, 15, 17, 2, M.water[2]) + rr(34, 14, 15, 17, 2, M.water[2]))
    s.solid('top', 73, 41, 68, PLUS, 7, M.coral, 20)
    s.on('top', 64, 70, 0, `<path d="M0 2h20v44H0z" fill="${M.slab[2]}"/>`)
    s.tree(112, 96, 0)
  }),
  track: scene(s => {
    s.box(0, 0, 0, 118, 92, 8, M.white); s.box(0, 0, 8, 118, 18, 3, M.teal)
    const rise = [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 2, 0, 0, 0, 3, 3, 3, 0, 0]
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
      const k = rise[r * 5 + c]
      s.box(9 + c * 21, 25 + r * 16.5, 8, 15, 11, k === 1 ? 30 : k === 2 ? 20 : k === 3 ? 12 : 2, k === 1 ? M.coral : k ? M.sun : M.mint)
    }
  }),
  remind: scene(s => {
    // A seven-day pill box with today's lid open.
    for (let i = 0; i < 7; i++) {
      const x = i * 21, open = i === 3
      s.box(x, 0, 0, 20, 40, 18, i % 2 ? M.teal : M.mint)
      if (open) {
        s.on('top', x, 0, 18, rr(3, 4, 14, 32, 2, M.deep[1]))
        s.cyl(x + 10, 13, 16, 4.5, 4, M.coral); s.cyl(x + 10, 27, 16, 4.5, 4, M.white)
        s.box(x, -3, 18, 20, 3, 34, M.teal)
      } else s.on('top', x, 0, 18, rr(4, 16, 12, 8, 4, i % 2 ? M.mint[0] : M.teal[1]))
    }
    s.cyl(34, 72, 0, 9, 6, M.coral); s.cyl(60, 80, 0, 9, 6, M.sun)
  }),
  bottle: scene(s => {
    s.cyl(40, 30, 0, 24, 46, M.sun); s.cyl(40, 30, 46, 19, 14, M.white)
    s.cyl(84, 48, 0, 11, 7, M.coral); s.cyl(62, 78, 0, 11, 7, M.white); s.cyl(34, 84, 0, 11, 7, M.coral)
  }),
  account: scene(s => {
    s.box(0, 0, 0, 84, 62, 48, M.teal); s.box(-3, -3, 48, 90, 68, 10, M.mint)
    s.on('left', 0, 62, 48, `<circle cx="42" cy="20" r="8" fill="${M.sun[0]}"/><path d="M38.5 22h7l2 14h-11z" fill="${M.sun[0]}"/>`)
    s.solid('top', 42, 31, 58, HEART.replace(/-?\d+/g, v => Math.round(v * .5)), 6, M.coral, 22)
  }),
}

/* ---------- daily tips ---------- */
const sector = (r, a, b, c) => { const p = t => `${n(r * Math.cos(t * Math.PI / 180))} ${n(r * Math.sin(t * Math.PI / 180))}`; return `<path d="M0 0L${p(a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${p(b)}Z" fill="${c}"/>` }
export const ART = {
  water: scene(s => {
    s.cyl(48, 52, -8, 54, 8, M.slab)
    s.cyl(48, 52, 0, 27, 58, M.water)
    const [x, y] = at(48, 52, 58), [, y2] = at(48, 52, 92)
    s.raw(`<path d="M${n(x - 33)} ${n(y2)}V${n(y)}A33 19 0 0 0 ${n(x + 33)} ${n(y)}V${n(y2)}A33 19 0 0 1 ${n(x - 33)} ${n(y2)}Z" fill="#fff" opacity=".5"/><ellipse cx="${n(x)}" cy="${n(y2)}" rx="33" ry="19" fill="none" stroke="#fff" stroke-width="4"/><path d="M${n(x - 23)} ${n(y2 + 26)}v52" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75"/>`)
    s.cyl(48, 52, 92, 0, 0, M.white)
  }, 'art', 26),
  move: scene(s => {
    base(s, 150, 120)
    s.on('top', 0, 0, 0, `<path d="M-0 88C50 92 44 34 92 36S118 14 118 0" fill="none" stroke="${M.sun[0]}" stroke-width="20"/>`)
    s.tree(28, 26, 0); s.tree(62, 20, 0)
    s.box(66, 74, 0, 4, 18, 11, M.deep); s.box(106, 74, 0, 4, 18, 11, M.deep); s.box(60, 72, 11, 56, 22, 5, M.wood)
    s.tree(134, 70, 0); s.tree(30, 112, 0)
  }),
  breath: scene(s => {
    s.cyl(0, 0, 0, 78, 8, M.slab)
    s.raw('<g class="breathe">'); s.cyl(0, 0, 10, 62, 9, M.teal); s.cyl(0, 0, 25, 47, 9, M.mint); s.cyl(0, 0, 40, 32, 9, M.sun); s.cyl(0, 0, 55, 18, 9, M.coral); s.raw('</g>')
  }),
  cup: scene(s => {
    s.cyl(0, 0, 0, 58, 5, M.white); s.cyl(0, 0, 5, 40, 3, M.mint)
    const [x, y] = at(0, 0, 36)
    s.raw(`<ellipse cx="${x + 46}" cy="${y}" rx="17" ry="18" fill="none" stroke="${M.teal[2]}" stroke-width="10"/>`)
    s.cyl(0, 0, 8, 33, 50, M.teal)
    const [, t] = at(0, 0, 58)
    s.raw(`<ellipse cx="0" cy="${t}" rx="34" ry="19" fill="${M.wood[2]}"/><ellipse cx="-4" cy="${t + 2}" rx="26" ry="13" fill="${M.wood[1]}"/><path d="M-14 ${t - 8}c-9-13 9-20 0-34M6 ${t - 8}c-9-13 9-20 0-34" fill="none" stroke="var(--steam)" stroke-width="6" stroke-linecap="round"/>`)
    s.cyl(0, 0, 100, 0, 0, M.white)
  }),
  plate: scene(s => {
    s.cyl(0, 0, 0, 70, 7, M.white)
    s.on('top', 0, 0, 7, `<circle r="60" fill="#e6efec"/>` + sector(54, 90, 270, M.leaf[0]) + sector(54, 270, 360, M.wood[0]) + sector(54, 0, 90, M.coral[0]))
    for (const [x, y] of [[-36, -14], [-20, -34], [-14, -8], [-38, 12], [-18, 18], [-14, 40]]) s.ball(x, y, 15, 10, M.leaf)
    for (const [x, y] of [[16, -36], [36, -18], [16, -15]]) s.cyl(x, y, 7, 7, 6, M.wood)
    s.box(10, 12, 7, 24, 20, 10, M.coral)
    s.box(-8, 88, 0, 70, 6, 3, M.teal)
  }),
  moon: scene(s => {
    base(s, 150, 124)
    s.box(16, 18, 0, 8, 88, 46, M.wood); s.box(24, 20, 0, 104, 84, 12, M.wood); s.box(24, 22, 12, 102, 80, 13, M.white)
    s.box(29, 28, 25, 23, 31, 8, M.mint); s.box(29, 65, 25, 23, 31, 8, M.mint)
    s.box(62, 20, 13, 67, 84, 17, M.teal); s.box(56, 20, 25, 13, 84, 7, M.white)
    const [x, y] = at(96, 20, 96)
    s.cyl(96, 20, 112, 8, 0, M.sun)
    s.raw(`<path d="M${n(x + 6)} ${n(y - 24)}a27 27 0 1 0 21 38 23 23 0 0 1-21-38Z" fill="${M.sun[0]}"/>`)
  }, 'art', 12),
  heart: scene(s => {
    s.cyl(0, 10, -8, 56, 8, M.slab)
    s.solid('left', 0, 0, 50, HEART, 20, M.coral, 56)
    s.on('left', 0, 20, 50, '<path d="M-33-16c0-12 6-18 14-19" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>')
  }, 'art', 10),
  skin: scene(s => {
    s.cyl(54, 54, -8, 60, 8, M.slab)
    s.cyl(30, 40, 0, 20, 54, M.mint); s.cyl(30, 40, 54, 8, 10, M.deep); s.box(25, 34, 64, 12, 34, 6, M.deep)
    const [x, y] = at(30, 40, 26); s.raw(`<rect x="${n(x - 13)}" y="${n(y + 2)}" width="26" height="22" rx="4" fill="#fff"/>`)
    s.cyl(80, 46, 0, 16, 18, M.white); s.cyl(80, 46, 18, 17, 8, M.coral)
    s.box(52, 82, 0, 34, 20, 10, M.sun)
  }),
  sun: scene(s => {
    for (let i = 0; i < 10; i++) s.solid('top', 0, 0, 0, `M${[[56, -7], [78, -4], [78, 4], [56, 7]].map(([a, b]) => { const t = i * Math.PI / 5; return `${n(a * Math.cos(t) - b * Math.sin(t))} ${n(a * Math.sin(t) + b * Math.cos(t))}` }).join('L')}Z`, 9, M.sun, 60)
    s.cyl(0, 0, 0, 46, 20, M.coral); s.cyl(0, 0, 20, 34, 6, M.sun)
    s.cyl(0, 0, 0, 0, 0, M.sun)
  }, 'art', 40),
}

/* ---------- the cycle calendar: one raised tile a day, seven to a row ---------- */
export function board(day, hi) {
  const art = scene(s => {
    s.box(-5, -5, -9, 178, 178, 8, M.slab)
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const i = r * 7 + c + 1, usual = i >= 21 && i <= hi, now = i === day
      const m = now ? M.coral : i < day ? M.blush : usual ? M.sun : M.day
      if (now) s.raw('<g class="now">')
      s.box(c * 24 + 1.5, r * 24 + 1.5, 0, 21, 21, now ? 34 : i < day ? 9 : usual ? 14 : 4, m)
      if (now) s.raw('</g>')
    }
  }, 'board')
  return art.replace('aria-hidden="true"', `id="cycle" role="img" aria-label="${day ? `Day ${day} since your last period started.` : 'No period logged yet.'} The next one usually starts between day 21 and day ${hi}."`)
}

/* ---------- the logo: a raised plus ---------- */
export const plus = () => scene(s => { s.box(0, 0, 18, 18, 16, 18, M.teal); s.box(18, 0, 0, 18, 16, 54, M.teal); s.box(36, 0, 18, 18, 16, 18, M.teal) }, 'logo', 1)

/* ---------- opening carousel: four islands climbing from tracking to a doctor's visit ---------- */
export const JOURNEY = scene(s => {
  const isle = (i, draw) => {
    const y = (3 - i) * 104, z = i * 20
    s.raw(`<g class="isle" style="--i:${i}">`)
    s.box(0, y, z - 12, 84, 78, 12, M.slab)
    draw(y, z)
    // Steps down to the island before it.
    if (i) { s.box(32, y + 78, z - 12, 22, 13, 5, M.sun); s.box(32, y + 91, z - 19, 22, 13, 5, M.sun) }
    s.raw('</g>')
  }
  isle(3, (y, z) => {
    s.box(14, y + 6, z, 52, 40, 42, M.white); s.box(11, y + 3, z + 42, 58, 46, 5, M.teal)
    s.on('left', 14, y + 46, z + 42, rr(6, 9, 11, 12, 2, M.water[1]) + rr(35, 9, 11, 12, 2, M.water[1]) + rr(19, 19, 14, 23, 2, M.deep[0]))
    s.on('right', 66, y + 46, z + 42, rr(7, 9, 10, 12, 2, M.water[2]) + rr(23, 9, 10, 12, 2, M.water[2]))
    s.solid('top', 40, y + 26, z + 47, PLUS.replace(/-?\d+/g, v => n(v * .6)), 5, M.coral, 12)
    s.tree(74, y + 64, z)
  })
  isle(2, (y, z) => {
    s.cyl(24, y + 24, z, 14, 32, M.sun); s.cyl(24, y + 24, z + 32, 11, 9, M.white)
    s.box(50, y + 8, z, 24, 46, 3, M.teal)
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) s.cyl(57 + c * 11, y + 16 + r * 14, z + 3, 3.6, 3, M.white)
    s.cyl(20, y + 58, z, 6, 4, M.coral)
  })
  isle(1, (y, z) => {
    s.box(14, y + 6, z, 46, 60, 4, M.wood); s.box(18, y + 12, z + 4, 38, 50, 2, M.white)
    s.on('top', 18, y + 12, z + 6, [8, 22, 36].map((v, i) => rr(5, v, 8, 8, 2, i < 2 ? M.teal[1] : '#cfe0db') + rr(17, v + 2, 16, 4, 2, M.mint[2])).join(''))
    s.box(28, y + 4, z + 4, 18, 8, 6, M.teal); s.box(68, y + 14, z, 6, 40, 6, M.sun)
  })
  isle(0, (y, z) => {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const k = r * 4 + c; s.box(10 + c * 17, y + 8 + r * 16, z, 13, 12, k < 3 ? 6 : k === 3 ? 24 : k > 8 && k < 13 ? 12 : 3, k < 3 ? M.blush : k === 3 ? M.coral : k > 8 && k < 13 ? M.sun : M.mint) }
  })
  // The traveller: hops from the first island to the last.
  const [x, y] = at(74, 3 * 104 + 68, 0)
  s.raw(`<g class="hop"><ellipse cx="${n(x)}" cy="${n(y)}" rx="9" ry="5" fill="#12332e" opacity=".25"/><path d="M${n(x)} ${n(y)}c-4-9-13-14-13-24a13 13 0 0 1 26 0c0 10-9 15-13 24z" fill="${M.coral[1]}"/><circle cx="${n(x)}" cy="${n(y - 24)}" r="5" fill="#fff"/></g>`)
}, 'art journey', 10)

/* ---------- the flag of India, drawn because Windows has no flag emoji ---------- */
export const FLAG = `<svg class="flag" viewBox="0 0 90 60" role="img" aria-label="Flag of India"><path d="M0 0h90v20H0z" fill="#ff671f"/><path d="M0 20h90v20H0z" fill="#fff"/><path d="M0 40h90v20H0z" fill="#046a38"/><g stroke="#06038d" fill="none"><circle cx="45" cy="30" r="8.3" stroke-width="1.4"/>${Array.from({ length: 24 }, (_, i) => `<path d="M45 30V22" stroke-width=".6" transform="rotate(${i * 15} 45 30)"/>`).join('')}</g><circle cx="45" cy="30" r="1.7" fill="#06038d"/></svg>`
