import {animateCounts} from './count-up.js'
import {createRecapControls} from './recap-controls.js?v=40'
import {dateKey, repeat, shares, total} from './budget.js'

const monthKey = offset => {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}
const monthLabel = month => new Date(month + '-01T12:00').toLocaleDateString('en-IN', {month:'long', year:'numeric'})

export function summarizeMonth(entries, month) {
  const earlier = new Date(month + '-01T12:00')
  earlier.setMonth(earlier.getMonth() - 1)
  const previousMonth = `${earlier.getFullYear()}-${String(earlier.getMonth() + 1).padStart(2, '0')}`
  const purchases = entries.filter(entry => entry.date.slice(0, 7) === month)
  const previous = entries.filter(entry => entry.date.slice(0, 7) === previousMonth)
  const categories = new Map()
  const days = new Map()
  let largest
  for (const entry of purchases) {
    categories.set(entry.category, (categories.get(entry.category) || 0) + entry.amount)
    days.set(entry.date, (days.get(entry.date) || 0) + entry.amount)
    if (!largest || entry.amount > largest.amount) largest = entry
  }
  const ranked = values => [...values].sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  return {
    amount: total(purchases), count: purchases.length, categories: ranked(categories),
    activeDays: days.size, peak: ranked(days)[0], largest, habit: repeat(purchases),
    purchases, previous, previousMonth
  }
}

function sampleExpenses(month) {
  return [
    [1,'Hostel rent','Bills',2500], [3,'Metro pass','Travel',350],
    [4,'Campus coffee','Food',85], [6,'Canteen lunch','Food',135],
    [8,'Campus coffee','Food',85], [11,'Course books','Study',640],
    [13,'Campus coffee','Food',85], [16,'Movie night','Fun',280],
    [20,'Campus coffee','Food',85], [22,'Groceries','Food',620],
    [25,'Class printouts','Study',140], [27,'Bus rides','Travel',90]
  ].map(([day,title,category,rupees]) => ({
    date:`${month}-${String(day).padStart(2,'0')}`, title, category, amount: rupees * 100
  }))
}

function downloadSummary({label, amount, count, category, share}) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('Canvas unavailable'))
  ctx.fillStyle = '#111112'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = '#a3caff'
  for (let radius = 160; radius <= 460; radius += 48) {
    ctx.globalAlpha = .17
    ctx.beginPath()
    ctx.arc(1050, 70, radius, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  const write = (value, y, size, color = '#f5f5f5', weight = 600) => {
    ctx.fillStyle = color
    ctx.font = `${weight} ${size}px system-ui`
    ctx.fillText(value, 88, y, 904)
  }
  write('SemSpend', 144, 40, '#a3caff')
  write(label, 346, 38, '#c8c8cd', 400)
  write('Month in review', 458, 94)
  write(amount, 670, 136, '#a3caff')
  write('Total logged spending', 740, 38, '#c8c8cd', 400)
  ctx.fillStyle = '#53535a'
  ctx.fillRect(88, 900, 904, 2)
  write(`${count} ${count === 1 ? 'purchase' : 'purchases'} logged`, 1020, 56)
  write(category, 1136, 56)
  write(`${share}% of spending · Top category`, 1202, 36, '#c8c8cd', 400)
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) return reject(new Error('Image unavailable'))
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'semspend-month-in-review.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      resolve()
    }, 'image/png')
  })
}

export function mountRecap(root, entries, {money, escape, displayDate}) {
  const current = dateKey().slice(0,7)
  const last = monthKey(-1)
  const months = [...new Set([last, current, ...entries.map(entry => entry.date.slice(0,7))])].sort().reverse()
  const defaultMonth = entries.some(entry => entry.date.startsWith(last)) ? last
    : months.find(month => entries.some(entry => entry.date.startsWith(month))) || last
  root.innerHTML = `<div class="recap-chrome"><div class="row recap-top">
    <a href="#dashboard">Back to overview</a>
    <label>Review period <select>
      ${months.map(month=>`<option value="${month}" ${month===defaultMonth?'selected':''}>${monthLabel(month)}${month===current?' so far':''}</option>`).join('')}
      <option value="sample">Sample month</option>
    </select></label>
    </div>
    <div class="recap-progress" aria-label="Review progress"></div></div>
    <article class="recap-card" aria-labelledby="recap-title"></article>
    <div class="recap-controls"></div>`
  const select = root.querySelector('select')
  const card = root.querySelector('.recap-card')
  const progress = root.querySelector('.recap-progress')
  const controls = createRecapControls(root.querySelector('.recap-controls'))
  let index = 0
  let slides = []
  let summary
  let label
  let stopCounts

  function counter(value, format = 'money') {
    const final = format === 'money' ? money(value) : String(value)
    return `<span class="motion-visually-hidden">${final}</span><span aria-hidden="true" data-count-format="${format}" data-count-to="${value}">${final}</span>`
  }

  function setPeriod() {
    const sample = select.value === 'sample'
    const month = sample ? last : select.value
    const monthName = sample ? 'Sample month' : monthLabel(month)
    const stats = summarizeMonth(sample ? sampleExpenses(last) : entries, month)
    label = `${monthName}${month===current?' so far':''}`
    const delta = stats.amount - total(stats.previous)
    const comparison = month !== current && stats.previous.length
      ? delta ? `${money(Math.abs(delta))} ${delta>0?'more':'less'} than ${monthLabel(stats.previousMonth)}.` : `Same recorded total as ${monthLabel(stats.previousMonth)}.`
      : ''
    const skipAmount = stats.habit && Math.round(total(stats.habit) / stats.habit.length)
    const habitName = stats.habit && escape(stats.habit[0].title)
    const average = stats.count ? Math.round(stats.amount / stats.count) : 0
    const top = stats.categories[0]
    const topShare = top ? shares(stats.categories.map(([,amount]) => amount))[0] : 0
    summary = top ? {label, amount: money(stats.amount), count: stats.count,
      category: top[0], share: topShare} : null
    slides = stats.count ? [
      {title:'Your month in review', type:'total', content:`<strong class="recap-number">${counter(stats.amount)}</strong><p>Spent across ${stats.count} ${stats.count===1?'purchase':'purchases'} on ${stats.activeDays} ${stats.activeDays===1?'day':'days'}.</p>${comparison?`<p>${comparison}</p>`:''}
        <dl><div><dt>Average purchase</dt><dd>${counter(average)}</dd></div><div><dt>Categories</dt><dd>${counter(stats.categories.length, 'number')}</dd></div></dl>`},
      {title:'Where it went', type:'categories', content:`<p><strong>${escape(top[0])}</strong> accounted for ${topShare}% of logged spending.</p><ol>${stats.categories.map(([name,amount])=>`<li><span>${escape(name)}</span><strong>${counter(amount)}</strong><div aria-hidden="true"><i style="width:${amount/top[1]*100}%"></i></div></li>`).join('')}</ol>`},
      {title:'The biggest spends', type:'peaks', content:`<dl><div><dt>Biggest purchase</dt><dd>${counter(stats.largest.amount)}</dd><span>${escape(stats.largest.title)} · ${displayDate(stats.largest.date)}</span></div><div><dt>Highest-spend day</dt><dd>${counter(stats.peak[1])}</dd><span>${displayDate(stats.peak[0])}</span></div></dl>
        <details class="recap-purchases"><summary>All ${stats.count} ${stats.count===1?'purchase':'purchases'}</summary><ol>
        ${[...stats.purchases].sort((a,b)=>b.date.localeCompare(a.date)).map(entry=>`<li><span>${escape(entry.title)}<small>${displayDate(entry.date)} · ${escape(entry.category)}</small></span><strong>${money(entry.amount)}</strong></li>`).join('')}
        </ol></details>`},
      {title:stats.habit?'Your repeat purchase':'Your purchase habits', type:'habit', content:stats.habit?
        `<strong class="recap-number">${counter(total(stats.habit))}</strong><p>${habitName} showed up ${stats.habit.length} times. That’s about ${money(skipAmount)} per purchase.</p>`:
        `<p>You logged ${stats.count} ${stats.count===1?'purchase':'purchases'} across ${stats.activeDays} ${stats.activeDays===1?'day':'days'}. Add a consistent name for repeat purchases so SemSpend can group them.</p>`},
      {title:'A few things to try next', type:'next', content:`<ul>
        <li>${stats.habit?`If ${habitName} is optional, skip it once. At your logged average, that frees up about <strong>${money(skipAmount)}</strong>.`:'Give everyday purchases consistent names so you can spot repeats.'}</li>
        <li>Look through <strong>${escape(top[0])}</strong>, your biggest category. Set aside any fixed costs first, then decide what’s flexible.</li>
        <li>Before another purchase like <strong>${escape(stats.largest.title)}</strong>, try its price in <a href="#dashboard">Pencil in a purchase</a> to see what it would leave in your budget.</li>
      </ul><a class="outline" href="#expenses">Review expenses</a>`},
      {title:'Take your month with you', type:'share', content:`
        <div class="recap-share-preview">
          <small>SemSpend · ${label}</small>
          <strong class="recap-number">${counter(stats.amount)}</strong>
          <p>Total logged spending</p>
          <dl><div><dt>Purchases</dt><dd>${counter(summary.count, 'number')}</dd></div>
          <div><dt>Top category · ${summary.share}%</dt><dd>${escape(summary.category)}</dd></div></dl>
        </div>
        <div class="recap-share-actions"></div>
        <p class="recap-share-status" role="status"></p>
        <textarea class="recap-copy-fallback" aria-label="Summary to copy" readonly hidden></textarea>`}
    ] : [{title:'No expenses logged',type:'empty',content:'<p>Choose another month, open the sample month, or add expenses to your ledger and come back.</p><a class="outline" href="#expenses">Open expenses</a>'}]
    index = 0
    show()
  }

  function show(direction = 'forward', focus = false) {
    stopCounts?.()
    const {title,type,content} = slides[index]
    card.dataset.slide = type
    card.dataset.direction = direction
    card.innerHTML = `<div class="recap-inner"><small>${label}</small><h1 id="recap-title" tabindex="-1">${title}</h1>${content}</div>`
    stopCounts = animateCounts(card, money)
    card.scrollTop = 0
    progress.innerHTML = slides.map((slide,i) => `<button type="button" data-slide-index="${i}" aria-label="Card ${i+1}: ${slide.title}" ${i<index?'data-complete':''} ${i===index?'aria-current="step"':''}></button>`).join('')
    controls.update({
      index, length: slides.length, move, exportCard,
      shareActions: card.querySelector('.recap-share-actions')
    })
    if (focus) card.querySelector('h1').focus({preventScroll:true})
  }

  function move(next) {
    if (next < 0 || next >= slides.length || next === index) return
    const direction = next < index ? 'back' : 'forward'
    index = next
    show(direction,true)
  }

  async function exportCard(format) {
    if (!summary) return
    const status = card.querySelector('.recap-share-status')
    const fallback = card.querySelector('.recap-copy-fallback')
    try {
      if (format === 'image') {
        await downloadSummary(summary)
        status.textContent = 'Summary image downloaded'
      } else {
        const {label, amount, count, category, share} = summary
        const text = `SemSpend · ${label}\n${amount} spent · ${count} ${count === 1 ? 'purchase' : 'purchases'}\nTop category: ${category} (${share}% of spending)`
        try {
          await navigator.clipboard.writeText(text)
          status.textContent = 'Summary copied'
        } catch {
          if (!fallback) return
          fallback.hidden = false
          fallback.value = text
          fallback.select()
          status.textContent = 'Copy the selected summary'
        }
      }
    } catch {
      status.textContent = 'The image could not be saved. You can still copy the summary.'
    }
  }
  root.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (button?.hasAttribute('data-slide-index')) move(Number(button.dataset.slideIndex))
  })
  // Listen on the document so the arrow keys work before anything on the card has focus.
  const onKey = event => {
    if (event.target.matches?.('select,textarea,input') || !['ArrowLeft','ArrowRight'].includes(event.key)) return
    event.preventDefault()
    move(index + (event.key==='ArrowRight'?1:-1))
  }
  document.addEventListener('keydown', onKey)
  let touch
  card.addEventListener('touchstart', event => {
    const {clientX,clientY} = event.changedTouches[0]
    touch = [clientX,clientY]
  }, {passive:true})
  card.addEventListener('touchend', event => {
    if (!touch) return
    const {clientX,clientY} = event.changedTouches[0]
    const dx = clientX - touch[0]
    if (Math.abs(dx)>48 && Math.abs(dx)>Math.abs(clientY-touch[1])*1.4) move(index + (dx<0?1:-1))
    touch = null
  }, {passive:true})
  select.addEventListener('change',setPeriod)
  setPeriod()
  return () => {
    stopCounts?.()
    document.removeEventListener('keydown', onKey)
    controls.unmount()
  }
}
