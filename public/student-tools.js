import {dateKey, total} from './budget.js'

const key = 'semspend:student-tools'
const maxAmount = 100000
const moneyField = (name, label, value = '') =>
  `<label>${label} (₹)<input name="${name}" type="number" min="0" max="${maxAmount}" step="0.01" inputmode="decimal" value="${value}" required></label>`
const cents = field => Math.round(field.valueAsNumber * 100)
const dayNumber = date => Date.parse(date + 'T00:00Z') / 86400000

function readState() {
  const defaults = {
    cash: null, essentials: 60000, allowance: dateKey(5),
    pass: 160000, meal: 8000, meals: 18,
    reimbursements: [
      {id: 'sample-club', title: 'Club poster prints', amount: 45000, paid: false, sample: true},
      {id: 'sample-lab', title: 'Group lab supplies', amount: 28000, paid: false, sample: true}
    ]
  }
  try { return {...defaults, ...JSON.parse(localStorage.getItem(key))} }
  catch { return defaults }
}

export function renderStudentTools() {
  return `<section class="student-tools" id="studio" aria-labelledby="studio-title"></section>`
}

export function bindStudentTools(root, data, {money, escape}) {
  const section = root.querySelector('.student-tools')
  const state = readState()
  const month = dateKey().slice(0, 7)
  const left = Math.max(0, data.budget - total(data.entries.filter(entry => entry.date.startsWith(month))))
  // Until the student types their own figure, follow what is left in the budget.
  const available = () => state.cash ?? Math.min(maxAmount * 100, left)
  section.innerHTML = `
    <h2 id="studio-title" tabindex="-1">Student money tools</h2>
    <div class="student-tools-grid">
      <article class="student-tool">
        <h3>Safe to Spend</h3>
        <output data-safe-amount aria-live="polite"></output>
        <p data-safe-note></p>
        <details>
          <summary>Set your allowance and essentials</summary>
          <form data-safe-form>
            ${moneyField('cash','Available money',available() / 100)}
            ${moneyField('essentials','Essentials to reserve',state.essentials / 100)}
            <label>Next allowance <input name="allowance" type="date" min="${dateKey()}" value="${escape(state.allowance < dateKey() ? dateKey() : state.allowance)}" required></label>
          </form>
        </details>
      </article>
      <article class="student-tool">
        <h3>Mess Pass Math</h3>
        <output data-mess-amount aria-live="polite"></output>
        <p data-mess-note></p>
        <details>
          <summary>Compare your meal costs</summary>
          <form data-mess-form>
            ${moneyField('pass','Mess pass price',state.pass / 100)}
            ${moneyField('meal','Pay-per-meal price',state.meal / 100)}
            <label>Meals you’ll eat <input name="meals" type="number" min="0" max="366" step="1" inputmode="numeric" value="${state.meals}" required></label>
          </form>
        </details>
      </article>
      <article class="student-tool">
        <h3>Reimbursement Limbo</h3>
        <output data-owed-amount aria-live="polite"></output>
        <p data-owed-note></p>
        <details>
          <summary>Track money you’re owed</summary>
          <ul class="student-owed" aria-label="Reimbursements"></ul>
          <form data-owed-form>
            <label>What did you cover? <input name="title" type="text" maxlength="60" placeholder="e.g. Club supplies" required></label>
            ${moneyField('amount','Amount owed')}
            <button class="btn" type="submit">Add reimbursement</button>
          </form>
        </details>
      </article>
    </div>
    <p class="student-tools-status" role="status"></p>`

  const safe = section.querySelector('[data-safe-form]')
  const mess = section.querySelector('[data-mess-form]')
  const owed = section.querySelector('[data-owed-form]')
  const list = section.querySelector('.student-owed')
  function setText(name, text) {
    section.querySelector(`[data-${name}]`).textContent = text
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {
      section.querySelector('.student-tools-status').textContent = 'These tool settings could not be saved in this browser.'
    }
  }
  function showSafe() {
    const balance = available() - state.essentials
    const days = dayNumber(state.allowance) - dayNumber(dateKey())
    setText('safe-amount', money(Math.max(0, balance)) + ' safe to spend')
    setText('safe-note', balance < 0 ? `${money(-balance)} short of essentials`
      : days > 0 ? `${money(Math.floor(balance / days))} per day for ${days} ${days === 1 ? 'day' : 'days'}`
      : 'Allowance due today')
  }
  function showMess() {
    const difference = state.pass - state.meal * state.meals
    const breakEven = state.meal ? Math.ceil(state.pass / state.meal) : 0
    const cheaper = difference > 0 ? 'Pay per meal' : 'Mess pass'
    setText('mess-amount', difference === 0 ? 'Same cost'
      : `Save ${money(Math.abs(difference))}`)
    setText('mess-note', `${difference === 0 ? 'Both options' : cheaper} at ${state.meals} meals${breakEven ? ` · Pass breaks even at ${breakEven}` : ''}`)
  }
  function showOwedSummary() {
    const pending = state.reimbursements.filter(item => !item.paid)
    const examples = pending.filter(item => item.sample).length
    setText('owed-amount', money(total(pending)) + ' outstanding')
    setText('owed-note', `${pending.length} ${pending.length === 1 ? 'repayment' : 'repayments'} pending${examples ? ` · ${examples} sample${examples === 1 ? '' : 's'}` : ''}`)
  }
  function showOwed() {
    showOwedSummary()
    list.innerHTML = state.reimbursements.map(item =>
      `<li><label><input type="checkbox" value="${escape(item.id)}" ${item.paid ? 'checked' : ''}> <span>${escape(item.title)}${item.sample ? ' (sample)' : ''} <strong>${money(item.amount)}</strong><small>Mark as repaid</small></span></label><button type="button" class="student-remove" data-remove="${escape(item.id)}" aria-label="Remove ${escape(item.title)}">Remove</button></li>`).join('')
  }
  safe.addEventListener('input', event => {
    const field = event.target
    if (!field.checkValidity()) return
    state[field.name] = field.name === 'allowance' ? field.value : cents(field)
    showSafe()
    save()
  })
  mess.addEventListener('input', () => {
    if (!mess.checkValidity()) return
    state.pass = cents(mess.elements.pass)
    state.meal = cents(mess.elements.meal)
    state.meals = mess.elements.meals.valueAsNumber
    showMess()
    save()
  })
  owed.elements.amount.min = '0.01'
  for (const form of [safe, mess]) form.addEventListener('submit', event => event.preventDefault())
  owed.addEventListener('submit', event => {
    event.preventDefault()
    const title = owed.elements.title.value.trim()
    if (!title) return
    state.reimbursements.push({id: crypto.randomUUID(), title, amount: cents(owed.elements.amount), paid: false})
    owed.reset()
    showOwed()
    save()
    owed.elements.title.focus()
  })
  list.addEventListener('click', event => {
    const id = event.target.closest('[data-remove]')?.dataset.remove
    if (!id) return
    state.reimbursements = state.reimbursements.filter(item => item.id !== id)
    showOwed()
    save()
    owed.elements.title.focus()
  })
  list.addEventListener('change', event => {
    const box = event.target
    const item = state.reimbursements.find(item => item.id === box.value)
    if (!item) return
    item.paid = box.checked
    showOwedSummary()
    save()
  })
  showSafe()
  showMess()
  showOwed()
}
