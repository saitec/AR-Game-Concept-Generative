// A player for tests and videos. It swipes with real pointer events, so the whole path from finger to flick is used.
globalThis.bot = (every = 1) => {
  const o = __omt, g = o.game, view = document.getElementById('view'); let next = 1, t = 0; view.setPointerCapture = () => {}
  const send = (type, x, y) => view.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, bubbles: true, button: 0 }))
  const worth = (b) => (b.warn ? 9 : 0) + (b.item ? 5 : 0) + (b.state === 'grab' ? 3 : 0) - b.pos.length() * .1
  return (dt) => {
    g.update(dt); t += dt; if (every === Infinity || t < next || g.state !== 'play') return null
    next = t + every * (.7 + Math.random() * .6); const up = g.bugs.filter((b) => !['ko', 'air'].includes(b.state) && b.pos.y > -.3).sort((a, b) => worth(b) - worth(a))
    if (g.meter >= 1 && up.length > 2) { document.getElementById('slam').click(); return { slam: true } }
    if (!up[0]) return null
    const b = up[0], s = o.toScreen(b.pos), e = o.toScreen(b.pos.clone().add(b.pos.clone().setY(0).normalize())), l = Math.hypot(e.x - s.x, e.y - s.y) || 1, dx = (e.x - s.x) / l * 60, dy = (e.y - s.y) / l * 60
    send('pointerdown', s.x - dx, s.y - dy); for (let i = 1; i <= 6; i++) send('pointermove', s.x - dx + dx * i / 3, s.y - dy + dy * i / 3); send('pointerup', s.x + dx, s.y + dy); return { x: s.x, y: s.y, dx, dy }
  }
}
