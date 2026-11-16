import { Link } from 'react-router-dom'
import { EVENT } from '../lib/config'
import { ArrowRight } from '../components/Icons'

const STEPS = [
  {
    no: '01',
    title: '“우리도 가게를 열고 싶어!”',
    body: '시장 놀이를 하던 아이들이 진짜 물건을 팔아 보고 싶다는 이야기를 꺼냈어요. 아거반과 라무반이 힘을 합치기로 했어요.',
    color: 'bg-sun',
  },
  {
    no: '02',
    title: '무엇을 팔까? 함께 고르기',
    body: '친구들과 투표하고 이야기를 나누며 우리가 만들 수 있는 물건, 사람들이 좋아할 물건을 골랐어요.',
    color: 'bg-[#BDE8FB]',
  },
  {
    no: '03',
    title: '만들고, 세고, 이름 붙이기',
    body: '그림을 그리고 오리고 붙이며 상품을 만들었어요. 몇 개를 만들었는지 세어 보고 상품 이름과 설명도 직접 지었어요.',
    color: 'bg-[#FFD3C9]',
  },
  {
    no: '04',
    title: '보고, 사고, 전시회!',
    body: '완성한 물건을 전시하고, 가족들이 미리 주문한 물건을 아이들이 직접 포장해 전해 드려요.',
    color: 'bg-[#D7F0C8]',
  },
]

export default function About() {
  return (
    <div>
      <section className="container-page pt-10 sm:pt-14">
        <p className="text-sm font-extrabold tracking-widest text-sky">ABOUT</p>
        <h1 className="mt-2 font-display text-5xl leading-tight sm:text-6xl">
          아이들이 만든
          <br />
          작은 전시회이자 가게
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
          ‘보고사고전시회’는 {EVENT.hosts}이 함께 준비한 전시회예요. 아이들이 상품을 정하고, 만들고, 소개하는 모든 과정을 직접
          경험했어요. 물건 하나하나에 담긴 아이들의 생각을 함께 봐 주세요.
        </p>
      </section>

      <section className="container-page mt-16">
        <h2 className="section-title">준비한 과정</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.no} className={`animate-rise rounded-[2rem] p-7 sm:p-8 ${s.color}`} style={{ animationDelay: `${i * 80}ms` }}>
              <p className="font-display text-4xl">{s.no}</p>
              <h3 className="mt-4 text-xl font-extrabold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-ink/80">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container-page mt-20">
        <h2 className="section-title">행사 안내</h2>
        <div className="card mt-8 divide-y divide-line">
          {[
            ['일정', EVENT.dates],
            ['함께하는 반', EVENT.hosts],
            ['주문 방법', '온라인 상점에서 상품을 고르고 자녀 학급·이름을 적어 주문해요. (결제 없음, 모든 상품 0원)'],
            ['구매 제한', '상품마다 유아 1명당 주문할 수 있는 수량이 정해져 있어요. 준비한 수량이 모두 주문되면 품절돼요.'],
            ['상품 전달', '행사 기간에 아이 반으로 전달해요.'],
            ['주문 취소', '‘주문 조회 · 취소’ 메뉴에서 주문번호와 보호자 확인번호로 직접 취소할 수 있어요. (준비 시작 전까지)'],
          ].map(([k, v]) => (
            <div key={k} className="grid gap-1 px-6 py-5 sm:grid-cols-[10rem_1fr] sm:gap-6 sm:px-8">
              <p className="font-extrabold">{k}</p>
              <p className="text-ink-soft">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link to="/market" className="btn-primary">
            상품 보러 가기 <ArrowRight />
          </Link>
        </div>
      </section>
    </div>
  )
}
