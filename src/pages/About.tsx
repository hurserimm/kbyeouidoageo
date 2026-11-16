import { Link } from 'react-router-dom'
import { useSite } from '../lib/site'
import { ArrowRight } from '../components/Icons'
import { Lines } from '../components/Lines'

const STEP_COLORS = ['bg-sun', 'bg-[#BDE8FB]', 'bg-[#FFD3C9]', 'bg-[#D7F0C8]', 'bg-[#E9DDFB]', 'bg-cream-deep']

export default function About() {
  const { settings: s } = useSite()
  return (
    <div>
      <section className="container-page pt-10 sm:pt-14">
        <p className="text-sm font-extrabold tracking-widest text-sky">ABOUT</p>
        <h1 className="mt-2 font-display text-5xl leading-tight sm:text-6xl">
          <Lines text={s.aboutTitle} />
        </h1>
        <p className="mt-6 max-w-2xl whitespace-pre-line text-lg leading-relaxed text-ink-soft">{s.aboutIntro}</p>
      </section>

      {s.aboutSteps.length > 0 && (
        <section className="container-page mt-16">
          <h2 className="section-title">{s.aboutStepsTitle}</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2">
            {s.aboutSteps.map((step, i) => (
              <li
                key={i}
                className={`animate-rise rounded-[2rem] p-7 sm:p-8 ${STEP_COLORS[i % STEP_COLORS.length]}`}
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <p className="font-display text-4xl">{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-4 text-xl font-extrabold">{step.title}</h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-ink/80">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {s.aboutInfo.length > 0 && (
        <section className="container-page mt-20">
          <h2 className="section-title">{s.aboutInfoTitle}</h2>
          <div className="card mt-8 divide-y divide-line">
            {s.aboutInfo.map((it, i) => (
              <div key={i} className="grid gap-1 px-6 py-5 sm:grid-cols-[10rem_1fr] sm:gap-6 sm:px-8">
                <p className="font-extrabold">{it.label}</p>
                <p className="whitespace-pre-line text-ink-soft">{it.value}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 text-center">
        <Link to="/market" className="btn-primary">
          상품 보러 가기 <ArrowRight />
        </Link>
      </div>
    </div>
  )
}
