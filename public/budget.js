export const categories = {
  Food: ['utensils','coffee tea chai canteen lunch breakfast dinner snacks pizza burger cafe swiggy zomato samosa grocery groceries mess food restaurant milk'],
  Travel: ['bus','bus metro train auto cab petrol uber ola ticket rickshaw transport travel taxi fuel'],
  Study: ['book-open','books textbook notebook print printing pen stationery library tuition fees class course study exam'],
  Fun: ['gamepad-2','movie games netflix spotify music theater concert gaming cinema subscription fun'],
  Shopping: ['shopping-bag','clothes shoes shopping amazon flipkart shirt bag fashion myntra'],
  Bills: ['house','rent hostel electricity recharge phone internet wifi laundry bill'],
  Other: ['shapes','medicine gift other']
}
const tokens = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []
// Multinomial Naive Bayes with a small starter vocabulary and the user's labels.
export function categorize(title, history) {
  const words = tokens(title)
  if (!words.length) return 'Other'
  const vocabulary = new Set()
  const models = Object.entries(categories).map(([name, [,examples]]) => {
    const training = tokens(examples)
    for (const entry of history) {
      if (entry.category === name) training.push(...tokens(entry.title), ...tokens(entry.title))
    }
    const counts = new Map()
    for (const word of training) {
      counts.set(word, (counts.get(word) || 0) + 1)
      vocabulary.add(word)
    }
    return {name, counts, size: training.length}
  })
  const known = words.filter(word => vocabulary.has(word))
  if (!known.length) return 'Other'
  const score = model => known.reduce((sum, word) =>
    sum + Math.log(((model.counts.get(word) || 0) + 1) / (model.size + vocabulary.size)), 0)
  return models.sort((a,b) => score(b) - score(a))[0].name
}
export function dateKey(offset = 0) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
}
export const total = list => list.reduce((sum,item) => sum + item.amount,0)
// Whole rupees have no decimals; anything else always shows two (₹12.50, not ₹12.5).
export const money = paise => '₹' + (paise/100).toLocaleString('en-IN',
  {minimumFractionDigits: Math.round(paise) % 100 ? 2 : 0, maximumFractionDigits: 2})
// Whole percentages that always add up to 100 (largest remainder method).
export function shares(amounts) {
  const sum = amounts.reduce((a,b) => a+b, 0)
  if (!sum) return amounts.map(() => 0)
  const exact = amounts.map(amount => amount / sum * 100)
  const result = exact.map(Math.floor)
  const spare = 100 - result.reduce((a,b) => a+b, 0)
  exact.map((value,i) => [value - result[i], i]).sort((a,b) => b[0]-a[0] || a[1]-b[1])
    .slice(0, spare).forEach(([,i]) => result[i]++)
  return result
}
export function initial(sample) {
  const rows = [
    ['Campus coffee',85,0],['Metro pass',350,0],['Canteen lunch',135,1],
    ['Campus coffee',85,1],['Course books',640,2],['Movie night',280,3],
    ['Campus coffee',85,3],['Canteen lunch',135,4],['Metro',65,4],
    ['Shoes',1050,5],['Campus coffee',85,6],['Hostel rent',2500,8]
  ]
  return {budget:sample?1000000:0, goal:sample?'New headphones':'', target:sample?400000:0,
    saved:sample?160000:0, checkin:'', entries:sample?rows.map(([title,amount,days])=>({
      id:crypto.randomUUID(), title, amount:amount*100, date:dateKey(-days), category:categorize(title,[])
    })):[]}
}
export function repeat(list) {
  const groups = new Map()
  for (const entry of list) {
    const key = entry.title.trim().toLowerCase()
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key).push(entry)
  }
  return [...groups.values()].filter(group => group.length > 1).sort((a,b)=>total(b)-total(a))[0]
}
