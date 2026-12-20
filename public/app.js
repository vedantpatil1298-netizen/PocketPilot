import {renderStudentTools, bindStudentTools} from './student-tools.js?v=40'
import {mountSpending} from './spending.js?v=40'
import {renderHabitTools, bindHabitTools} from './habit-tools.js?v=40'
import {categories, categorize, dateKey, initial, money, repeat, total} from './budget.js'
const $ = selector => document.querySelector(selector)
const main = $('main')
const modal = $('dialog')
const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`
const escape = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const cents = value => Math.round(Number(value)*100)
const displayDate = day => new Date(day+'T12:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'})
const route = () => location.hash.slice(1).split('/')[0] || 'home'
let pageData
const key = 'pilot:demo'
let timer
let filter = 'All'
const refreshIcons = () => window.lucide?.createIcons()
function notify(message, undo) {
  clearTimeout(timer)
  const notice = $('#notice')
  notice.textContent = message
  if (undo) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Undo'
    button.onclick = () => {
      undo()
      save()
      notify('Undone')
    }
    notice.append(button)
  }
  notice.hidden = false
  timer = setTimeout(()=>notice.hidden = true, undo ? 7000 : 4000)
}
// 16: a styled replacement for the browser's confirm box.
function ask(title, body, label, onYes) {
  modal.innerHTML = `<form><h2>${title}</h2><p>${body}</p><div class="dialog-actions">${action('close','Cancel','outline')}<button class="btn">${label}</button></div></form>`
  modal.setAttribute('aria-label', title)
  modal.querySelector('form').onsubmit = event => {
    event.preventDefault()
    onYes()
  }
  modal.showModal()
}
const toolsKey = 'semspend:student-tools'
// 14: clear the sample and start empty.
function startOwn() {
  ask('Start your own budget?', 'This clears the sample expenses, goal and reimbursements from this browser. Reset demo is replaced by Load sample budget.', 'Clear and start', () => {
    pageData = {...initial(false), own: true}
    filter = 'All'
    try {localStorage.setItem(toolsKey, JSON.stringify({reimbursements: [], essentials: 0}))} catch {}
    save()
    edit('budget')
  })
}
function save() {
  try {localStorage.setItem(key, JSON.stringify(pageData))}
  catch {notify('Browser storage is unavailable. Changes will last until you reload.')}
  modal.close()
  render()
}
function load() {
  if (pageData) return
  try {pageData = JSON.parse(localStorage.getItem(key))} catch {pageData = null}
  pageData ||= initial(true)
  // Sample rent saved before the Bills category existed.
  for (const entry of pageData.entries) if (entry.title === 'Hostel rent' && entry.category === 'Other') entry.category = 'Bills'
}
const action = (id,label,css='',symbol='') => `<button type="button" class="${css}" data-do="${id}">${symbol?icon(symbol):''}${label}</button>`
const brand = `<a class="brand" href="#home">SemSpend</a>`
function navigation() {
  const tabs = [['dashboard','Overview','layout-grid'],['expenses','Expenses','receipt-text'],['goal','Savings','piggy-bank']]
  const inApp = tabs.some(([id]) => id === route())
  document.body.classList.toggle('workspace', inApp)
  const menu = tabs.map(([id,title,symbol]) =>
    `<a href="#${id}" ${route()===id?'aria-current="page"':''}>${icon(symbol)}${title}</a>`).join('')
  const demoButton = '<a class="btn" href="#dashboard">Try the demo</a>'
  $('nav').innerHTML = brand + (inApp
    ? `<div class="tabs">${menu}${action('add','Add expense','btn quick','plus')}</div>`
    : `<div class="links">${demoButton}</div>`)
}
function balance(data) {
  const spent = total(data.entries.filter(e=>e.date.startsWith(dateKey().slice(0,7))))
  const remaining = data.budget-spent
  const percent = data.budget ? Math.round(spent/data.budget*100) : 0
  const label = !data.budget?'Monthly budget':remaining<0?'Over budget':'Left this month'
  return `<section class="balance">
    <div class="row"><span>${label}</span>${action('budget',data.budget?'Edit budget':'Set budget','subtle','pencil')}</div>
    <strong>${money(data.budget ? Math.abs(remaining) : 0)}</strong>
    <div class="meter"><div style="width:${Math.min(100,percent)}%"></div></div>
    <div class="row"><span>${money(spent)} spent</span><span>${money(data.budget)} budget</span></div></section>`
}
function goal() {
  const {goal,target,saved} = pageData
  return `<section class="card savings"><div class="row"><h2>${icon("target")} Savings goal</h2>${action('goal',target?'Edit':'Set a goal','plain')}</div>
    ${target?`<h3>${escape(goal)}</h3><div class="row"><b>${money(saved)} of ${money(target)}</b><span>${Math.floor(saved/target*100)}%</span></div><div class="meter"><div style="width:${Math.min(100,saved/target*100)}%"></div></div>
    ${saved>=target?'<b>Goal reached</b>':action('deposit','Record savings','outline','plus')}`:'<p>Headphones, a trip home, a little breathing room. Name your goal and set an amount</p>'}</section>`
}
function coaching() {
  const week = pageData.entries.filter(e=>e.date>=dateKey(-6) && e.date<=dateKey())
  const group = repeat(week)
  const due = !pageData.checkin || pageData.checkin<=dateKey(-7)
  return `<section class="card coach"><h2>Weekly coach</h2><p>${group?`${escape(group[0].title)} came up ${group.length} times this week: <b>${money(total(group))}</b> in all. One fewer purchase at that pace could leave about <b>${money(Math.round(total(group)/group.length))}</b> for your goal.`:`${money(total(week))} logged in the past 7 days. Keep adding purchases; when one repeats, you’ll see it here.`}</p>
  ${due?action('check','Finish weekly check-in','outline','check'):`<p>Last check-in on ${displayDate(pageData.checkin)}</p>`}
  ${action('calendar','Weekly calendar reminder','plain','calendar-plus')}</section>`
}
function expenses(full) {
  const entries = pageData.entries.filter(e=>!full || filter==='All'||e.category===filter).sort((a,b)=>b.date.localeCompare(a.date))
  return `<section class="card transactions"><div class="row"><h2>${full?'All expenses':'Recent expenses'}</h2>${full?`<select aria-label="Filter category" id="filter">${['All',...Object.keys(categories)].map(c=>`<option ${c===filter?'selected':''}>${c}</option>`).join('')}</select>`:'<a href="#expenses" data-do="all-expenses">View all</a>'}</div>
  ${entries.slice(0,full?undefined:5).map(e=>`<button class="entry" data-do="edit" data-id="${e.id}"><span class="symbol ${e.category}">${icon(categories[e.category][0])}</span><span>${escape(e.title)}<small>${e.category} · ${displayDate(e.date)}</small></span><b>${money(e.amount)}</b>${icon('chevron-right')}</button>`).join('')||'<p>No expenses here yet. Choose Add expense to record a purchase.</p>'}</section>`
}
function workspace() {
  const title = {dashboard:'Overview',expenses:'Expenses',goal:'Savings'}[route()]
  const recapLink = route()==='dashboard' ? '<a class="outline recap-link" href="#recap">Month in review</a>' : ''
  return `<div class="row heading"><div><small>${pageData.own?'Your budget':'Demo workspace'} · ${new Date().toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</small><h1>${title}</h1></div><div class="overview-actions">${recapLink}${action('add','Add expense','btn','plus')}</div></div>
  ${route()==='dashboard'?`<div class="grid overview">${balance(pageData)}<section class="card spending-panel" aria-labelledby="spending-activity-title"></section><section class="card category-panel" aria-labelledby="spending-categories-title"></section>${renderHabitTools(pageData, {money, escape})}${expenses(false)}<div class="stack">${goal()}${coaching()}</div></div>${renderStudentTools()}`:route()==='expenses'?expenses(true):`<div class="grid">${goal()}${coaching()}</div>`}
  <div class="workspace-end">${pageData.own?'':action('own','Start my own budget','outline')}${action('sample',pageData.own?'Load sample budget':'Reset demo','plain','rotate-ccw')}</div>`
}
function input(name,title,value='',type='text',extra='') {
  return `<label>${title}<input name="${name}" type="${type}" required value="${escape(value)}" ${extra}></label>`
}
let disposeInteractivePage
let renderedPage
function render() {
  disposeInteractivePage?.()
  disposeInteractivePage = undefined
  load()
  navigation()
  const page = route()
  renderedPage = page
  const isLanding = !['dashboard', 'expenses', 'goal', 'terms', 'recap'].includes(page)
  document.body.classList.toggle('home-page', isLanding)
  main.innerHTML = page==='recap'?'<section class="recap" aria-label="Month in review"></section>':['dashboard','expenses','goal'].includes(page)?workspace():page==='terms'?
    `<section class="card terms"><h1>Terms & privacy</h1><h2>Using SemSpend</h2><p>SemSpend helps you review your spending and plan a budget. Its suggestions depend on the entries you add, so check the amounts and categories. Recording savings updates your progress; it does not move money.</p><h2>Demo data</h2><p>Your expenses, goals and check-ins are saved in this browser. Anyone with access to the browser’s storage may be able to read them. Clearing site data deletes these local records. Do not enter bank passwords or card numbers.</p><h2>Reminders</h2><p>The reminder downloads as a calendar file. Import it to create a weekly event, then use your calendar to change its alerts or delete it.</p><a href="#home">Back to home</a></section>`: '<section id="landing-root" aria-label="SemSpend"><p class="landing-loading">Loading SemSpend… <a href="#dashboard">Open the demo</a></p></section>'
  if (page === 'dashboard') {
    mountSpending(main, pageData.entries, {
      money, displayDate, escape,
      openCategory(category) {
        filter = category
        location.hash = 'expenses'
      }
    })
    bindHabitTools(main, pageData, {money})
    bindStudentTools(main, pageData, {money, escape})
    if (location.hash === '#dashboard/studio') {
      main.querySelector('#studio').scrollIntoView()
      main.querySelector('#studio-title').focus({preventScroll:true})
    }
  }
  const recap = main.querySelector('.recap')
  const landing = main.querySelector('#landing-root')
  if (recap || landing) {
    const styles = document.createElement('link')
    styles.rel = 'stylesheet'
    styles.href = 'recap-controls.css?v=40'
    document.head.append(styles)
    const target = recap || landing
    disposeInteractivePage = () => styles.remove()
    const module = recap ? import('./recap.js?v=40') : import('./landing-ui.js?v=40')
    module.then(ui => {
      if (!target.isConnected) return
      const unmount = recap
        ? ui.mountRecap(recap, pageData.entries, {money, escape, displayDate})
        : ui.mountLanding(landing)
      disposeInteractivePage = () => {
        unmount()
        styles.remove()
      }
      if (landing) scrollLanding()
    }).catch(error => {
      if (!target.isConnected) return
      console.error(error)
      const message = target.querySelector('p')
      if (message) message.firstChild.textContent = 'The landing page could not load. '
      else target.textContent = 'The review could not load. Reload the page to try again.'
    })
  }
  refreshIcons()
}
function scrollLanding(animate = false) {
  const smooth = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const behavior = smooth ? 'smooth' : 'instant'
  const target = location.hash.slice(1).split('/')[1]
  if (target) document.getElementById(target)?.scrollIntoView({behavior})
  else window.scrollTo({top: 0, behavior})
}
function amount(name,label,value,min=0.01) {
  return input(name,label,value || min===0 ? value/100:'','number',`min="${min}" max="100000000" step="0.01" placeholder="0.00"`)
}
function edit(kind,id) {
  const item = pageData.entries.find(e=>e.id===id)
  const {budget,goal,saved,target} = pageData
  const fields = {
    budget:['Monthly budget',amount('budget','Monthly limit (₹)',budget)],
    goal:['Savings goal',input('title','What are you saving for?',goal,'text','maxlength="60"')+amount('target','Target (₹)',target)+amount('saved','Already saved (₹)',saved,0)],
    deposit:['Record savings',amount('deposit','Amount set aside (₹)')],
    add:[item?'Edit expense':'Add expense',input('title','Purchase',item?.title||'','text','maxlength="70" placeholder="e.g. Bus fare"')+
      amount('amount','Amount (₹)',item?.amount)+
      `<label>Category<select name="category">${Object.keys(categories).map(c=>`<option ${c===(item?.category||'Other')?'selected':''}>${c}</option>`).join('')}</select></label>`+
      input('date','Date',item?.date||dateKey(),'date',`max="${dateKey()}"`)]
  }
  const [title,body] = fields[kind]
  modal.innerHTML = `<form><div class="row"><h2>${title}</h2>${action('close','Cancel','plain')}</div>${body}<button class="btn wide">Save</button>${item?action('delete','Delete expense','plain'):''}</form>`
  const form = modal.querySelector('form')
  if (kind==='add') {
    let automatic = !item
    form.elements.category.onchange = ()=> automatic=false
    form.elements.title.oninput = event=>{
      if(automatic) form.elements.category.value=categorize(event.target.value,pageData.entries)
    }
    if(item) form.querySelector('[data-do="delete"]').onclick = ()=>{
      const index = pageData.entries.indexOf(item)
      pageData.entries.splice(index, 1)
      save()
      notify(`Deleted ${item.title}`, () => pageData.entries.splice(index, 0, item))
    }
  }
  form.onsubmit = event=>{
    event.preventDefault()
    const data = Object.fromEntries(new FormData(form))
    if (data.title!==undefined && !data.title.trim()) return form.elements.title.focus()
    let undo
    if (kind==='add') {
      const entry = {...data,title:data.title.trim(),amount:cents(data.amount),id:id||crypto.randomUUID()}
      if(item) Object.assign(item,entry)
      else {
        pageData.entries.unshift(entry)
        undo = () => pageData.entries = pageData.entries.filter(e=>e!==entry)
      }
      filter='All'
    }
    if(kind==='budget') pageData.budget=cents(data.budget)
    if(kind==='goal') Object.assign(pageData,{goal:data.title.trim(),target:cents(data.target),saved:cents(data.saved)})
    if(kind==='deposit') pageData.saved+=cents(data.deposit)
    save()
    notify({add:item?'Expense updated':'Expense added',budget:'Monthly budget updated',goal:'Savings goal saved',deposit:pageData.saved>=pageData.target?'Goal reached':'Savings recorded'}[kind], undo)
  }
  modal.setAttribute('aria-label',title)
  modal.showModal()
  form.querySelector('input').focus()
}
function calendar() {
  const start = dateKey(7).replaceAll('-','')
  const stamp = new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SemSpend//Student Coach//EN','BEGIN:VEVENT',
    'UID:'+crypto.randomUUID()+'@semspend','DTSTAMP:'+stamp,'DTSTART:'+start+'T180000','DURATION:PT15M','RRULE:FREQ=WEEKLY',
    'SUMMARY:SemSpend weekly budget check-in','BEGIN:VALARM','TRIGGER:-PT5M','ACTION:DISPLAY','DESCRIPTION:Review your spending and savings',
    'END:VALARM','END:VEVENT','END:VCALENDAR','']
  const anchor=document.createElement('a')
  anchor.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}))
  anchor.download='semspend-weekly.ics'
  anchor.click()
  setTimeout(()=>URL.revokeObjectURL(anchor.href),2000)
  notify('Reminder downloaded. Import the file into your calendar to add the weekly check-in.')
}
document.addEventListener('click', event=>{
  const sectionLink = event.target.closest('.landing a[href^="#home"]')
  if (sectionLink?.hash === location.hash && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault()
    scrollLanding(true)
    return
  }
  const button = event.target.closest('[data-do]')
  if(!button) return
  const kind = button.dataset.do
  if(['budget','goal','add','deposit','edit'].includes(kind)) edit(kind==='edit'?'add':kind,button.dataset.id)
  if(kind==='all-expenses') filter = 'All'
  if(kind==='close') modal.close()
  if(kind==='sample') ask('Load the sample budget?', 'This replaces the expenses, goal and money tools saved in this browser.', 'Load sample', () => {
    pageData=initial(true)
    filter='All'
    try {localStorage.removeItem(toolsKey)} catch {}
    save()
    notify('Sample budget loaded')
  })
  if(kind==='own') startOwn()
  if(kind==='check') {
    pageData.checkin=dateKey()
    save()
  }
  if(kind==='calendar') calendar()
})
document.addEventListener('change',event=>{
  if(event.target.id==='filter') {
    filter=event.target.value
    render()
    $('#filter').focus()
  }
})
window.onhashchange=()=>{
  modal.close()
  if (renderedPage === 'home' && route() === 'home') scrollLanding(true)
  else {
    window.scrollTo(0, 0)
    render()
  }
}
render()
