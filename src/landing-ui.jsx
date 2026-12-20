import {useEffect, useRef, useState} from 'react'
import {flushSync} from 'react-dom'
import {createRoot} from 'react-dom/client'
import {Button} from '@astryxdesign/core/Button'
import {Collapsible} from '@astryxdesign/core/Collapsible'
import {Heading} from '@astryxdesign/core/Heading'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {HStack, VStack} from '@astryxdesign/core/Stack'
import {Text} from '@astryxdesign/core/Text'
import {Theme} from '@astryxdesign/core/theme'
import {dateKey, initial, money as formatMoney, total} from '../public/budget.js'
import {animateCounts} from '../public/count-up.js'
import {defaultThemeSlug, themes} from './astryx-themes.js'

const theme = themes[defaultThemeSlug]
const sections = [['features', 'How it works'], ['students', 'Who it’s for'], ['faq', 'FAQ']]
const views = [
  {id: 'overview', label: 'Overview', link: '#dashboard'},
  {id: 'coach', label: 'Weekly coach', link: '#dashboard'},
  {id: 'recap', label: 'Monthly recap', link: '#recap'}
]
const students = [
  {id: 'commuter', label: 'Commuting', title: 'Can I cover the ride home?', body: 'Set aside your fare and see what’s left.', item: 'Metro pass', amount: '₹350'},
  {id: 'hostel', label: 'Living in a hostel', title: 'What’s left after rent?', body: 'Log rent and mess fees before making weekend plans.', item: 'Hostel rent', amount: '₹2,500'},
  {id: 'first', label: 'First budget', title: 'Can I save for headphones?', body: 'Set a goal and track what you’ve saved.', item: 'Headphones goal', amount: '₹4,000'}
]
const questions = [
  ['Do I need an account?', 'The demo opens with a sample budget. No account needed.'],
  ['Where are my entries saved?', 'In this browser. Clearing site data deletes your entries.'],
  ['Does SemSpend connect to my bank?', 'No. You log expenses and savings manually.'],
  ['How does the monthly recap work?', 'See your biggest purchases and repeat spending. Copy or download the summary.']
]

function DemoButton({label = 'Try the demo', href = '#dashboard', variant = 'primary'}) {
  return <Button className="landing-action" href={href} label={label} variant={variant} size="lg" />
}

function CountValue({value, integer = false}) {
  const formatted = integer ? String(value) : formatMoney(value)
  return (
    <>
      <span className="motion-visually-hidden">{formatted}</span>
      <span aria-hidden="true" data-count-to={value} data-count-format={integer ? 'number' : 'money'}>{formatted}</span>
    </>
  )
}

function useVisibleCounts(ref, selection) {
  useEffect(() => {
    const container = ref.current
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Observe the active pane only. All panes stay mounted for the crossfade.
    const panel = container.querySelector('.landing-panel[aria-hidden="false"]') || container
    if (!window.IntersectionObserver) return animateCounts(panel, formatMoney)
    let stop
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      stop = animateCounts(panel, formatMoney)
      observer.disconnect()
    }, {threshold: .16})
    observer.observe(panel)
    return () => {
      observer.disconnect()
      stop?.()
    }
  }, [ref, selection])
}

// The sample figures shown on this page come from the same entries the demo opens with.
const monthStats = sample => ({amount: total(sample.entries), count: sample.entries.length,
  categories: new Set(sample.entries.map(entry => entry.category)).size})

function Preview({sample}) {
  const stats = monthStats(sample)
  const [selected, setSelected] = useState('overview')
  const panels = useRef(null)
  useVisibleCounts(panels, selected)
  const days = Array.from({length: 7}, (_, index) => {
    const date = dateKey(index - 6)
    return {day: new Date(date + 'T12:00').toLocaleDateString('en-IN', {weekday: 'short'}),
      amount: total(sample.entries.filter(entry => entry.date === date))}
  })
  const max = Math.max(...days.map(day => day.amount), 1)
  const spent = total(sample.entries.filter(entry => entry.date.startsWith(dateKey().slice(0, 7))))
  return (
    <VStack className="landing-preview" gap={0} as="section" aria-label="Interactive product preview" id="preview" data-landing-reveal="">
      <HStack className="landing-preview-header" hAlign="between" vAlign="center" gap={2}>
        <Text weight="semibold">SemSpend</Text>
        <Text type="supporting" color="secondary">Sample budget</Text>
      </HStack>
      <VStack className="landing-preview-content" gap={5}>
        <SegmentedControl value={selected} onChange={setSelected} label="Preview view" size="sm">
          {views.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.label} />)}
        </SegmentedControl>
        <VStack className="landing-panel-stack" gap={0} ref={panels}>
          {views.map(view => (
            <VStack className="landing-preview-view landing-panel" key={view.id} gap={4}
              inert={view.id !== selected} aria-hidden={view.id !== selected}>
              {view.id === 'overview' && (
                <HStack className="landing-overview" gap={6}>
                  <VStack gap={2} className="landing-balance">
                    <Text type="supporting">Left this month</Text>
                    <strong><CountValue value={sample.budget - spent} /></strong>
                    <Text type="supporting" color="secondary"><CountValue value={spent} /> spent of {formatMoney(sample.budget)}</Text>
                  </VStack>
                  <VStack className="landing-chart-panel" gap={2}>
                    <Text weight="semibold">Last 7 days</Text>
                    <ol className="landing-chart" aria-label="Daily spending over the last seven days">
                      {days.map(({day, amount}) => <li key={day} aria-label={day + ' ' + formatMoney(amount)} title={formatMoney(amount)}>
                        <meter min={0} max={max} value={amount} aria-label={day} aria-valuetext={formatMoney(amount)} data-count-to={amount}>{formatMoney(amount)}</meter>
                        <Text type="supporting" color="secondary">{day}</Text>
                      </li>)}
                    </ol>
                  </VStack>
                </HStack>
              )}
              {view.id === 'coach' && (
                <VStack className="landing-preview-receipt" gap={2}>
                  <Text type="supporting" color="secondary">Repeat purchase</Text>
                  <Heading level={3}>Four campus coffees</Heading>
                  <strong><CountValue value={34000} /></strong>
                  <Text>Skip one ₹85 coffee this week and put that money toward your goal.</Text>
                </VStack>
              )}
              {view.id === 'recap' && (
                <VStack className="landing-preview-receipt landing-preview-month" gap={2}>
                  <Text type="supporting" color="secondary">Sample budget</Text>
                  <Heading level={3}>Your month in review</Heading>
                  <strong><CountValue value={stats.amount} /></strong>
                  <Text>{stats.count} purchases, {stats.categories} categories. See where the money went, then take a summary with you.</Text>
                </VStack>
              )}
              <a className="landing-inline-link" href={view.link}>Open {view.label.toLowerCase()} <span aria-hidden="true">↗</span></a>
            </VStack>
          ))}
        </VStack>
      </VStack>
    </VStack>
  )
}

function Landing({sample}) {
  const stats = monthStats(sample)
  const [audience, setAudience] = useState(students[0].id)
  const monthCard = useRef(null)
  useVisibleCounts(monthCard)
  return (
    <Theme theme={theme} mode="dark">
      <article className="landing" aria-label="SemSpend home">
        <header className="landing-header">
          <nav className="landing-shell landing-nav" aria-label="Main navigation">
            <a href="#home" className="landing-brand">SemSpend</a>
            <HStack className="landing-nav-links" gap={5} as="ul">
              {sections.map(([id, label]) => <li key={id}><a href={'#home/' + id}>{label}</a></li>)}
            </HStack>
            <DemoButton />
          </nav>
        </header>

        <section className="landing-hero" aria-labelledby="landing-title">
          <VStack className="landing-shell landing-hero-copy" gap={5} hAlign="center">
            <Heading level={1} id="landing-title" className="landing-title" textWrap="balance">Know what’s left<br />before you spend.</Heading>
            <Text as="p" className="landing-lede" color="secondary" textWrap="balance">
              Track campus spending and save for what’s next.
            </Text>
            <HStack className="landing-hero-actions" gap={2} hAlign="center" wrap="wrap">
              <DemoButton />
              <DemoButton label="Try the student money tools" href="#dashboard/studio" variant="ghost" />
            </HStack>
          </VStack>
          <VStack className="landing-hero-stage" gap={0} hAlign="center">
            <picture className="landing-campus" aria-hidden="true">
              <img src="campus-panorama.webp" alt="" width="1920" height="818" fetchPriority="high" />
            </picture>
            <Preview sample={sample} />
          </VStack>
        </section>

        <section id="features" className="landing-band landing-features" data-landing-reveal="" aria-labelledby="features-title">
          <HStack className="landing-shell landing-split" gap={10} vAlign="center">
            <VStack className="landing-chapter-copy" gap={4}>
              <Heading level={2} id="features-title" className="landing-heading" textWrap="balance">How it works</Heading>
            </VStack>
            <ol className="landing-steps">
              <li><Text type="supporting">01</Text><VStack gap={1}><Heading level={3}>Set a monthly limit</Heading></VStack></li>
              <li><Text type="supporting">02</Text><VStack gap={1}><Heading level={3}>Log what you spend</Heading><Text color="secondary">Edit the suggested category anytime.</Text></VStack></li>
              <li><Text type="supporting">03</Text><VStack gap={1}><Heading level={3}>Check what’s left</Heading><Text color="secondary">Spot repeat purchases and track savings.</Text></VStack></li>
            </ol>
          </HStack>
        </section>

        <section className="landing-band landing-recap-band" data-landing-reveal="" aria-labelledby="landing-recap-title">
          <HStack className="landing-shell landing-split" gap={10} vAlign="center">
            <VStack className="landing-month-card" ref={monthCard} gap={4}>
              <HStack hAlign="between" gap={2}><Text weight="semibold">SemSpend</Text><Text type="supporting">Sample budget</Text></HStack>
              <VStack gap={1}><Text type="supporting">Logged spending</Text><strong><CountValue value={stats.amount} /></strong></VStack>
              <HStack className="landing-month-stats" hAlign="between" gap={2}><Text><CountValue value={stats.count} integer /> purchases</Text><Text><CountValue value={stats.categories} integer /> categories</Text></HStack>
            </VStack>
            <VStack className="landing-chapter-copy" gap={4}>
              <Heading level={2} id="landing-recap-title" className="landing-heading" textWrap="balance">Monthly recap</Heading>
              <Text as="p" color="secondary">Review your spending in six cards and share the summary.</Text>
              <DemoButton label="Explore the recap" href="#recap" variant="secondary" />
            </VStack>
          </HStack>
        </section>

        <section className="landing-band landing-audience" data-landing-reveal="" id="students" aria-labelledby="students-title">
          <HStack className="landing-shell landing-split" gap={10} vAlign="center">
            <VStack className="landing-chapter-copy" gap={4}>
              <Heading level={2} id="students-title" className="landing-heading" textWrap="balance">Who it’s for</Heading>
              <SegmentedControl value={audience} onChange={setAudience} label="Student situation" size="sm">
                {students.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.label} />)}
              </SegmentedControl>
            </VStack>
            <VStack className="landing-scenario landing-panel-stack" gap={0}>
              {students.map(student => (
                <VStack className="landing-panel" key={student.id} gap={4}
                  inert={student.id !== audience} aria-hidden={student.id !== audience}>
                  <Heading level={3}>{student.title}</Heading>
                  <Text as="p" color="secondary">{student.body}</Text>
                  <HStack className="landing-scenario-row" hAlign="between" gap={3}>
                    <Text>{student.item}</Text><Text weight="semibold">{student.amount}</Text>
                  </HStack>
                </VStack>
              ))}
            </VStack>
          </HStack>
        </section>

        <section className="landing-band landing-faq" data-landing-reveal="" id="faq" aria-labelledby="faq-title">
          <HStack className="landing-shell landing-split" gap={10} vAlign="start">
            <VStack className="landing-chapter-copy" gap={4}>
              <Heading level={2} id="faq-title" className="landing-heading" textWrap="balance">FAQ</Heading>
            </VStack>
            <Theme theme={theme} mode="light">
              <VStack className="landing-questions" gap={0}>
              {questions.map(([question, answer]) => (
                <Collapsible key={question} className="landing-question" trigger={question} defaultIsOpen={false}>
                  <Text as="p" color="secondary">{answer}</Text>
                </Collapsible>
              ))}
              </VStack>
            </Theme>
          </HStack>
        </section>

        <section className="landing-outro" data-landing-reveal="" aria-labelledby="outro-title">
          <VStack className="landing-shell landing-outro-copy" gap={5} hAlign="center">
            <Heading level={2} id="outro-title" className="landing-heading" textWrap="balance">Start your budget</Heading>
            <DemoButton />
          </VStack>
        </section>

        <footer className="landing-footer landing-shell">
          <a href="#home" className="landing-brand">SemSpend</a>
          <HStack gap={4} wrap="wrap">
            <a href="#terms">Terms &amp; privacy</a>
            <a href="https://commons.wikimedia.org/wiki/File:IITCampusPano.JPG">Campus photo by Arne Hückelheim</a>
            <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>
          </HStack>
        </footer>
      </article>
    </Theme>
  )
}

function revealOnScroll(container) {
  const targets = container.querySelectorAll('[data-landing-reveal]')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  if (!window.IntersectionObserver || reducedMotion.matches) return null

  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue
      target.dataset.landingReveal = 'visible'
      observer.unobserve(target)
    }
  }, {rootMargin: '0px 0px -10% 0px'})

  for (const target of targets) {
    target.dataset.landingReveal = 'pending'
    observer.observe(target)
  }
  return observer
}

export function mountLanding(container) {
  const root = createRoot(container)
  flushSync(() => root.render(<Landing sample={initial(true)} />))
  const observer = revealOnScroll(container)
  return () => {
    observer?.disconnect()
    root.unmount()
  }
}
