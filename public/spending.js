import {dateKey, shares, total} from './budget.js'

let selectedRange = 7

export function spendingSummary(entries, days) {
  const today = dateKey()
  const startDate = dateKey(1 - days)
  const previousStart = dateKey(1 - days * 2)
  const daily = new Map()
  const categories = new Map()
  let previous = 0

  for (const entry of entries) {
    if (entry.date >= startDate && entry.date <= today) {
      daily.set(entry.date, (daily.get(entry.date) || 0) + entry.amount)
      categories.set(entry.category, (categories.get(entry.category) || 0) + entry.amount)
    } else if (entry.date >= previousStart && entry.date < startDate) {
      previous += entry.amount
    }
  }

  const bucketSize = days === 30 ? 5 : 1
  const buckets = Array.from({length: days / bucketSize}, (_, index) => {
    const offset = 1 - days + index * bucketSize
    let amount = 0
    for (let day = 0; day < bucketSize; day++) amount += daily.get(dateKey(offset + day)) || 0
    return {start: dateKey(offset), end: dateKey(offset + bucketSize - 1), amount}
  })
  const breakdown = [...categories].map(([category, amount]) => ({category, amount}))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category))
  return {buckets, breakdown, previous, spent: total(buckets)}
}

export function mountSpending(root, entries, {money, displayDate, escape, openCategory}) {
  const activity = root.querySelector('.spending-panel')
  const categoryPanel = root.querySelector('.category-panel')
  if (!activity || !categoryPanel) return
  const compact = value => '₹' + (value / 100).toLocaleString('en-IN', {
    notation: 'compact', maximumFractionDigits: 1
  })
  const dateRange = ({start, end}) => start === end ? displayDate(start) : `${displayDate(start)} – ${displayDate(end)}`

  function render() {
    const {buckets, breakdown, spent, previous} = spendingSummary(entries, selectedRange)
    const max = Math.max(400, ...buckets.map(({amount}) => amount))
    const magnitude = 10 ** Math.floor(Math.log10(max / 4))
    const step = Math.ceil(max / 4 / magnitude) * magnitude
    const delta = spent - previous
    let comparison = 'No expenses in either period'
    if (spent && !previous) comparison = `No expenses logged in the previous ${selectedRange} days`
    else if (delta) comparison = `${money(Math.abs(delta))} ${delta < 0 ? 'less' : 'more'} than the previous ${selectedRange} days`
    else if (spent) comparison = `Same as the previous ${selectedRange} days`
    const latest = buckets.at(-1)
    const percents = shares(breakdown.map(({amount}) => amount))

    activity.innerHTML = `<div class="row"><h2 id="spending-activity-title">Spending activity</h2>
      <div class="dash-switch" role="group" aria-label="Spending period">
        ${[7, 30].map(days => `<button type="button" data-range="${days}" aria-pressed="${days === selectedRange}">${days} days</button>`).join('')}
      </div></div>
      <div class="dash-summary"><strong>${money(spent)}</strong><small>${comparison}</small></div>
      ${!spent ? `<p class="dash-empty">Nothing logged in the last ${selectedRange} days. Add an expense and your daily bars appear here.</p>` : `<div class="dash-plot" style="--count:${buckets.length}">
        <div class="dash-axis" aria-hidden="true">${[4, 3, 2, 1, 0].map(mark => `<span>${compact(mark * step)}</span>`).join('')}</div>
        <div class="dash-columns">${buckets.map((bucket, i) => `<div class="dash-column">
          <button type="button" class="dash-point" data-date="${dateRange(bucket)}" data-value="${money(bucket.amount)}"
            aria-label="${dateRange(bucket)}, ${money(bucket.amount)}" aria-pressed="${bucket === latest}"
            style="--value:${bucket.amount / (step * 4) * 100}%;--delay:${i * 24}ms"><span class="dash-bar" aria-hidden="true"></span></button>
          <small class="dash-period" aria-hidden="true">${selectedRange === 7
            ? new Date(bucket.start + 'T12:00').toLocaleDateString('en-IN', {weekday: 'short'}) : displayDate(bucket.start)}</small>
        </div>`).join('')}</div>
      </div>
      <div class="dash-plot-detail row" aria-live="polite"><span>${dateRange(latest)}</span><strong>${money(latest.amount)}</strong></div>`}`

    categoryPanel.innerHTML = `<div class="row"><h2 id="spending-categories-title">Where it went</h2><small>Last ${selectedRange} days</small></div>
      ${breakdown.length ? `<div class="dash-categories">${breakdown.map(({category, amount}, i) => {
        const share = amount / spent * 100
        return `<button type="button" class="dash-category" data-category-name="${escape(category)}" aria-label="View ${escape(category)} expenses">
          <span>${escape(category)}</span><strong>${money(amount)}</strong>
          <span class="dash-category-track" aria-hidden="true"><span style="width:${share}%"></span></span><small>${percents[i] || '<1'}%</small>
        </button>`
      }).join('')}</div>` : '<p>Your spending by category will show up after you add an expense.</p>'}`
  }

  activity.addEventListener('click', event => {
    const range = event.target.closest('[data-range]')
    if (range && Number(range.dataset.range) !== selectedRange) {
      selectedRange = Number(range.dataset.range)
      render()
      activity.querySelector('[data-range][aria-pressed="true"]').focus({preventScroll: true})
    }
    const point = event.target.closest('.dash-point')
    if (!point) return
    activity.querySelector('.dash-point[aria-pressed="true"]').setAttribute('aria-pressed', 'false')
    point.setAttribute('aria-pressed', 'true')
    activity.querySelector('.dash-plot-detail span').textContent = point.dataset.date
    activity.querySelector('.dash-plot-detail strong').textContent = point.dataset.value
  })
  categoryPanel.addEventListener('click', event => {
    const row = event.target.closest('[data-category-name]')
    if (row) openCategory(row.dataset.categoryName)
  })
  render()
}
