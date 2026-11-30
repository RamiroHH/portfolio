import gsap from 'gsap'

/**
 * BuildEngine
 * -----------
 * 1) "orbit": un enjambre de cursores gira en el centro de la pantalla.
 * 2) "build": cada cursor toma un bloque [data-build], dibuja su wireframe
 *    (caja azul con medidas), hace click y el bloque aparece.
 * 3) "idle": los bloques que todavía no se ven se construyen a medida que
 *    el usuario scrollea (IntersectionObserver).
 */

export type Phase = 'off' | 'orbit' | 'build' | 'idle' | 'done'
export type EngineStatus = { phase: Phase; built: number; total: number; agents: number; seconds: number; auto: boolean }

type Agent = {
  el: HTMLDivElement
  pos: { x: number; y: number; r: number }
  busy: boolean
  angle: number
  radius: number
  speed: number
  tl?: gsap.core.Timeline
  // órbita final
  blend: number
  fromX: number
  fromY: number
  // velocidad para el modo bandada (px/s)
  vx: number
  vy: number
}

/** El dibujo del cursor apunta a -119°: sumando esto a un ángulo de dirección, la flecha apunta hacia ahí */
const ARROW = 119

const COLORS = ['#ff8fab', '#8fd3ff', '#b8f28f', '#ffd36e', '#c9a7ff', '#7ef0d6', '#ff5a3c', '#ffffff', '#4da3ff']

const arrowSvg = (c: string) =>
  `<svg width="18" height="22" viewBox="0 0 18 22"><path d="M1 1 L1 17 L5.5 12.8 L8.6 20 L11.4 18.8 L8.4 11.8 L14.5 11.8 Z" fill="${c}" stroke="#08090d" stroke-width="1.2" stroke-linejoin="round"/></svg>`

export class BuildEngine {
  private root: HTMLElement
  private layer: HTMLDivElement
  private back: HTMLDivElement // capa detrás del contenido
  private core: HTMLDivElement
  private agents: Agent[] = []
  private queue: HTMLElement[] = []
  private queued = new Set<HTMLElement>()
  private targets: HTMLElement[] = []
  private io?: IntersectionObserver
  private built = 0
  private t0 = 0
  private seconds = 0
  private phase: Phase = 'off'
  private orbitTick = () => this.orbit()
  private orbitTimer?: number
  private finalTick = () => this.finalOrbit()
  // scroll automático durante la construcción
  private autoTick = () => this.autoScroll()
  private autoY = 0
  private autoOn = false
  private autoV = 0 // velocidad actual del scroll automático (px/s)
  private autoTimer?: number
  private onUserInput = () => this.stopAuto()
  private onStatus: (s: EngineStatus) => void

  constructor(root: HTMLElement, layer: HTMLDivElement, back: HTMLDivElement, onStatus: (s: EngineStatus) => void) {
    this.back = back
    this.root = root
    this.layer = layer
    this.onStatus = onStatus
    this.core = document.createElement('div')
    this.core.className =
      'absolute z-50 grid place-items-center size-12 -ml-6 -mt-6 rounded-xl bg-surface-2 border border-line font-display text-sm font-semibold text-ink'
    this.core.textContent = 'RH'
  }

  start() {
    this.reset()
    const all = Array.from(this.root.querySelectorAll<HTMLElement>('[data-build]'))
    // los bloques ocultos en este tamaño de pantalla (ej. el menú en mobile) se dan por construidos
    all.filter((el) => !el.getClientRects().length).forEach((el) => el.classList.add('built'))
    this.targets = all.filter((el) => el.getClientRects().length)
    this.root.classList.add('engine-on')

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return this.skip(false)

    this.spawn()

    // Núcleo "RH" en el centro
    const { cx, cy } = this.center()
    Object.assign(this.core.style, { left: `${cx}px`, top: `${cy}px` })
    this.layer.appendChild(this.core)
    gsap.fromTo(this.core, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2)' })

    this.phase = 'orbit'
    this.t0 = performance.now()
    gsap.ticker.add(this.orbitTick)
    this.emit()
    this.orbitTimer = window.setTimeout(() => this.beginBuild(), 1900)
  }

  private spawn() {
    const count = window.innerWidth < 640 ? 12 : 18
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div')
      el.className = 'agent'
      el.innerHTML = arrowSvg(COLORS[i % COLORS.length])
      this.layer.appendChild(el)
      this.agents.push({
        el,
        pos: { x: 0, y: 0, r: 0 },
        busy: false,
        angle: (i / count) * Math.PI * 2 + Math.random() * 0.4,
        radius: 46 + Math.random() * 70,
        speed: 1.6 + Math.random() * 1.4,
        blend: 0,
        fromX: 0,
        fromY: 0,
        vx: 0,
        vy: 0,
      })
    }
  }

  /** Muestra todo al instante (botón "Saltar" o prefers-reduced-motion) */
  skip(animate = true) {
    this.stopAll()
    this.targets.forEach((t) => {
      t.classList.remove('drafting')
      t.classList.add('built')
    })
    this.built = this.targets.length
    this.phase = 'done'
    if (animate) {
      // aparecen desde el centro de la pantalla y se van a orbitar al final
      this.spawn()
      const { cx, cy } = this.center()
      this.agents.forEach((a) => {
        a.pos.x = cx + (Math.random() - 0.5) * 200
        a.pos.y = cy + (Math.random() - 0.5) * 200
        this.place(a)
      })
      this.gather()
    }
    this.emit()
  }

  replay() {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    requestAnimationFrame(() => this.start())
  }

  destroy() {
    this.stopAll()
    this.root.classList.remove('engine-on')
  }

  // ---------------------------------------------------------------

  private reset() {
    this.stopAll()
    this.root.querySelectorAll('[data-build]').forEach((t) => t.classList.remove('built', 'drafting'))
    this.built = 0
    this.seconds = 0
  }

  private stopAll() {
    window.clearTimeout(this.orbitTimer)
    this.stopAuto()
    gsap.ticker.remove(this.orbitTick)
    gsap.ticker.remove(this.finalTick)
    this.io?.disconnect()
    this.agents.forEach((a) => {
      a.tl?.kill()
      gsap.killTweensOf(a)
      gsap.killTweensOf(a.el)
      a.el.remove()
    })
    this.agents = []
    this.queue = []
    this.queued.clear()
    this.layer.querySelectorAll('.wire, .ripple').forEach((n) => n.remove())
    this.back.style.opacity = '1'
    gsap.killTweensOf(this.core)
    this.core.remove()
  }

  private center() {
    const r = this.root.getBoundingClientRect()
    return { cx: window.innerWidth / 2 - r.left, cy: window.innerHeight / 2 - r.top }
  }

  private place(a: Agent) {
    a.el.style.transform = `translate3d(${a.pos.x}px, ${a.pos.y}px, 0) rotate(${a.pos.r}deg)`
  }

  private orbit() {
    const { cx, cy } = this.center()
    const dt = gsap.ticker.deltaRatio() / 60
    for (const a of this.agents) {
      a.angle += a.speed * dt
      a.pos.x = cx + Math.cos(a.angle) * a.radius
      a.pos.y = cy + Math.sin(a.angle) * a.radius * 0.92
      a.pos.r = (a.angle * 180) / Math.PI + 90 + ARROW // apunta en la dirección del giro
      this.place(a)
    }
  }

  private beginBuild() {
    gsap.ticker.remove(this.orbitTick)
    gsap.to(this.core, { scale: 0, opacity: 0, duration: 0.35, ease: 'power2.in', onComplete: () => this.core.remove() })
    this.phase = 'build'
    this.emit()
    // arranca a bajar solo cuando la primera pantalla ya está casi armada
    this.autoTimer = window.setTimeout(() => this.startAuto(), 1300)

    // Observa todos los bloques; los visibles entran a la cola en orden del documento
    this.io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const t = e.target as HTMLElement
          if (e.isIntersecting && !this.queued.has(t) && !t.classList.contains('built')) {
            this.queued.add(t)
            this.queue.push(t)
            this.io?.unobserve(t)
          }
        }
        this.dispatch()
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    )
    this.targets.forEach((t) => this.io!.observe(t))
  }

  private dispatch() {
    for (const a of this.agents) {
      if (a.busy) continue
      if (this.queue.length) this.work(a)
      else gsap.to(a.el, { opacity: 0, duration: 0.4 }) // sin tarea: se esconde hasta que haya más
    }
    this.checkDone()
  }

  private rectOf(el: HTMLElement) {
    const r = el.getBoundingClientRect()
    const root = this.root.getBoundingClientRect()
    return { x: r.left - root.left, y: r.top - root.top, w: r.width, h: r.height }
  }

  private work(a: Agent) {
    const el = this.queue.shift()
    if (!el) {
      a.busy = false
      gsap.to(a.el, { opacity: 0, duration: 0.4 })
      this.checkDone()
      return
    }
    a.busy = true
    const r = this.rectOf(el)
    const backlog = this.queue.length
    const speed = backlog > 10 ? 2.2 : backlog > 4 ? 1.5 : 1

    const wire = document.createElement('div')
    wire.className = 'wire'
    const label = document.createElement('span')
    label.className = 'wire-label'
    wire.appendChild(label)
    Object.assign(wire.style, { left: `${r.x}px`, top: `${r.y}px`, width: '0px', height: '0px' })

    const dist = Math.hypot(a.pos.x - r.x, a.pos.y - r.y)
    const tl = gsap.timeline({ onComplete: () => this.work(a) })
    a.tl = tl
    tl.timeScale(speed)

    tl.set(a.el, { opacity: 1 })
      // 1. viaja a la esquina superior izquierda
      .to(a.pos, {
        x: r.x, y: r.y, r: 0,
        duration: gsap.utils.clamp(0.3, 0.75, dist / 1400),
        ease: 'power2.inOut',
        onUpdate: () => this.place(a),
      })
      .call(() => {
        this.layer.appendChild(wire)
        el.classList.add('drafting')
      })
      // 2. arrastra hasta la esquina inferior derecha dibujando la caja
      .to(a.pos, {
        x: r.x + r.w, y: r.y + r.h,
        duration: 0.42,
        ease: 'power1.inOut',
        onUpdate: () => {
          const w = Math.max(0, a.pos.x - r.x)
          const h = Math.max(0, a.pos.y - r.y)
          wire.style.width = `${w}px`
          wire.style.height = `${h}px`
          label.textContent = `${Math.round(w)} × ${Math.round(h)}`
          this.place(a)
        },
      })
      // 3. click → el bloque se construye
      .to(a.el, { scale: 0.8, duration: 0.07, yoyo: true, repeat: 1 })
      .call(() => {
        this.ripple(a.pos.x, a.pos.y)
        el.classList.remove('drafting')
        el.classList.add('built')
        this.built++
        this.emit()
      })
      .to(wire, { opacity: 0, duration: 0.3, onComplete: () => wire.remove() })
  }

  private ripple(x: number, y: number) {
    const rp = document.createElement('div')
    rp.className = 'ripple'
    Object.assign(rp.style, { left: `${x}px`, top: `${y}px` })
    this.layer.appendChild(rp)
    gsap.fromTo(rp, { scale: 0.3, opacity: 1 }, { scale: 1.8, opacity: 0, duration: 0.5, onComplete: () => rp.remove() })
  }

  private checkDone() {
    if (this.agents.some((a) => a.busy) || this.queue.length) return
    if (this.phase === 'build') {
      this.seconds = (performance.now() - this.t0) / 1000
      this.phase = 'idle'
    }
    if (this.built >= this.targets.length && this.phase !== 'done') {
      this.phase = 'done'
      this.seconds = (performance.now() - this.t0) / 1000 // tiempo de la construcción completa
      this.io?.disconnect()
      this.gather()
    }
    this.emit()
  }

  /**
   * Al terminar la construcción, el enjambre pasa DETRÁS del contenido y:
   * - mientras navegás, vuela como una bandada de pájaros (boids) que acompaña el scroll
   * - cuando el círculo de contacto [data-orbit] está a la vista, se ordena y gira alrededor de él
   */
  private gather() {
    if (!this.agents.length) return
    const n = this.agents.length
    this.agents.forEach((a, i) => {
      a.busy = true
      this.back.appendChild(a.el) // pasa a la capa de atrás
      a.angle = (i / n) * Math.PI * 2 // lugar que ocupa en el círculo final
      a.radius = 0.62 + (i % 3) * 0.16
      a.speed = 0.5 + (i % 4) * 0.08
      a.vx = (Math.random() - 0.5) * 200
      a.vy = (Math.random() - 0.5) * 200
      gsap.to(a.el, { opacity: 1, duration: 0.3, overwrite: true })
    })
    gsap.ticker.add(this.finalTick)
  }

  /** Dónde está el círculo de contacto si se ve en pantalla (o null) */
  private homeTarget() {
    const vh = window.innerHeight
    const anchor = this.root.querySelector<HTMLElement>('[data-orbit]')
    if (!anchor) return null
    const v = anchor.getBoundingClientRect()
    if (v.top > vh * 0.8 || v.bottom < vh * 0.2) return null
    const r = this.rectOf(anchor)
    return { x: r.x + r.w / 2, y: r.y + r.h / 2, R: Math.min(r.w, r.h) / 2 }
  }

  private finalOrbit() {
    const dt = Math.min(gsap.ticker.deltaRatio() / 60, 0.05)
    const t = performance.now() / 1000
    const home = this.homeTarget()

    // opacidad suave: tenue mientras vuela detrás del contenido, completa en el círculo final
    const op = parseFloat(this.back.style.opacity || '1')
    const k = 1 - Math.pow(0.92, gsap.ticker.deltaRatio())
    this.back.style.opacity = (op + ((home ? 1 : 0.5) - op) * k).toFixed(3)

    // punto que la bandada persigue: pasea por la pantalla visible
    const { cx, cy } = this.center()
    const mobile = window.innerWidth < 640
    const wx = cx + Math.sin(t * 0.33) * window.innerWidth * (mobile ? 0.25 : 0.32)
    const wy = cy + Math.sin(t * 0.51 + 1) * window.innerHeight * 0.25

    const MAX = mobile ? 210 : 270 // velocidad máxima (px/s)
    const MIN = 110
    const VIEW = 130 // distancia a la que un cursor "ve" a sus vecinos
    const SEP = 42 // distancia mínima entre cursores

    for (const a of this.agents) {
      let ax = 0
      let ay = 0
      // si quedó lejos (scroll rápido o salto con el menú), vuela más rápido para alcanzar
      const goalX = home ? home.x : wx
      const goalY = home ? home.y : wy
      const dist = Math.hypot(goalX - a.pos.x, goalY - a.pos.y)
      const catchUp = Math.max(0, dist - 180)
      // vecinos
      let n = 0, px = 0, py = 0, vx = 0, vy = 0, sx = 0, sy = 0
      for (const b of this.agents) {
        if (a === b) continue
        const dx = b.pos.x - a.pos.x
        const dy = b.pos.y - a.pos.y
        const d = Math.hypot(dx, dy)
        if (d < VIEW) {
          n++
          px += b.pos.x; py += b.pos.y
          vx += b.vx; vy += b.vy
          if (d < SEP && d > 0) { sx -= dx / (d * d); sy -= dy / (d * d) }
        }
      }

      if (home) {
        // modo final: cada cursor va a su lugar en el círculo y gira
        a.angle += a.speed * dt
        const R = home.R * a.radius * (1 + Math.sin(t * 1.3 + a.speed * 10) * 0.05)
        const tx = home.x + Math.cos(a.angle) * R
        const ty = home.y + Math.sin(a.angle) * R
        const want = clampLen((tx - a.pos.x) * 3, (ty - a.pos.y) * 3, 1100) // velocidad deseada
        ax += (want.x - a.vx) * 5
        ay += (want.y - a.vy) * 5
        ax += sx * 4000
        ay += sy * 4000
      } else {
        // modo bandada: cohesión + alineación + separación + seguir el punto que pasea
        if (n) {
          const coh = steer(px / n - a.pos.x, py / n - a.pos.y, a, MAX)
          const ali = steer(vx / n, vy / n, a, MAX)
          ax += coh.x * 0.9 + ali.x * 1.3
          ay += coh.y * 0.9 + ali.y * 1.3
        }
        if (sx || sy) {
          const sep = steer(sx, sy, a, MAX)
          ax += sep.x * 2.4
          ay += sep.y * 2.4
        }
        const tg = steer(wx - a.pos.x, wy - a.pos.y, a, MAX)
        const far = Math.min(1, Math.hypot(wx - a.pos.x, wy - a.pos.y) / 250)
        ax += tg.x * (0.5 + far)
        ay += tg.y * (0.5 + far)
      }

      if (catchUp > 0) {
        const c = steer(goalX - a.pos.x, goalY - a.pos.y, a, MAX + catchUp * 5)
        ax += c.x * 3
        ay += c.y * 3
      }
      const acc = clampLen(ax, ay, (home ? 4000 : 520) + catchUp * 25)
      a.vx += acc.x * dt
      a.vy += acc.y * dt
      const sp = Math.hypot(a.vx, a.vy)
      const lim = (home ? 1100 : MAX) + catchUp * 5
      if (sp > lim) { a.vx *= lim / sp; a.vy *= lim / sp }
      if (!home && sp < MIN && sp > 0) { a.vx *= MIN / sp; a.vy *= MIN / sp }
      a.pos.x += a.vx * dt
      a.pos.y += a.vy * dt

      // la flecha mira hacia donde vuela (giro suave)
      if (sp > 5) {
        const target = (Math.atan2(a.vy, a.vx) * 180) / Math.PI + ARROW
        let diff = ((target - a.pos.r) % 360 + 540) % 360 - 180
        a.pos.r += diff * Math.min(1, dt * 8)
      }
      this.place(a)
    }
  }

  // ---------------- scroll automático ----------------

  private startAuto() {
    if (this.phase !== 'build' && this.phase !== 'idle') return
    this.autoY = window.scrollY
    this.autoV = 0
    // cualquier gesto del usuario le devuelve el control
    window.addEventListener('wheel', this.onUserInput, { passive: true })
    window.addEventListener('touchstart', this.onUserInput, { passive: true })
    window.addEventListener('keydown', this.onUserInput)
    window.addEventListener('mousedown', this.onUserInput)
    gsap.ticker.add(this.autoTick)
    this.autoOn = true
    this.emit()
  }

  private stopAuto() {
    window.clearTimeout(this.autoTimer)
    gsap.ticker.remove(this.autoTick)
    window.removeEventListener('wheel', this.onUserInput)
    window.removeEventListener('touchstart', this.onUserInput)
    window.removeEventListener('keydown', this.onUserInput)
    window.removeEventListener('mousedown', this.onUserInput)
    if (this.autoOn) {
      this.autoOn = false
      this.emit()
    }
  }

  private autoScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight
    if (this.autoY >= max - 1) {
      this.stopAuto() // llegó al final
      return
    }
    // velocidad base; si los cursores tienen mucho pendiente, baja más despacio para esperarlos
    const base = window.innerWidth < 640 ? 300 : 230 // velocidad de crucero en px por segundo
    const pending = this.queue.length
    const busy = this.agents.filter((a) => a.busy).length
    const factor = pending > this.agents.length ? 0.2 : pending > 4 || busy === this.agents.length ? 0.6 : 1
    const dt = gsap.ticker.deltaRatio() / 60
    // frena suave al acercarse al final
    const ease = Math.min(1, (max - this.autoY) / 400 + 0.15)
    const targetV = base * factor * ease
    // la velocidad cambia de a poco (aceleración suave), así no marea
    this.autoV += (targetV - this.autoV) * Math.min(1, dt * 1.5)
    this.autoY = Math.min(max, this.autoY + this.autoV * dt)
    window.scrollTo({ top: this.autoY, behavior: 'instant' as ScrollBehavior })
  }

  private emit() {
    this.onStatus({
      phase: this.phase,
      built: this.built,
      total: this.targets.length,
      agents: this.agents.length,
      seconds: this.seconds,
      auto: this.autoOn,
    })
  }
}

/** Fuerza de dirección (boids): ir hacia (dx, dy) a velocidad máxima, menos la velocidad actual */
function steer(dx: number, dy: number, a: { vx: number; vy: number }, max: number) {
  const len = Math.hypot(dx, dy) || 1
  return { x: (dx / len) * max - a.vx, y: (dy / len) * max - a.vy }
}

function clampLen(x: number, y: number, max: number) {
  const len = Math.hypot(x, y)
  return len > max ? { x: (x / len) * max, y: (y / len) * max } : { x, y }
}
