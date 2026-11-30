import { useEffect, useRef, useState } from 'react'
import { BuildEngine, type EngineStatus } from './engine/BuildEngine'
import { content, links, stack, type Content, type Lang } from './content'

const getLang = (): Lang => {
  try {
    const s = localStorage.getItem('lang')
    if (s === 'es' || s === 'en') return s
  } catch { /* sin storage */ }
  return navigator.language.startsWith('es') ? 'es' : 'en'
}

export default function App() {
  const [lang, setLang] = useState<Lang>(getLang)
  const t = content[lang]
  const rootRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<BuildEngine | null>(null)
  const [status, setStatus] = useState<EngineStatus>({ phase: 'off', built: 0, total: 0, agents: 0, seconds: 0, auto: false })

  useEffect(() => {
    const engine = new BuildEngine(rootRef.current!, layerRef.current!, backRef.current!, setStatus)
    engineRef.current = engine
    // espera a que carguen las fuentes para medir bien los bloques
    document.fonts.ready.then(() => engine.start())
    return () => engine.destroy()
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.setItem('lang', lang) } catch { /* sin storage */ }
  }, [lang])

  return (
    <div ref={rootRef} className="relative min-h-screen blueprint-grid">
      {/* capa de atrás: el enjambre gira detrás del contenido cuando termina la construcción */}
      <div ref={backRef} className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true" />
      <div ref={layerRef} className="pointer-events-none absolute inset-0 z-40" aria-hidden="true" />
      <Nav t={t} lang={lang} setLang={setLang} />
      <main className="relative z-10">
        <Hero t={t} />
        <About t={t} />
        <Projects t={t} />
        <Process t={t} />
        <Experience t={t} />
        <Stack t={t} lang={lang} />
        <Contact t={t} />
      </main>
      <footer className="relative z-10 border-t border-line px-[max(5vw,16px)] py-8 pb-24 text-sm text-muted">
        <div data-build className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2">
          <span>© 2026 Ramiro Hernandez</span>
          <span>{t.footer}</span>
        </div>
      </footer>
      <StatusBar
        status={status}
        t={t}
        onSkip={() => engineRef.current?.skip()}
        onReplay={() => engineRef.current?.replay()}
      />
    </div>
  )
}

type T = Content

/* ---------------------------------------------------------------- */

function Nav({ t, lang, setLang }: { t: T; lang: Lang; setLang: (l: Lang) => void }) {
  const items = [
    ['#sobre-mi', t.nav.about],
    ['#proyectos', t.nav.projects],
    ['#experiencia', t.nav.experience],
    ['#stack', t.nav.stack],
    ['#contacto', t.nav.contact],
  ]
  return (
    <header className="sticky top-0 z-30 border-b border-line/60 bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-[max(5vw,16px)] xl:px-0">
        <a data-build href="#" className="flex items-center gap-2 font-display font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-accent text-xs text-white">RH</span>
          <span className="hidden sm:inline">Ramiro Hernandez</span>
        </a>
        <nav data-build className="ml-auto hidden items-center gap-6 text-sm text-muted md:flex">
          {items.map(([href, label]) => (
            <a key={href} href={href} className="transition-colors hover:text-ink">{label}</a>
          ))}
        </nav>
        <div data-build className="ml-auto flex items-center gap-3 md:ml-0">
          <span className="hidden items-center gap-2 text-xs text-muted sm:flex">
            <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
            {t.nav.available}
          </span>
          <div className="flex rounded-lg border border-line p-0.5 text-xs font-medium">
            {(['es', 'en'] as Lang[]).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`min-h-8 rounded-md px-2.5 uppercase transition-colors ${lang === l ? 'bg-ink text-bg' : 'text-muted hover:text-ink'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  )
}

function Section({ id, kicker, title, children }: { id: string; kicker: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="px-[max(5vw,16px)] py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div data-build className="mb-10 sm:mb-14">
          <p className="mb-3 text-sm font-medium text-accent">{kicker}</p>
          <h2 className="font-display text-3xl font-semibold leading-tight text-balance sm:text-5xl">{title}</h2>
        </div>
        {children}
      </div>
    </section>
  )
}

function Hero({ t }: { t: T }) {
  const [photo, setPhoto] = useState(true)
  return (
    <section className="px-[max(5vw,16px)] pt-14 pb-20 sm:pt-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div>
          <p data-build className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted sm:text-sm">
            <span className="size-1.5 rounded-full bg-accent" /> {t.hero.role}
          </p>
          <h1 data-build className="font-display text-4xl font-semibold leading-[1.05] text-balance sm:text-6xl">
            {t.hero.title}
          </h1>
          <p data-build className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{t.hero.sub}</p>
          <div data-build className="mt-8 flex flex-wrap gap-3">
            <a href="#proyectos" className="inline-flex min-h-12 items-center rounded-xl bg-accent px-6 font-medium text-white transition hover:brightness-110">
              {t.hero.ctaProjects} →
            </a>
            <a href={links.cv} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center rounded-xl border border-line bg-surface px-6 font-medium transition hover:border-muted">
              {t.hero.ctaCv}
            </a>
          </div>
        </div>

        <div data-build className="relative mx-auto w-full max-w-sm">
          <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-accent/20 blur-3xl" />
          <div className="overflow-hidden rounded-3xl border border-line bg-surface">
            <div className="relative aspect-square bg-gradient-to-br from-accent to-[#b8341d]">
              {photo ? (
                <img
                  src="./foto.jpg"
                  alt="Ramiro Hernandez"
                  className="photo size-full object-cover"
                  onError={() => setPhoto(false)}
                />
              ) : (
                <div className="grid size-full place-items-center font-display text-8xl font-bold text-white/90">RH</div>
              )}
              <span className="absolute bottom-4 left-4 rounded-md bg-bg/85 px-2.5 py-1 font-mono text-[11px] text-ink">
                ● ControlSafe online
              </span>
            </div>
            <div className="space-y-3 p-5">
              <p className="font-display text-lg font-semibold">Ramiro Hernandez</p>
              <p className="text-sm text-muted">{t.hero.location}</p>
              <div className="flex flex-wrap gap-2">
                {t.hero.tags.map((tag) => (
                  <span key={tag} className="rounded-md bg-surface-2 px-2 py-1 text-xs text-muted">{tag}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-16 grid max-w-6xl grid-cols-2 gap-3 lg:grid-cols-4">
        {t.hero.stats.map((s, i) => (
          <div data-build key={i} className="rounded-2xl border border-line bg-surface p-5">
            <p className="font-display text-3xl font-semibold sm:text-4xl">{s.n}</p>
            <p className="mt-1 text-sm text-muted">{s.l}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function About({ t }: { t: T }) {
  return (
    <Section id="sobre-mi" kicker={t.about.kicker} title={t.about.title}>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-5 text-lg leading-relaxed text-muted">
          {t.about.p.map((p, i) => <p data-build key={i}>{p}</p>)}
        </div>
        <figure data-build className="self-start rounded-3xl border border-line bg-surface p-8 lg:sticky lg:top-24">
          <span className="font-display text-6xl leading-none text-accent">“</span>
          <blockquote className="mt-2 font-display text-2xl font-semibold leading-snug text-balance sm:text-3xl">
            {t.about.quote}
          </blockquote>
          <figcaption className="mt-5 text-sm text-muted">{t.about.quoteBy}</figcaption>
        </figure>
      </div>

      <h3 data-build className="mt-20 mb-6 font-display text-2xl font-semibold">{t.about.skillsTitle}</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {t.about.skills.map((k, i) => (
          <div data-build key={i} className="rounded-2xl border border-line bg-surface p-6">
            <p className="font-display text-lg font-semibold">{k.t}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{k.d}</p>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Chips({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <span key={i} className="rounded-md border border-line px-2 py-1 font-mono text-[11px] text-muted">{i}</span>
      ))}
    </div>
  )
}

function Projects({ t }: { t: T }) {
  const f = t.projects.flagship
  return (
    <Section id="proyectos" kicker={t.projects.kicker} title={t.projects.title}>
      <article className="grid grid-cols-1 gap-6 overflow-hidden rounded-3xl border border-line bg-surface p-5 sm:p-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div data-build className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">● {f.badge}</span>
            <span className="text-sm text-muted">{f.meta}</span>
          </div>
          <h3 data-build className="mt-5 font-display text-4xl font-semibold sm:text-5xl">{f.name}</h3>
          <p data-build className="mt-4 leading-relaxed text-muted">{f.desc}</p>
          <div data-build className="mt-6 grid grid-cols-3 gap-3">
            {f.metrics.map((m) => (
              <div key={m.l} className="rounded-xl bg-surface-2 p-3">
                <p className="font-display text-2xl font-semibold text-accent">{m.n}</p>
                <p className="text-xs text-muted">{m.l}</p>
              </div>
            ))}
          </div>
          <DemoBox t={t} />
        </div>
        <div className="min-w-0">
          <ul data-build className="space-y-3">
            {f.points.map((p) => (
              <li key={p} className="flex gap-3 text-sm leading-relaxed">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-blueprint" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <div data-build className="mt-6">
            <Chips items={['Java 21', 'Spring Boot 4', 'Spring Security', 'JWT', 'JPA', 'Flyway', 'MySQL', 'React 18', 'Vite', 'Tailwind', 'Docker', 'Railway', 'Vercel']} />
            <p className="mt-4 text-sm text-muted">{f.next}</p>
          </div>
        </div>
      </article>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {t.projects.list.map((p, i) => (
          <article data-build key={i} className="flex flex-col rounded-3xl border border-line bg-surface p-6 transition hover:border-muted/60">
            <p className="text-xs text-muted">{p.meta}</p>
            <h3 className="mt-2 font-display text-2xl font-semibold">{p.name}</h3>
            <p className="mt-3 mb-5 flex-1 text-sm leading-relaxed text-muted">{p.desc}</p>
            <Chips items={p.tech} />
            {'link' in p && p.link && (
              <a href={links[p.link]} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline">
                {p.linkLabel} ↗
              </a>
            )}
          </article>
        ))}
      </div>
    </Section>
  )
}

function CopyField({ label, value, t }: { label: string; value: string; t: T }) {
  const [ok, setOk] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setOk(true)
      setTimeout(() => setOk(false), 1500)
    } catch { /* portapapeles bloqueado */ }
  }
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-bg/60 py-2 pr-1.5 pl-3">
      <span className="w-full shrink-0 text-xs text-muted sm:w-20">{label}</span>
      <code className="min-w-0 flex-1 font-mono text-sm break-all">{value}</code>
      <button onClick={copy} className="min-h-9 shrink-0 rounded-md border border-line px-2.5 text-xs text-muted hover:text-ink">
        {ok ? t.projects.flagship.demoBox.copied : t.projects.flagship.demoBox.copy}
      </button>
    </div>
  )
}

function DemoBox({ t }: { t: T }) {
  const f = t.projects.flagship
  const d = f.demoBox
  return (
    <div data-build className="mt-6 rounded-2xl border border-blueprint/30 bg-blueprint/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-display font-semibold">{d.title}</p>
        <a href={links.controlsafe} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-xl bg-ink px-4 text-sm font-medium text-bg transition hover:bg-white">
          {f.demo} ↗
        </a>
      </div>
      <p className="mt-1 text-xs text-muted">controlsafe.vercel.app</p>
      <div className="mt-4 space-y-2">
        <CopyField label={d.user} value={links.demoUser} t={t} />
        <CopyField label={d.pass} value={links.demoPass} t={t} />
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted">{d.desc}</p>
      <ul className="mt-3 space-y-1.5">
        {d.notes.map((n, i) => (
          <li key={i} className="flex gap-2 text-xs leading-relaxed text-muted">
            <span className="mt-1.5 size-1 shrink-0 rounded-full bg-blueprint" />
            <span>{n}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Process({ t }: { t: T }) {
  return (
    <Section id="proceso" kicker={t.process.kicker} title={t.process.title}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {t.process.steps.map((s, i) => (
          <div data-build key={i} className="relative rounded-2xl border border-line bg-surface p-6">
            <span className="font-mono text-xs text-blueprint">step_{i + 1}</span>
            <p className="mt-3 font-display text-xl font-semibold">{s.t}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{s.d}</p>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Experience({ t }: { t: T }) {
  return (
    <Section id="experiencia" kicker={t.experience.kicker} title={t.experience.title}>
      <ol className="relative border-l border-line">
        {t.experience.items.map((e, i) => (
          <li data-build key={i} className="relative pb-10 pl-8 last:pb-0">
            <span className="absolute -left-[5px] top-2 size-2.5 rounded-full bg-accent ring-4 ring-bg" />
            <p className="font-mono text-xs text-muted">{e.when}</p>
            <p className="mt-1 font-display text-xl font-semibold">{e.what}</p>
            <p className="text-sm text-ink/80">{e.role}</p>
            <p className="mt-1 max-w-2xl text-sm text-muted">{e.d}</p>
            {e.points && (
              <ul className="mt-3 max-w-2xl space-y-2">
                {e.points.map((pt, k) => (
                  <li key={k} className="flex gap-3 text-sm leading-relaxed text-muted">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-blueprint" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </Section>
  )
}

function Stack({ t, lang }: { t: T; lang: Lang }) {
  return (
    <Section id="stack" kicker={t.stackSec.kicker} title={t.stackSec.title}>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {stack.map((g) => (
          <div data-build key={g.group.es} className="rounded-2xl border border-line bg-surface p-6">
            <p className="mb-4 font-display font-semibold">{g.group[lang]}</p>
            <div className="flex flex-wrap gap-2">
              {g.items.map((i, k) => (
                <span key={k} className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-sm">{typeof i === 'string' ? i : i[lang]}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Contact({ t }: { t: T }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(links.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* el portapapeles puede estar bloqueado */ }
  }
  return (
    <section id="contacto" className="px-[max(5vw,16px)] py-24 sm:py-32">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <p data-build className="mb-3 text-sm font-medium text-accent">{t.contact.kicker}</p>
          <h2 data-build className="font-display text-4xl font-semibold leading-tight text-balance sm:text-6xl">{t.contact.title}</h2>
          <p data-build className="mt-5 max-w-xl text-lg text-muted">{t.contact.sub}</p>
          <div data-build className="mt-9 flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm sm:text-base">{links.email}</span>
            <button onClick={copy} className="min-h-11 rounded-xl bg-accent px-5 text-sm font-medium text-white transition hover:brightness-110">
              {copied ? t.contact.copied : t.contact.copy}
            </button>
          </div>
          <div data-build className="mt-4 flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm sm:text-base">{links.phone}</span>
            <a href={links.whatsapp} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-[#25D366] px-5 text-sm font-medium text-[#08240f] transition hover:brightness-110">
              {t.contact.whatsapp}
            </a>
            <a href={links.tel} className="inline-flex min-h-11 items-center rounded-xl border border-line px-5 text-sm font-medium hover:border-muted">
              {t.contact.call}
            </a>
          </div>
          <div data-build className="mt-6 flex flex-wrap gap-3 text-sm">
            <a href={links.github} target="_blank" rel="noreferrer" className="min-h-11 rounded-xl border border-line px-4 py-3 hover:border-muted">github.com/RamiroHH</a>
            <a href={links.linkedin} target="_blank" rel="noreferrer" className="min-h-11 rounded-xl border border-line px-4 py-3 hover:border-muted">LinkedIn</a>
            <a href={links.cv} target="_blank" rel="noreferrer" className="min-h-11 rounded-xl border border-line px-4 py-3 hover:border-muted">CV (PDF)</a>
          </div>
        </div>

        {/* Los cursores vienen a girar alrededor de este círculo cuando termina la construcción */}
        <div className="mx-auto w-full max-w-[300px]">
          <div data-orbit className="relative grid aspect-square place-items-center">
            <div className="absolute inset-[12%] rounded-full border border-dashed border-line" />
            <div className="absolute inset-[30%] rounded-full border border-line/60" />
            <div data-build className="grid size-16 place-items-center rounded-2xl bg-accent font-display text-lg font-semibold text-white shadow-[0_0_60px_rgba(255,90,60,.45)]">
              RH
            </div>
          </div>
          <p data-build className="mt-2 text-center font-mono text-xs text-muted">{t.contact.orbit}</p>
        </div>
      </div>
    </section>
  )
}

function StatusBar({ status, t, onSkip, onReplay }: { status: EngineStatus; t: T; onSkip: () => void; onReplay: () => void }) {
  if (status.phase === 'off') return null
  const pct = status.total ? (status.built / status.total) * 100 : 0
  const msg =
    status.phase === 'orbit' ? t.status.booting
    : status.auto ? t.status.touring
    : status.phase === 'build' ? t.status.building
    : status.phase === 'idle' ? t.status.waiting
    : status.seconds && status.seconds < 45 ? t.status.done(status.agents, status.seconds.toFixed(1))
    : status.agents ? t.status.doneShort(status.agents)
    : null
  const finished = status.phase === 'done'
  return (
    <div className="fixed bottom-4 left-1/2 z-50 w-[min(92vw,520px)] -translate-x-1/2">
      <div className="flex items-center gap-3 rounded-full border border-line bg-surface/90 py-2 pr-2 pl-4 font-mono text-[11px] text-muted shadow-2xl backdrop-blur-md sm:text-xs">
        <span className="flex -space-x-1">
          {['#ff8fab', '#8fd3ff', '#b8f28f', '#ffd36e', '#c9a7ff'].map((c) => (
            <span key={c} className="size-2.5 rounded-full ring-2 ring-surface" style={{ background: c }} />
          ))}
        </span>
        <span className="hidden whitespace-nowrap sm:inline">{status.agents} {t.status.agents}</span>
        <span className="whitespace-nowrap text-ink">{status.built}/{status.total} {t.status.layers}</span>
        <span className="relative hidden h-1 flex-1 overflow-hidden rounded-full bg-line sm:block">
          <span className="absolute inset-y-0 left-0 bg-blueprint transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </span>
        <span className="flex-1 truncate sm:hidden">{msg}</span>
        <button
          onClick={finished ? onReplay : onSkip}
          className="ml-auto min-h-8 shrink-0 rounded-full bg-blueprint px-3 font-sans text-xs font-medium text-white"
        >
          {finished ? t.status.replay : t.status.skip}
        </button>
      </div>
      {msg && <p className="mt-2 hidden text-center font-mono text-[11px] text-muted sm:block">{msg}</p>}
    </div>
  )
}
