import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

const shell = 'mx-auto w-full max-w-[1328px] px-5 sm:px-9 lg:px-12'

function SplashHomeLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <a
      href="/"
      aria-label="Fety home"
      className={className}
      onClick={(event) => {
        event.preventDefault()
        const base = import.meta.env.BASE_URL ?? '/'
        const path = base.endsWith('/') ? base : `${base}/`
        window.history.replaceState({}, '', path)
        document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' })
      }}
    >
      {children}
    </a>
  )
}
const primary = 'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-[7px] bg-ink px-5 text-sm font-medium text-white transition-colors hover:bg-[#303030] focus-visible:outline-ink'
const secondary = 'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-[7px] border border-control bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-line'
const panelTitle = 'text-[clamp(2.3rem,4.2vw,3.7rem)] leading-[1.02] font-semibold tracking-[-.055em]'
const label = 'font-mono text-xs font-medium uppercase tracking-[.15em]'

const paths = {
  arrow: 'M4 12h15m-6-6 6 6-6 6', external: 'M6 18 18 6M8 6h10v10', play: 'm9 5 11 7-11 7V5Z',
  check: 'm5 12 4 4L19 6', grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  chart: 'M3 3v18h18M7 15l5-5 4 3 5-6', calendar: 'M3 6h18v15H3zM3 10h18M8 3v5m8-5v5',
  wallet: 'M4 6h15v14H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13m2 7h3v5h-7v-5h4', target: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-5 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5 0h.01',
  key: 'M15 3a6 6 0 0 0-5 9L3 19v2h4v-2h3v-3l2-2a6 6 0 1 0 3-11Zm2 6h.01',
  devices: 'M13 16H3V4h16v5M8 20h5M17 11h5v10h-5z', user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3', x: 'm6 6 12 12M18 6 6 18',
  chevron: 'm6 9 6 6 6-6', spark: 'M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3 3m8 8 3 3M19 5l-3 3m-8 8-3 3',
  sliders: 'M4 7h16M4 17h16M8 4v6m8 4v6',
}
type Glyph = keyof typeof paths
function Icon({ name, size = 18 }: { name: Glyph; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={paths[name]} /></svg>
}

const views = [
  { name: 'Overview', icon: 'grid' },
  { name: 'Cash flow', icon: 'chart' },
  { name: 'Calendar', icon: 'calendar' },
  { name: 'Budget', icon: 'wallet' },
  { name: 'Goals', icon: 'target' },
] as const
type View = typeof views[number]['name']
const periods = [
  { name: 'This month', income: 5400, spending: 3119.5, amounts: [2000, 2150, 1640, 2700, 2420, 3350, 3010, 3260, 2920, 4180, 3790, 4620, 4100, 4510, 4280.5] },
  { name: 'Last month', income: 4900, spending: 3800, amounts: [900, 1510, 1400, 1940, 1820, 1190, 2460, 1940, 2180, 1960, 2290, 1700, 2300, 2230, 2000] },
]
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const formatMonth = (offset = 0) => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() - offset, 1).toLocaleDateString('en-US', { month: 'short' })
}

function FlowChart({ period, animated }: { period: number; animated: boolean }) {
  const data = periods[period]
  const points = data.amounts.map((amount, i) => `${i * 400 / (data.amounts.length - 1)},${117 - amount / 5000 * 112}`).join(' ')
  return <div className="rounded-xl border border-line bg-white p-3 sm:p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h4 className="text-sm font-semibold">Cash flow</h4>
      <span className="flex items-center gap-1.5 font-mono text-xs text-muted"><span className="size-2 rounded-[2px] bg-ink" /> Balance</span>
    </div>
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
      <div aria-hidden="true" className="flex flex-col justify-between pb-1 font-mono text-xs text-muted">{['$5k', '$3.75k', '$2.5k', '$1.25k', '$0'].map(t => <span key={t}>{t}</span>)}</div>
      <svg viewBox="0 0 400 124" preserveAspectRatio="none" className="h-[108px] w-full sm:h-[128px]" role="img" aria-label={`Illustrative cash flow for ${formatMonth(period)}, ending at ${money.format(data.amounts[data.amounts.length - 1])}`}>
        <polygon points={`0,121 ${points} 400,121`} fill="var(--color-surface)" className={animated ? 'motion-safe:animate-[feature-chart-fill_1.1s_ease-out_both]' : undefined} />
        {[5, 33, 61, 89, 117].map(y => <path key={y} d={`M0 ${y}H400`} stroke="var(--color-line)" />)}
        <polyline points={points} fill="none" stroke="var(--color-ink)" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" pathLength={1} className={animated ? '[stroke-dasharray:1] motion-safe:animate-[feature-chart-draw_1.45s_ease-out_both]' : undefined} />
      </svg>
      <span />
      <div className="flex justify-between font-mono text-xs text-muted"><span>{formatMonth(period)} 1</span><span>10</span><span>20</span><span>{new Date(new Date().getFullYear(), new Date().getMonth() - period + 1, 0).getDate()}</span></div>
    </div>
  </div>
}

const monthlyItems = [
  { title: 'Groceries', emoji: '🛒', value: [340, 290], max: 500 },
  { title: 'Dining out', emoji: '🍽️', value: [155, 128], max: 220 },
  { title: 'Transport', emoji: '🚙', value: [95, 110], max: 180 },
]
const savingItems = [
  { title: 'Emergency fund', emoji: '🛡️', value: [2400, 2000], max: 3000 },
  { title: 'Summer trip', emoji: '🏖️', value: [780, 650], max: 1200 },
]
const events = [
  { day: 1, title: 'Rent', value: -1400 },
  { day: 15, title: 'Payday', value: 2700 },
  { day: 15, title: 'Groceries', value: -54 },
  { day: 15, title: 'Phone bill', value: -70 },
  { day: 24, title: 'Internet', value: -65 },
]
const upcomingBills = events.reduce((total, event) => total + Math.max(0, -event.value), 0)
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function WorkspacePanel({ view, period, animated = false, showOpeningBalance = true }: { view: View; period: number; animated?: boolean; showOpeningBalance?: boolean }) {
  const data = periods[period]
  const balance = data.amounts[data.amounts.length - 1]
  const spendable = Math.max(0, balance - upcomingBills)
  const cashFlow = view === 'Cash flow'
  return view === 'Overview' || view === 'Cash flow' ? <>
          {view === 'Overview' && <div className="mb-2 flex flex-wrap items-end justify-between gap-x-3 gap-y-1 rounded-lg bg-safe px-3 py-2.5 text-ink sm:px-4">
            <div><p className={label}>Sample spending power</p><p className="mt-1 text-[clamp(28px,3.5vw,44px)] leading-none tracking-[-.035em] tabular-nums">{money.format(spendable)}</p></div>
            <p className="text-sm">After {dollars.format(upcomingBills)} in sample bills</p>
          </div>}
          <div className={`mb-3 grid ${cashFlow ? '@container grid-cols-3 gap-1.5 sm:gap-2' : 'grid-cols-2 gap-2 sm:grid-cols-3'}`}>
            {[
              { title: 'Balance', value: balance, positive: balance > 0 },
              { title: 'Income', value: data.income, positive: data.income > 0 },
              { title: 'Spending', value: data.spending, positive: false },
            ].map(({ title, value, positive }) => <div className={`min-w-0 rounded-lg border border-line bg-paper py-2.5 ${cashFlow ? 'px-1.5 @min-[360px]:px-2.5' : 'px-2 sm:px-2.5'}`} key={title}><div className="text-sm text-muted">{title}</div><div className={`mt-0.5 leading-tight tracking-[-.02em] tabular-nums ${cashFlow ? 'text-[length:clamp(.875rem,3.75cqw,1.4375rem)] whitespace-nowrap' : 'text-[clamp(15px,1.6vw,23px)]'} ${positive ? 'text-clear-type' : ''}`}>{money.format(value)}</div></div>)}
          </div>
          <FlowChart period={period} animated={animated} />
          {cashFlow && showOpeningBalance && <p className="mt-2 text-sm text-muted">Opening balance for {formatMonth(period)}: {money.format(data.amounts[0])}</p>}
        </> : view === 'Calendar' ?
          <div className="min-h-[240px] rounded-xl border border-line bg-white p-3 sm:p-4">
            <h4 className="mb-3 text-sm font-bold">{formatMonth(period)} · Scheduled in this sample month</h4>
            {events.map(({ day, title, value }, i) => <div key={title} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-t border-line py-3 text-sm sm:gap-3 ${animated ? 'motion-safe:animate-[feature-event_850ms_ease-out]' : ''}`} style={animated ? { animationDelay: `${i * 260}ms` } : undefined}><span className="rounded-[2px] bg-scheduled px-2 py-1 font-mono">{day}</span><span>{title}</span><span className="font-mono tabular-nums">{value > 0 ? '+' : '−'}{money.format(Math.abs(value))}</span></div>)}
          </div> :
          <div className="min-h-[240px] space-y-4 rounded-xl border border-line bg-white p-3 sm:p-4">
            {(view === 'Budget' ? monthlyItems : savingItems).map(({ title, value, max }, i) => {
              const amount = value[period]
              const remaining = max - amount
              const isGoal = view === 'Goals'
              return <div key={title}>
                <div className="mb-2 flex flex-wrap justify-between gap-x-2 text-sm"><span className="font-semibold">{title}</span><span className="font-mono text-muted">{dollars.format(amount)} / {dollars.format(max)}</span></div>
                <div role="progressbar" aria-label={title} aria-valuenow={Math.min(amount, max)} aria-valuemax={max} className="h-2 overflow-hidden rounded-full bg-line"><div className={`h-full origin-left rounded-full transition-[width] duration-[400ms] ease-out ${isGoal ? 'bg-later' : 'bg-[#2e8f66]'} ${animated ? 'motion-safe:animate-[feature-fill_1s_ease-out_both]' : ''}`} style={{ width: `${Math.min(amount / max, 1) * 100}%`, animationDelay: animated ? `${i * 125}ms` : undefined }} /></div>
                {!isGoal && <p className={`mt-1.5 text-sm ${remaining < 0 ? 'text-trouble-type' : remaining <= max * .1 ? 'text-caution-type' : 'text-clear-type'}`}>{dollars.format(Math.abs(remaining))} {remaining < 0 ? 'over' : 'left'}</p>}
              </div>
            })}
          </div>
}

function Dashboard({ view, setView, period, setPeriod, embedded = false }: {
  view: View; setView: (view: View) => void; period: number; setPeriod: (period: number) => void; embedded?: boolean;
}) {
  return <div className={`bg-paper ${embedded ? 'rounded-[5px] border border-line' : 'overflow-hidden rounded-xl border border-line'}`}>
    {!embedded && <div className="flex min-h-11 items-center justify-between gap-3 border-b border-line bg-white px-3.5 sm:px-4">
      <div className="flex items-center gap-1.5" aria-hidden="true">{['bg-ink', 'bg-control', 'bg-line'].map(c => <span key={c} className={`size-2 rounded-[2px] ${c}`} />)}</div>
      <span className="flex items-center gap-1.5 font-mono text-xs text-muted"><Icon name="lock" size={12} /> Fety workspace</span>
      <span className="rounded border border-line px-2 py-0.5 font-mono text-xs font-medium text-muted">DEMO</span>
    </div>}
    <div className="grid min-w-0 md:grid-cols-[126px_minmax(0,1fr)] xl:grid-cols-[138px_minmax(0,1fr)]">
      <aside className="min-w-0 border-b border-line bg-white px-2 md:border-r md:border-b-0 md:px-2.5 md:pt-3.5">
        <div aria-hidden="true" className="hidden px-3 pt-1 pb-4 font-mark text-[42px] leading-none md:block">F</div>
        <nav aria-label="Demo workspace views" className="flex flex-wrap gap-x-0.5 md:grid">
          {views.map(({ name, icon }) => <button type="button" key={name} aria-pressed={view === name} onClick={() => setView(name)} className={`flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-medium md:w-full ${view === name ? 'bg-line text-ink' : 'text-muted hover:bg-surface'}`}><Icon name={icon} size={15} />{name}</button>)}
        </nav>
      </aside>
      <div className="min-w-0 bg-surface p-3 sm:p-4 xl:p-[18px]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <h3 className="text-[23px] leading-tight font-semibold tracking-[-.025em]">{view}</h3>
          <select aria-label="Demo period" value={period} onChange={e => setPeriod(Number(e.target.value))} className="min-h-11 max-w-full rounded-md border border-control bg-white px-2 text-sm text-ink">
            {periods.map((range, i) => <option key={range.name} value={i}>{range.name}</option>)}
          </select>
        </div>
        <WorkspacePanel view={view} period={period} />
      </div>
    </div>
  </div>
}

export type OnboardingScreen = 'choose' | 'account' | 'license' | 'license-setup' | 'sync' | 'local'
type Screen = OnboardingScreen | 'purchase'
const tileColors = {
  mint: { surface: 'bg-tile-mint', badge: 'bg-clear' },
  amber: { surface: 'bg-tile-amber', badge: 'bg-safe' },
  periwinkle: { surface: 'bg-tile-periwinkle', badge: 'bg-later' },
  citrus: { surface: 'bg-tile-citrus', badge: 'bg-scheduled' },
}
type TileColor = keyof typeof tileColors

const routes = [
  { screen: 'purchase', index: '01', icon: 'wallet', chip: 'NEW TO FETY', title: 'Purchase access', body: 'Buy Fety Core once for lifetime access. No subscription or account required.', action: 'Preview checkout', color: 'mint' },
  { screen: 'license', index: '02', icon: 'key', chip: 'ALREADY PURCHASED', title: 'Redeem a license', body: 'Use a license from Fety, Etsy, or Gumroad, then choose whether to set up with or without an account.', action: 'Use a license key', color: 'amber' },
  { screen: 'sync', index: '03', icon: 'devices', chip: 'RETURNING DEVICE', title: 'Sync another device', body: 'Bring your existing planner to a new device with the sync code in your profile. No login needed.', action: 'Use a sync code', color: 'periwinkle' },
] as const

const licenseSources = [
  { name: 'Fety', instructions: 'Check your Fety purchase confirmation for your license key and redemption instructions.' },
  { name: 'Etsy', instructions: 'Find your key in the PDF or message from your Etsy purchase, then enter it below.' },
  { name: 'Gumroad', instructions: 'Check your Gumroad receipt for your license key and follow the activation instructions in your purchase.' },
] as const

type FeatureColor = TileColor | 'coral'
type Feature = { id: string; icon: Glyph; title: string; body: string; points: string[]; view: View; color: FeatureColor }
const features: Feature[] = [
  { id: 'cash-flow', icon: 'chart', title: 'Cash flow, in focus', body: 'Your balance is only a snapshot. See how income and spending change it throughout the month, so you can spot the weeks when money gets tight.', points: ['See balance, income, and spending together', 'Compare this month with last month'], view: 'Cash flow', color: 'citrus' },
  { id: 'calendar', icon: 'calendar', title: 'A calendar for your money', body: 'See payday, bills, and recurring expenses on one timeline. When you know what’s due before your next paycheck, it’s easier to decide what can wait.', points: ['See paydays and bills in date order', 'Check the amount for each scheduled item'], view: 'Calendar', color: 'amber' },
  { id: 'budget', icon: 'wallet', title: 'Budgets that fit real life', body: 'Give everyday spending a limit that makes sense for you. See how much of each budget you’ve used and what’s left before you spend again.', points: ['Set limits for categories like groceries and dining', 'See what’s left or where you’ve gone over'], view: 'Budget', color: 'mint' },
  { id: 'goals', icon: 'target', title: 'Savings with a purpose', body: 'Whether you’re building a buffer or saving for a trip, give it a target. See what you’ve put aside so far and how far you have to go.', points: ['Track more than one savings goal', 'See your saved amount against each target'], view: 'Goals', color: 'periwinkle' },
]

const selectedDay = 15
const dayEvents = events.filter(event => event.day === selectedDay)
const frameStyle = 'min-w-0 rounded-xl border border-[#d1d1d1] bg-white'
const balanceKey = [
  { name: 'Positive', swatch: 'bg-[#ccecdf]', ink: 'text-[#193a2d]' },
  { name: 'Zero', swatch: 'bg-[#ffe7a8]', ink: 'text-[#593900]' },
  { name: 'Negative', swatch: 'bg-[#fcb6ac]', ink: 'text-[#65251c]' },
] as const
const sampleBalanceStates: Partial<Record<number, 1 | 2>> = { 6: 1, 11: 1, 12: 2, 13: 2, 24: 2, 25: 1 }

function monthCalendar(period: number) {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth() - period, 1)
  const length = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
  return {
    title: start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    offset: start.getDay(), length,
  }
}

function CalendarGrid({ period, compact = false, animate = false }: { period: number; compact?: boolean; animate?: boolean }) {
  const { offset, length } = monthCalendar(period)
  return <div aria-hidden="true">
    <div className="mb-1 grid grid-cols-7 text-center font-mono text-xs text-muted">
      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => <span key={i}>{day}</span>)}
    </div>
    <div className="grid grid-cols-7 gap-[3px] sm:gap-1">
      {Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, i) => {
        const day = i - offset + 1
        if (day < 1 || day > length) return <span key={i} />
        const selected = day === selectedDay
        const status = balanceKey[sampleBalanceStates[day] ?? 0]
        return <span key={i} className={`relative rounded-[5px] px-1 py-0.5 font-semibold sm:px-1.5 ${compact ? 'min-h-7 text-xs sm:min-h-9' : 'min-h-8 text-sm sm:min-h-10'} ${selected ? 'bg-ink text-white ring-2 ring-inset ring-later' : `${status.swatch} ${status.ink}`} ${selected && animate ? 'motion-safe:animate-[dashboard-select_1.55s_ease-out]' : ''}`}>
          {day}
          {events.some(event => event.day === day) && <span className={`absolute right-1 bottom-1 size-1.5 rounded-full ${selected ? 'bg-later' : 'bg-clear-type'}`} />}
        </span>
      })}
    </div>
  </div>
}

function DayTransactions({ compact = false }: { compact?: boolean }) {
  return <ul className={compact ? 'space-y-2' : 'divide-y divide-white/20'}>
    {dayEvents.map(({ title, value }) => <li key={title} className={`flex items-center justify-between gap-2 text-sm ${compact ? '' : 'py-2'}`}>
      <span className="flex items-center gap-2"><span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${value > 0 ? 'bg-clear' : 'bg-safe'}`} />{title}</span>
      <span className={`shrink-0 font-mono tabular-nums ${value > 0 ? (compact ? 'text-clear-type' : 'text-tile-mint') : ''}`}>{value > 0 ? '+' : '−'}{dollars.format(Math.abs(value))}</span>
    </li>)}
  </ul>
}

function CalendarZoom({ period, animated }: { period: number; animated: boolean }) {
  const { title, length, offset } = monthCalendar(period)
  const index = offset + selectedDay - 1
  const origin = {
    '--day-x': `${((index % 7) + .5) / 7 * 100}%`,
    '--day-y': `${(Math.floor(index / 7) + .5) / Math.ceil((offset + length) / 7) * 100}%`,
  } as CSSProperties
  return <div className={`${frameStyle} overflow-hidden`}>
    <div className="flex min-h-11 items-center justify-between gap-2 border-b border-line px-3 text-sm font-semibold sm:px-4">
      <span className="flex items-center gap-2"><Icon name="calendar" size={16} />{title}</span><span className="text-muted">Monthly</span>
    </div>
    <div className="relative m-3 sm:m-4">
      <CalendarGrid period={period} />
      <div className={`absolute top-1/2 left-1/2 w-[80%] max-w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-later bg-ink px-3 py-2.5 text-white shadow-[0_12px_28px_#11111130] sm:px-4 ${animated ? 'motion-safe:animate-[calendar-zoom_1.85s_cubic-bezier(.22,.8,.25,1)_both]' : ''}`} style={origin}>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2"><strong className="text-base">{formatMonth(period)} {selectedDay}</strong><span className="text-sm text-[#ddd]">{dayEvents.length} transactions</span></div>
        <DayTransactions />
      </div>
    </div>
  </div>
}

function PreviewBar({ value, max, name, color, animated = true, delay = 0 }: { value: number; max: number; name: string; color: string; animated?: boolean; delay?: number }) {
  const ratio = Math.min(value / max, 1)
  return <div role="progressbar" aria-label={name} aria-valuenow={Math.min(value, max)} aria-valuemin={0} aria-valuemax={max} className="h-2.5 overflow-hidden rounded-full bg-line">
    <div className={`h-full origin-left rounded-full ${color} ${animated ? 'motion-safe:animate-[feature-fill_1.15s_cubic-bezier(.22,.8,.25,1)_both]' : ''}`} style={{ width: `${ratio * 100}%`, animationDelay: `${delay}ms` }} />
  </div>
}

function ProgressTiles({ goals, period, animated }: { goals: boolean; period: number; animated: boolean }) {
  return <div className="grid min-w-0 gap-3 sm:grid-cols-2">
    {(goals ? savingItems : monthlyItems.slice(0, 2)).map(({ title, emoji, value, max }, i) => {
      const amount = value[period]
      const remaining = Math.abs(max - amount)
      const percent = Math.round(amount / max * 100)
      return <div key={title} className={`${frameStyle} p-4`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="flex items-center gap-2 font-semibold"><span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-md text-base leading-none ${goals ? '' : 'bg-surface'}`}>{emoji}</span>{title}</p>
          {goals && <span className="rounded-full bg-tile-mint px-2 py-1 text-xs font-semibold text-forest">{percent}% funded</span>}
        </div>
        <p className="mt-4 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 tabular-nums"><strong className="text-[28px] leading-none font-medium tracking-[-.045em]">{dollars.format(amount)}</strong><span className="text-sm text-muted">of {dollars.format(max)}</span></p>
        <div className="mt-3"><PreviewBar value={amount} max={max} name={title} color={goals ? 'bg-[#795ce5]' : 'bg-[#2e8f66]'} animated={animated} delay={i * 160} /></div>
        <p className="mt-2 text-sm text-muted">{dollars.format(remaining)} {goals ? 'to go' : amount > max ? 'over budget' : 'left'}</p>
      </div>
    })}
  </div>
}

function usePreviewMotion() {
  const frame = useRef<HTMLElement>(null)
  const [run, setRun] = useState(false)
  useEffect(() => {
    const element = frame.current
    if (!element || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      setRun(true)
      observer.disconnect()
    }, { threshold: .45 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return { frame, run }
}

function FeaturePreview({ feature, period }: { feature: Feature; period: number }) {
  const { frame, run } = usePreviewMotion()
  return <figure ref={frame} className="min-w-0">
    {feature.view === 'Cash flow' ? <div className={`${frameStyle} p-3 sm:p-4`}><WorkspacePanel view="Cash flow" period={period} animated={run} showOpeningBalance={false} /></div>
      : feature.view === 'Calendar' ? <CalendarZoom period={period} animated={run} />
      : <ProgressTiles goals={feature.view === 'Goals'} period={period} animated={run} />}
  </figure>
}

function FeatureLabel({ number, name, icon, color }: { number: number; name: string; icon: Glyph; color: FeatureColor }) {
  const badge = color === 'coral' ? 'bg-[#ff6f5e]' : tileColors[color].badge
  return <div className="mb-4 flex items-center gap-3">
    <span className={`grid size-10 place-items-center rounded-lg ${badge}`}><Icon name={icon} size={20} /></span>
    <span className={`${label} text-muted`}>{String(number).padStart(2, '0')} / {name}</span>
  </div>
}

function WorkspaceFeatures({ period, onOpenDemo }: { period: number; onOpenDemo: () => void }) {
  return <section id="features" aria-labelledby="features-title" className={`${shell} scroll-mt-4 py-14 sm:py-20`}>
    <div className="@container mb-8 sm:mb-11">
      <p className={`${label} mb-3 text-muted`}>Inside the workspace</p>
      <h2 id="features-title" className="text-[length:clamp(.75rem,4.55cqw,3.7rem)] leading-[1.02] font-semibold tracking-[-.055em] whitespace-nowrap">See where your money goes. Plan where it goes next.</h2>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">Take a closer look at Fety's tools that help you manage your money.</p>
    </div>
    {features.map((feature, i) => <section key={feature.id} aria-labelledby={`feature-${feature.id}`} className="grid min-w-0 items-center gap-5 border-t border-splash-divider py-8 sm:gap-8 sm:py-11 lg:grid-cols-12 lg:gap-10">
      <div className={`min-w-0 lg:col-span-5 ${i % 2 === 0 ? '' : 'lg:order-2'}`}>
        <FeatureLabel number={i + 1} name={feature.view} icon={feature.icon} color={feature.color} />
        <h3 id={`feature-${feature.id}`} className="text-[clamp(1.75rem,3vw,2.65rem)] leading-[1.05] font-semibold tracking-[-.045em]">{feature.title}</h3>
        <p className="mt-3 max-w-[42ch] text-base leading-relaxed text-muted">{feature.body}</p>
        <ul className="mt-4 space-y-2 text-sm">
          {feature.points.map(point => <li key={point} className="flex items-start gap-2"><span className="pt-0.5 text-forest"><Icon name="check" size={16} /></span>{point}</li>)}
        </ul>
        <button type="button" onClick={onOpenDemo} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-ink underline-offset-4 hover:underline">Check out the {feature.view.toLowerCase()} in the demo <Icon name="arrow" size={15} /></button>
      </div>
      <div className="min-w-0 lg:col-span-7"><FeaturePreview feature={feature} period={period} /></div>
    </section>)}
  </section>
}

const insightTabs = [
  { id: 'accounts', title: 'Accounts' },
  { id: 'affordability', title: 'Affordability' },
  { id: 'spending', title: 'Spending' },
  { id: 'income', title: 'Income' },
] as const

function InsightScene({ id, period }: { id: typeof insightTabs[number]['id']; period: number }) {
  const data = periods[period]
  const balance = data.amounts[data.amounts.length - 1]
  if (id === 'accounts') {
    const points = data.amounts.map((value, i) => `${i * 400 / (data.amounts.length - 1)},${112 - value / 5000 * 100}`).join(' ')
    return <div className="motion-safe:animate-[preview-enter_420ms_ease-out_both]">
      <p className="text-sm font-medium text-muted">Ending balance</p>
      <p className="mt-1 text-4xl leading-none tracking-[-.05em] text-clear-type tabular-nums">{money.format(balance)}</p>
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true" className="mt-3 h-24 w-full">
        {[16, 46, 76, 106].map(y => <path key={y} d={`M0 ${y}h400`} stroke="#dedede" strokeDasharray="4 5" />)}
        <polygon points={`0,116 ${points} 400,116`} fill="var(--color-tile-mint)" className="motion-safe:animate-[feature-chart-fill_1s_ease-out_both]" />
        <polyline points={points} fill="none" stroke="var(--color-clear-type)" strokeWidth="2" vectorEffect="non-scaling-stroke" pathLength={1} className="[stroke-dasharray:1] motion-safe:animate-[feature-chart-draw_1.25s_ease-out_both]" />
      </svg>
      <div className="mt-2 flex justify-between border-b border-line pb-2 text-xs text-muted"><span>{formatMonth(period)} 1</span><span>Month end</span></div>
      <div className="mt-2 flex items-center justify-between gap-2 text-sm font-semibold"><span>Checking</span><span className="tabular-nums">{money.format(balance)}</span></div>
    </div>
  }
  if (id === 'affordability') return <div className="motion-safe:animate-[preview-enter_420ms_ease-out_both]">
    <div className="rounded-xl bg-safe p-4 text-ink sm:p-5">
      <p className={label}>Safe to spend</p>
      <p className="mt-2 text-[clamp(2.25rem,4vw,3.5rem)] leading-none tracking-[-.055em] tabular-nums">{money.format(Math.max(0, balance - upcomingBills))}</p>
      <p className="mt-2 text-sm">After upcoming sample bills</p>
    </div>
    <div className="mt-3 grid grid-cols-2 gap-2">
      {[['Balance', balance], ['Upcoming bills', upcomingBills]].map(([title, value]) => <div key={title} className="min-w-0 rounded-lg border border-line p-2.5 sm:p-3"><p className="text-sm text-muted">{title}</p><p className="mt-1 text-base font-semibold tabular-nums">{money.format(Number(value))}</p></div>)}
    </div>
  </div>

  const income = id === 'income'
  const items = income ? [
    { name: 'Paychecks', value: data.income * .8, color: 'bg-clear-type' },
    { name: 'Freelance', value: data.income * .2, color: 'bg-[#527bd5]' },
  ] : [
    { name: 'Rent', value: 1400, color: 'bg-clear-type' },
    { name: 'Groceries', value: monthlyItems[0].value[period], color: 'bg-[#527bd5]' },
    { name: 'Dining out', value: monthlyItems[1].value[period], color: 'bg-[#795ce5]' },
  ]
  const total = income ? data.income : data.spending
  return <div className="motion-safe:animate-[preview-enter_420ms_ease-out_both]">
    <p className="text-sm font-medium text-muted">{income ? 'Monthly income' : 'Monthly spending'}</p>
    <p className="mt-1 text-4xl leading-none tracking-[-.05em] tabular-nums">{money.format(total)}</p>
    <div className="mt-4 space-y-3">
      {items.map(({ name, value, color }, i) => <div key={name}>
        <p className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-sm font-semibold"><span>{name}</span><span className="tabular-nums">{dollars.format(value)} <span className="font-normal text-muted">· {Math.round(value / total * 100)}%</span></span></p>
        <PreviewBar name={`${name} share`} value={value} max={total} color={color} delay={i * 130} />
      </div>)}
    </div>
  </div>
}

function InsightsWalkthrough({ period }: { period: number }) {
  const frame = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, setVisible] = useState(false)
  const { id, title } = insightTabs[active]

  useEffect(() => {
    const element = frame.current
    if (!element || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .25 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!playing || !visible) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (preference.matches) return
    const onMotionChange = () => { if (preference.matches) setPlaying(false) }
    preference.addEventListener('change', onMotionChange)
    const timer = window.setInterval(() => setActive(current => (current + 1) % insightTabs.length), 2900)
    return () => {
      window.clearInterval(timer)
      preference.removeEventListener('change', onMotionChange)
    }
  }, [playing, visible])

  return <section id="insights" aria-labelledby="insights-title" className={`${shell} scroll-mt-4 pb-14 sm:pb-20`}>
    <div className="grid min-w-0 items-center gap-7 border-t border-splash-divider pt-8 sm:pt-11 md:grid-cols-[minmax(0,_.78fr)_minmax(0,_1.22fr)] lg:gap-14">
      <div className="min-w-0">
        <FeatureLabel number={5} name="Insights" icon="spark" color="coral" />
        <h2 id="insights-title" className={panelTitle}>Get the full picture.</h2>
        <p className="mt-4 max-w-[41ch] text-base leading-relaxed text-muted sm:text-lg">Look at your accounts, spending room, expenses, and income in one place. Choose any tab to stop the rotation and explore at your own pace.</p>
      </div>
      <figure ref={frame} className={`${frameStyle} p-3 sm:p-4`}>
            <div role="tablist" aria-label="Insights views" className="grid grid-cols-2 gap-px rounded-lg border border-line bg-surface p-0.5 min-[1050px]:grid-cols-4">
              {insightTabs.map((tab, i) => <button key={tab.id} id={`insights-tab-${tab.id}`} type="button" role="tab" aria-selected={i === active} aria-controls={`insights-panel-${tab.id}`} tabIndex={i === active ? 0 : -1}
                onFocus={() => setPlaying(false)} onClick={() => { setPlaying(false); setActive(i) }}
                onKeyDown={event => {
                  const count = insightTabs.length
                  const next = event.key === 'ArrowRight' ? (i + 1) % count : event.key === 'ArrowLeft' ? (i + count - 1) % count : event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : null
                  if (next === null) return
                  event.preventDefault()
                  setPlaying(false)
                  setActive(next)
                  document.getElementById(`insights-tab-${insightTabs[next].id}`)?.focus()
                }}
                className={`min-h-11 rounded-md px-1 py-2 text-sm font-semibold ${i === active ? 'bg-white text-ink ring-1 ring-inset ring-control' : 'text-muted hover:bg-white'}`}>
                {tab.title}
              </button>)}
            </div>
            <div className="mt-3 sm:mt-4">
              {insightTabs.map((tab, i) => <div key={tab.id} id={`insights-panel-${tab.id}`} role="tabpanel" aria-labelledby={`insights-tab-${tab.id}`} hidden={i !== active} tabIndex={0} onFocus={() => setPlaying(false)}
                className="min-h-[296px] min-w-0 rounded-lg border border-line p-3 sm:p-4">
                {i === active && <>
                  <h3 className="mb-3 text-base font-semibold tracking-tight">{title}</h3>
                  <InsightScene id={id} period={period} />
                </>}
              </div>)}
            </div>
      </figure>
    </div>
  </section>
}

function DashboardPreview({ period }: { period: number }) {
  const data = periods[period]
  const month = monthCalendar(period)
  const previousPoint = Math.round((selectedDay - 2) / (month.length - 1) * (data.amounts.length - 1))
  const startingBalance = data.amounts[previousPoint]
  const endingBalance = startingBalance + dayEvents.reduce((total, event) => total + event.value, 0)
  const spendable = Math.max(0, data.amounts[data.amounts.length - 1] - upcomingBills)
  return <figure className="min-w-0">
    <div className={`${frameStyle} overflow-hidden`} aria-label="Fety dashboard mockup">
      <div className="@container/dashboard bg-surface p-2.5 sm:p-3.5">
        <div className="grid min-w-0 gap-2.5 @min-[440px]/dashboard:grid-cols-[minmax(0,1fr)_minmax(168px,_.5fr)]">
          <div className="@container min-w-0 rounded-lg border border-line bg-white p-2 sm:p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm @min-[350px]:text-base"><strong>{month.title}</strong><span className="text-muted">Monthly</span></div>
            <CalendarGrid period={period} compact animate />
            <ul aria-label="Calendar balance key" className="mt-2 flex flex-nowrap items-center justify-between gap-1.5 text-[length:clamp(.75rem,3.8cqw,.875rem)] whitespace-nowrap text-muted">
              {balanceKey.map(({ name, swatch }) => <li key={name} className="flex items-center gap-1"><span aria-hidden="true" className={`size-2 shrink-0 rounded-[3px] ${swatch}`} /><span>{name}<span className="sr-only @min-[306px]:not-sr-only"> balance</span></span></li>)}
            </ul>
          </div>
          <div className="min-w-0 rounded-lg border border-line bg-white p-2.5 sm:p-3">
            <p className="mb-2 border-b border-line pb-2 text-sm font-semibold">{formatMonth(period)} {selectedDay} · Day details</p>
            <div className="motion-safe:animate-[preview-enter_520ms_ease-out_400ms_both]">
              <dl className="rounded-md bg-surface px-2.5 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm"><dt className="text-muted">Starting balance</dt><dd className="font-semibold tabular-nums">{money.format(startingBalance)}</dd></div>
              </dl>
              <div className="my-3 px-1"><DayTransactions compact /></div>
              <dl className="rounded-md bg-tile-mint px-2.5 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm text-forest"><dt>Ending balance</dt><dd className="font-semibold tabular-nums">{money.format(endingBalance)}</dd></div>
              </dl>
            </div>
          </div>
        </div>
        <div className="mt-2.5 rounded-lg border border-line bg-white p-2 sm:p-3">
          <p className="mb-2 text-sm font-semibold">At a glance</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-md bg-tile-amber p-2 sm:p-2.5"><p className="text-sm font-medium">Safe to spend</p><p className="mt-0.5 text-base font-semibold tracking-tight tabular-nums @min-[440px]/dashboard:text-xl">{money.format(spendable)}</p></div>
            <div className="rounded-md bg-surface p-2 sm:p-2.5"><p className="text-sm font-medium text-muted">Upcoming bills</p><p className="mt-0.5 text-base font-semibold tracking-tight tabular-nums @min-[440px]/dashboard:text-xl">{money.format(upcomingBills)}</p></div>
          </div>
        </div>
      </div>
    </div>
  </figure>
}

function Modal({ children, close, wide }: { children: ReactNode; close: () => void; wide: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
      opener?.focus()
    }
  }, [])
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === ref.current) close() }} className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-auto rounded-xl bg-white text-ink shadow-2xl backdrop:bg-ink/60 ${wide ? 'max-w-[800px]' : 'max-w-[520px]'}`}>
    <div className="relative p-5 sm:p-8">
      <button aria-label="Close dialog" onClick={close} className="absolute top-3 right-3 grid size-11 place-items-center rounded-lg text-muted hover:bg-surface"><Icon name="x" /></button>
      {children}
    </div>
  </dialog>
}

export type BrandedSplashGeneralProps = {
  onGetStarted: () => void;
  onExploreDemo: () => void;
  onLogin: () => void;
  syncConnect?: ReactNode;
  licensePanel?: ReactNode;
  licenseGateNote?: string | null;
  pendingOnboarding?: OnboardingScreen | null;
  onPendingOnboardingHandled?: () => void;
  /** Planner already set up on this device — simplify splash CTAs. */
  activePlannerOnDevice?: boolean;
  onBackToDashboard?: () => void;
};

function onboardingBackTarget(screen: OnboardingScreen): OnboardingScreen {
  if (screen === 'license-setup') return 'license';
  if (screen === 'account' || screen === 'local') return 'license-setup';
  return 'choose';
}

function OnboardingModalBack({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-4 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold text-muted transition-colors hover:bg-surface hover:text-ink"
    >
      Back
    </button>
  );
}

function Onboarding({
  screen,
  open,
  actions,
  onTryDemo,
  syncConnect,
  licensePanel,
  licenseGateNote,
  hideTryDemo = false,
  onBackToPrevious,
}: {
  screen: OnboardingScreen;
  open: (s: Screen | null) => void;
  actions: BrandedSplashGeneralProps;
  onTryDemo: () => void;
  syncConnect?: ReactNode;
  licensePanel?: ReactNode;
  licenseGateNote?: string | null;
  hideTryDemo?: boolean;
  onBackToPrevious?: () => void;
}) {
  const [source, setSource] = useState(0)
  const vendor = licenseSources[source]
  const content: Record<OnboardingScreen, { title: string; body: string }> = {
    choose: { title: 'How are you getting started?', body: 'Pick the path that matches how you’re using Fety.' },
    account: { title: 'Start with an account', body: 'Create your workspace or sign in with your existing account.' },
    license: { title: 'Redeem a license', body: 'Choose where you purchased Fety. Redeem your real key outside this preview, or use a sample license to try the next step.' },
    'license-setup': { title: 'Choose how to use Fety', body: 'After redeeming a license, you can set up with an account or use Fety on this device without one. No real license was redeemed in this preview.' },
    sync: { title: 'Sync another device', body: 'Use your existing sync code to bring your planner to this device. You don’t need to sign in.' },
    local: { title: 'Use Fety without an account', body: 'Set up Fety on this device without creating an email and password.' },
  }
  const showBack = screen !== 'choose';
  return <>
    {showBack ? (
      <OnboardingModalBack
        onClick={() => {
          if (onBackToPrevious) onBackToPrevious();
          else open(onboardingBackTarget(screen));
        }}
      />
    ) : null}
    <p className={`${label} mb-2 pr-10 text-muted`}>Getting started</p>
    <h2 id="modal-title" className="pr-9 text-3xl leading-tight font-semibold tracking-[-.04em]">{content[screen].title}</h2>
    <p className="mt-3 text-muted">{content[screen].body}</p>
    <div className="mt-5 space-y-3">
      {screen === 'choose' && <>
        {routes.map(({ screen: path, title, icon }) => <button key={path} onClick={() => open(path)} className="flex min-h-[58px] w-full items-center gap-3 rounded-lg border border-line p-2.5 text-left text-sm font-semibold hover:bg-surface"><span className="grid size-8 place-items-center rounded-md bg-line"><Icon name={icon} size={16} /></span><span className="flex-1">{title}</span><Icon name="arrow" size={16} /></button>)}
      </>}
      {screen === 'account' && <>
        <div className="rounded-lg bg-surface p-4 text-sm text-muted">Choose <strong>Log in</strong> if you already have an account, or <strong>Get started</strong> to set up your planner.</div>
        <button type="button" className={primary} onClick={() => { open(null); actions.onLogin() }}>Continue to log in <Icon name="arrow" size={16} /></button>
      </>}
      {screen === 'local' && <>
        <p className="rounded-lg bg-surface p-4 text-sm text-muted">Set up Fety on this device. If you already have a planner elsewhere, use your sync code instead.</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" className={primary} onClick={() => { open(null); actions.onGetStarted() }}>Get started <Icon name="arrow" size={16} /></button>
          <button type="button" onClick={() => open('sync')} className="min-h-11 text-sm font-semibold underline underline-offset-4">I have a sync code</button>
        </div>
      </>}
      {screen === 'license' && <>
        {licenseGateNote ? (
          <p className="rounded-lg border border-splash-divider bg-splash-sage p-4 text-sm text-forest" role="status">{licenseGateNote}</p>
        ) : null}
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 text-sm font-bold">Where did you buy Fety?</legend>
          {licenseSources.map(({ name }, index) => <label key={name} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-[7px] border px-3 text-sm ${source === index ? 'border-ink bg-line' : 'border-control'}`}><input type="radio" name="vendor" value={name} checked={source === index} onChange={() => setSource(index)} className="accent-ink" />{name}</label>)}
        </fieldset>
        <p className="rounded-lg bg-surface p-4 text-sm text-muted" aria-live="polite">{vendor.instructions}</p>
        {vendor.name === 'Etsy' && licensePanel ? (
          <div className="fety-branded-splash-license-panel">{licensePanel}</div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => open('license-setup')} className={primary}>Try sample flow <Icon name="arrow" size={16} /></button>
            <button type="button" className={secondary} onClick={() => { open(null); actions.onGetStarted() }}>Continue setup <Icon name="arrow" size={16} /></button>
          </div>
        )}
      </>}
      {screen === 'license-setup' && <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => open('account')} className={primary}>Use with an account <Icon name="user" size={16} /></button>
        <button type="button" onClick={() => open('local')} className={secondary}>Use without an account <Icon name="lock" size={16} /></button>
      </div>}
      {screen === 'sync' && <>
        <ol className="list-decimal space-y-2 rounded-lg bg-surface p-4 pl-9 text-sm text-muted"><li>On a device that’s already set up, open <strong>Profile settings</strong>.</li><li>Find and copy your <strong>sync code</strong>. Keep it private.</li><li>Paste the code below to download your planner on this device.</li></ol>
        {syncConnect ? <div className="fety-branded-splash-sync-connect mt-3">{syncConnect}</div> : null}
      </>}
    </div>
    {!hideTryDemo ? (
      <div className="mt-5 flex flex-wrap items-center gap-x-4 border-t border-line pt-2">
        <button type="button" onClick={onTryDemo} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink underline-offset-4 hover:underline"><Icon name="play" size={15} /> Try the demo instead</button>
      </div>
    ) : null}
  </>
}

export type GetStartedModalScreen = OnboardingScreen | 'purchase';

export type GetStartedOnboardingModalProps = {
  screen: GetStartedModalScreen | null;
  onScreenChange: (screen: GetStartedModalScreen | null) => void;
  onGetStarted: () => void;
  onExploreDemo: () => void;
  onLogin: () => void;
  syncConnect?: ReactNode;
  licensePanel?: ReactNode;
  licenseGateNote?: string | null;
  /** Hide “Try the demo instead” (e.g. modal opened from live demo). */
  hideTryDemo?: boolean;
};

export function GetStartedOnboardingModal({
  screen,
  onScreenChange,
  onGetStarted,
  onExploreDemo,
  onLogin,
  syncConnect,
  licensePanel,
  licenseGateNote,
  hideTryDemo = false,
}: GetStartedOnboardingModalProps) {
  const modalTitle = useRef<HTMLDivElement>(null);
  const historyRef = useRef<GetStartedModalScreen[]>([]);
  useEffect(() => {
    if (screen) modalTitle.current?.focus();
  }, [screen]);
  useEffect(() => {
    if (!screen) historyRef.current = [];
  }, [screen]);

  if (!screen) return null;

  const close = () => {
    historyRef.current = [];
    onScreenChange(null);
  };
  const openScreen = (next: GetStartedModalScreen | null) => {
    if (next === null) {
      close();
      return;
    }
    if (screen !== next) historyRef.current.push(screen);
    onScreenChange(next);
  };
  const goBack = () => {
    const prev = historyRef.current.pop();
    onScreenChange(prev ?? 'choose');
  };
  const actions: BrandedSplashGeneralProps = {
    onGetStarted,
    onExploreDemo,
    onLogin,
    syncConnect,
    licensePanel,
    licenseGateNote,
  };
  const onTryDemo = hideTryDemo
    ? close
    : () => {
        close();
        onExploreDemo();
      };

  return (
    <div className="fety-branded-splash">
      <Modal close={close} wide={false}>
        <div ref={modalTitle} tabIndex={-1} className="focus:outline-none">
          {screen === 'purchase' ? (
            <PurchaseCheckout close={close} onBack={goBack} />
          ) : (
            <Onboarding
              screen={screen}
              open={openScreen}
              actions={actions}
              onTryDemo={onTryDemo}
              syncConnect={syncConnect}
              licensePanel={licensePanel}
              licenseGateNote={licenseGateNote}
              hideTryDemo={hideTryDemo}
              onBackToPrevious={goBack}
            />
          )}
        </div>
      </Modal>
    </div>
  );
}

const coreOffer = { standard: 49.99, founding: 14.99 }
const foundingDiscount = Math.round((1 - coreOffer.founding / coreOffer.standard) * 100)

function FetyCoreMark() {
  return <span className="inline-flex items-center gap-2.5 whitespace-nowrap text-ink">
    <span className="pr-0.5 font-mark text-[43px] leading-none font-normal">Fety</span>{' '}
    <span className="rounded-full border border-splash-divider bg-splash-sage px-2.5 py-1 text-sm leading-none font-semibold text-forest">Core</span>
  </span>
}

function CorePricing({ purchase, demo }: { purchase: () => void; demo: () => void }) {
  return <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-4 border-y border-splash-divider bg-splash-sage">
    <div className={`${shell} grid items-center gap-8 py-12 sm:py-16 md:grid-cols-2 lg:grid-cols-[1.08fr_.92fr] lg:gap-16`}>
      <div className="min-w-0">
        <p className={`${label} mb-4 text-forest`}>Pricing / Lifetime access</p>
        <h2 id="pricing-title" className={panelTitle}>Pay once.<br className="hidden sm:block" /> Plan for life.</h2>
        <p className="mt-4 max-w-[39ch] text-base leading-relaxed text-muted sm:text-lg">Fety Core is a standalone personal finance planner. Buy it once to track transactions, manage budgets, and save toward your goals without adding another bill.</p>
        <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-forest">
          {['Lifetime access', 'No subscription', 'Login is optional'].map(benefit => <li key={benefit} className="inline-flex items-center gap-1.5"><Icon name="check" size={15} /> {benefit}</li>)}
        </ul>
      </div>
      <div className={`${frameStyle} p-5 sm:p-7`}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h3><FetyCoreMark /></h3>
          <span className="rounded-full bg-tile-mint px-3 py-1 text-sm font-semibold text-forest">Founding access</span>
        </div>
        <div className="mt-6">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><strong className="text-[clamp(3.1rem,5vw,4.5rem)] leading-none font-semibold tracking-[-.065em] tabular-nums">{money.format(coreOffer.founding)}</strong><span className="text-sm font-medium text-muted">one-time purchase</span></p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-sm text-muted">Standard price <span className="relative isolate ml-1 inline-block text-base font-semibold text-ink tabular-nums after:pointer-events-none after:absolute after:inset-x-[-.08em] after:top-1/2 after:h-[3px] after:-rotate-[8deg] after:rounded-full after:bg-clear after:content-['']">{money.format(coreOffer.standard)}</span></p>
            <span className="rounded-full bg-tile-mint px-2.5 py-1 text-sm font-semibold text-forest">{foundingDiscount}% off</span>
          </div>
        </div>
        <div className="mt-6 border-t border-splash-divider pt-5">
          <button type="button" onClick={purchase} className={`${primary} w-full`}>Buy Fety Core <Icon name="arrow" size={17} /></button>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
            <a href="#get-started" className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">See setup options</a>
            <button type="button" onClick={demo} className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline"><Icon name="play" size={16} /> Try the demo</button>
          </div>
        </div>
      </div>
    </div>
  </section>
}

const samplePayment = [
  { id: 'checkout-name', label: 'Name on card', placeholder: 'Sample Buyer', mode: 'text' },
  { id: 'checkout-number', label: 'Card number', placeholder: '4242 4242 4242 4242', mode: 'numeric', pattern: '4242 ?4242 ?4242 ?4242', maxLength: 19 },
  { id: 'checkout-expiry', label: 'Expiry date', placeholder: '12/30', mode: 'text', pattern: String.raw`(0[1-9]|1[0-2])\/[0-9]{2}`, maxLength: 5 },
  { id: 'checkout-cvc', label: 'Security code', placeholder: '123', mode: 'numeric', pattern: '[0-9]{3,4}', maxLength: 4 },
] as const

function PurchaseCheckout({ close, onBack }: { close: () => void; onBack?: () => void }) {
  const form = useRef<HTMLFormElement>(null)
  const confirmation = useRef<HTMLDivElement>(null)
  const [complete, setComplete] = useState(false)
  const total = money.format(coreOffer.founding)

  useEffect(() => {
    if (complete) confirmation.current?.focus()
  }, [complete])

  if (complete) return <div ref={confirmation} tabIndex={-1} className="focus:outline-none">
    {onBack ? <OnboardingModalBack onClick={onBack} /> : null}
    <span className="mb-4 grid size-11 place-items-center rounded-full bg-tile-mint text-forest"><Icon name="check" size={24} /></span>
    <h2 id="modal-title" className="pr-9 text-3xl font-semibold tracking-[-.04em]">Test checkout complete</h2>
    <p className="mt-3 text-muted">No payment was made and no details were saved.</p>
    <button type="button" onClick={close} className={`${primary} mt-5`}>Done</button>
  </div>

  return <>
    {onBack ? <OnboardingModalBack onClick={onBack} /> : null}
    <p className={`${label} mb-2 pr-10 text-forest`}>Founding access</p>
    <h2 id="modal-title" className="pr-9"><span className="sr-only">Buy </span><FetyCoreMark /></h2>
    <p className="mt-3 text-muted">One payment for lifetime access. No subscription and no required login.</p>
    <dl className="mt-5 rounded-lg border border-splash-divider bg-splash-sage p-3.5">
      <div className="flex items-center justify-between gap-3 font-semibold"><dt>One-time total</dt><dd className="text-xl tabular-nums">{total}</dd></div>
      <div className="mt-1 flex items-center justify-between gap-3 text-sm text-forest"><dt>Founding discount</dt><dd className="tabular-nums">−{money.format(coreOffer.standard - coreOffer.founding)}</dd></div>
    </dl>
    <form ref={form} method="dialog" autoComplete="off" aria-describedby="checkout-preview-note" className="mt-5" onSubmit={event => {
      event.preventDefault()
      event.currentTarget.reset()
      setComplete(true)
    }}>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="font-semibold">Payment details</h3>
        <button type="button" className="min-h-11 rounded-sm text-sm font-semibold text-forest underline underline-offset-4" onClick={() => {
          samplePayment.forEach(field => {
            const input = form.current?.querySelector<HTMLInputElement>(`#${field.id}`)
            if (input) input.value = field.placeholder
          })
        }}>Use sample card</button>
      </div>
      <p id="checkout-preview-note" className="mb-4 text-sm leading-relaxed text-muted"><strong className="text-ink">Test checkout only.</strong> Use the sample details below, not a real card. Nothing is sent or saved.</p>
      <div className="grid grid-cols-2 gap-3">
        {samplePayment.map((field, i) => <label key={field.id} htmlFor={field.id} className={`grid min-w-0 gap-1.5 text-sm font-medium ${i < 2 ? 'col-span-2' : ''}`}>
          {field.label}
          <input id={field.id} type="text" inputMode={field.mode} placeholder={field.placeholder} required autoComplete="off"
            pattern={'pattern' in field ? field.pattern : undefined} maxLength={'maxLength' in field ? field.maxLength : 64}
            title={field.id === 'checkout-number' ? `Use the sample card number ${field.placeholder}.` : undefined}
            className="min-h-11 w-full min-w-0 rounded-md border border-control bg-white px-3 text-base placeholder:text-muted" />
        </label>)}
      </div>
      <button type="submit" className={`${primary} mt-5 w-full`}>Simulate payment of {total} <Icon name="arrow" size={16} /></button>
    </form>
  </>
}

function LifetimeAccess({ open }: { open: (screen: Screen) => void }) {
  return <section id="lifetime" aria-labelledby="get-started-title" className={`${shell} scroll-mt-4 pb-14 sm:pb-20`}>
    <div className="overflow-hidden rounded-xl bg-splash-pine text-white">
      <div id="get-started" className="scroll-mt-4 p-6 sm:p-10 lg:p-12">
        <h2 id="get-started-title" className={`${label} mb-3 text-tile-mint`}>How to Get Started</h2>
        <h3 className={panelTitle}>Buy once. Make it yours.</h3>
        <p className="mt-4 text-base leading-relaxed text-[#e0ecdd]">Your purchase gives you lifetime access to Fety Core. Use an account, set up on this device without logging in, or bring your existing planner to a new device with a sync code.</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {routes.map(({ index, icon, chip, title, body, action, color, screen }) => <article key={screen} className={`flex min-w-0 flex-col rounded-[10px] border border-ink/10 p-4 text-ink xl:p-5 ${tileColors[color].surface}`}>
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-ink/15 pb-3"><Icon name={icon} size={22} /><span className={`${label} text-[#373737]`}>{index} / 03</span></div>
            <p className={`${label} mb-2 text-[#373737]`}>{chip}</p>
            <h4 className="text-xl leading-tight font-semibold tracking-[-.035em]">{title}</h4>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-[#373737]">{body}</p>
            <button type="button" onClick={() => open(screen)} className="mt-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-sm text-left text-sm font-semibold underline-offset-4 hover:underline">{action} <Icon name="arrow" size={16} /></button>
          </article>)}
        </div>
      </div>
    </div>
  </section>
}

export function BrandedSplashGeneral({
  onGetStarted,
  onExploreDemo,
  onLogin,
  syncConnect,
  licensePanel,
  licenseGateNote,
  pendingOnboarding,
  onPendingOnboardingHandled,
  activePlannerOnDevice = false,
  onBackToDashboard,
}: BrandedSplashGeneralProps) {
  const [screen, setScreen] = useState<Screen | null>(null)
  const [period, setPeriod] = useState(0)
  useEffect(() => {
    if (!pendingOnboarding) return
    setScreen(pendingOnboarding)
    onPendingOnboardingHandled?.()
  }, [pendingOnboarding, onPendingOnboardingHandled])
  const openPlannerDemo = () => onExploreDemo()
  const returnToPlanner = () => {
    if (activePlannerOnDevice && onBackToDashboard) onBackToDashboard()
    else onLogin()
  }

  return <div className="fety-branded-splash min-h-dvh bg-splash-paper text-ink">
    <header id="top" className="border-b border-splash-divider bg-splash-paper">
      <div className={`${shell} flex min-h-[72px] flex-wrap items-center justify-between gap-3`}>
        <SplashHomeLink className="inline-flex min-h-11 shrink-0 items-center py-2 pr-2 font-mark text-[43px] leading-none text-ink no-underline">Fety</SplashHomeLink>
        <nav aria-label="Main navigation" className="hidden items-center gap-5 text-sm font-semibold md:flex lg:gap-7">
          <a href="#pricing" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Pricing</a>
          <a href="#features" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Features</a>
          <a href="#get-started" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">How to Start</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-4">
          <button type="button" onClick={returnToPlanner} className="min-h-11 px-2 text-sm font-medium underline-offset-4 hover:underline">
            {activePlannerOnDevice ? 'Back to Dashboard' : 'Log in'}
          </button>
          {!activePlannerOnDevice ? (
            <button type="button" onClick={() => setScreen('choose')} className={`${primary} max-sm:px-3`}>Get started <span className="hidden sm:block"><Icon name="arrow" size={16} /></span></button>
          ) : null}
        </div>
      </div>
    </header>

    <main className="bg-splash-paper">
      <section aria-labelledby="hero-title">
        <div className={`${shell} grid items-center gap-10 pt-12 pb-12 sm:pt-16 sm:pb-16 lg:grid-cols-[.85fr_1.15fr] lg:gap-10 lg:pt-[68px] lg:pb-[65px]`}>
          <div className="@container min-w-0">
            <p className={`${label} mb-5 flex items-center gap-3 text-muted`}><span aria-hidden="true" className="h-0.5 w-6 shrink-0 rounded-full bg-clear-type" /> The personal finance planner</p>
            <h1 id="hero-title" className="text-[length:min(clamp(2.75rem,5.65vw,5.75rem),17cqw)] leading-[.99] font-semibold tracking-[-.06em]"><span className="whitespace-nowrap">Know what’s</span><br /><span className="whitespace-nowrap">safe to spend.</span></h1>
            <p className="mt-5 text-xl font-semibold tracking-[-.025em] sm:text-[23px]"><span className="box-decoration-clone bg-linear-to-t from-tile-mint from-35% to-transparent to-35%">Your money, made clear.</span></p>
            <p className="mt-3 max-w-[37ch] text-[17px] leading-[1.6] text-muted sm:text-lg">See what you spend, plan for what’s next, and save for what matters. One calm workspace for your money, yours for life.</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {!activePlannerOnDevice ? (
                <button type="button" onClick={() => setScreen('choose')} className={primary}>Get started <Icon name="arrow" size={17} /></button>
              ) : null}
              <button type="button" onClick={openPlannerDemo} className={secondary}><Icon name="play" size={16} /> Try the demo</button>
            </div>
            <p className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted"><span className="inline-flex items-center gap-1.5"><Icon name="check" size={15} /> One-time purchase</span><span className="inline-flex items-center gap-1.5"><Icon name="check" size={15} /> No subscription</span></p>
          </div>
          <DashboardPreview period={period} />
        </div>
      </section>

      <CorePricing purchase={() => setScreen('purchase')} demo={openPlannerDemo} />
      <WorkspaceFeatures period={period} onOpenDemo={openPlannerDemo} />
      <InsightsWalkthrough period={period} />

      <LifetimeAccess open={setScreen} />
    </main>

    <footer className="border-t border-splash-divider bg-splash-paper">
      <div className={`${shell} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5`}>
        <SplashHomeLink className="inline-flex min-h-11 items-center py-2 pr-2 font-mark text-[38px] text-ink no-underline">Fety</SplashHomeLink>
        <p className="text-sm text-muted">Personal finance, on your terms.</p>
        <div className="flex flex-wrap gap-5 text-sm font-medium underline-offset-4">
          <a href="#features" className="inline-flex min-h-11 items-center hover:underline">Features</a>
          <a href="#get-started" className="inline-flex min-h-11 items-center hover:underline">Getting started</a>
          <button type="button" onClick={openPlannerDemo} className="min-h-11 hover:underline">Demo</button>
        </div>
      </div>
    </footer>

    <GetStartedOnboardingModal
      screen={screen}
      onScreenChange={setScreen}
      onGetStarted={onGetStarted}
      onExploreDemo={onExploreDemo}
      onLogin={onLogin}
      syncConnect={syncConnect}
      licensePanel={licensePanel}
      licenseGateNote={licenseGateNote}
    />
  </div>
}

export default BrandedSplashGeneral
