import { icons, labels, ovenMenu } from './chapter.js'
import { bakeTime, bakeLimit, ovenBatch, ovenSlots } from './baking.js'
import './oven-menu.css'

export function chooseRecipe(s, bake) {
  const menu = document.getElementById('oven-menu')
  const form = menu.querySelector('#oven-batch')
  const list = menu.querySelector('#oven-recipes')
  const title = menu.querySelector('#oven-title')
  const queue = menu.querySelector('#oven-queue')
  const done = queue.querySelector('[data-done]')
  const now = () => Math.floor(Date.now() / 1000)
  function showQueue() {
    const batch = ovenBatch(s, now())
    queue.hidden = !batch
    if (!batch) return
    const { entries, left } = batch
    queue.querySelector('strong').textContent = 'Queue · ' + entries.length + '/' + ovenSlots
    queue.querySelector('span').textContent = left ? 'Done in ' + left + 's' : 'Ready to collect'
    const items = entries.map(({ quantity, ready, product }) => {
      const row = document.createElement('li')
      row.textContent = icons[product] + ' ' + ready + '/' + quantity + (ready === quantity ? ' ✓' : '')
      row.setAttribute('aria-label', labels[product] + ' · ' + ready + ' of ' + quantity + ' ready')
      return row
    })
    queue.querySelector('ol').replaceChildren(...items)
  }
  function showRecipes() {
    const oven = ovenMenu(s, now())
    const size = ovenBatch(s, now())?.entries.length ?? 0
    const full = size >= ovenSlots
    title.textContent = full ? 'Queue full' : size ? 'Add a recipe' : 'Choose a recipe'
    form.hidden = true
    list.hidden = full
    done.hidden = false
    showQueue()
    menu.scrollTop = 0
    const bag = [4, 5, 2].map((id) => icons[id] + ' ' + labels[id] + ' ' + s.stock[id])
    menu.querySelector('#oven-bag').textContent = bag.join('   ')
    menu.querySelector('#oven-order').textContent = full
      ? 'Collect finished batches to make room.'
      : 'Customer wants ' + icons[oven.requested] + ' ' + labels[oven.requested].toLowerCase()
    list.replaceChildren(...(full ? [] : oven.choices.map(recipeRow)))
  }
  function chooseAmount(job) {
    const max = bakeLimit(s, job)
    title.textContent = job.icon + ' ' + labels[job.product]
    done.hidden = true
    list.hidden = true
    form.hidden = false
    const minus = form.querySelector('[data-less]')
    const plus = form.querySelector('[data-more]')
    const all = form.querySelector('[data-max]')
    const confirm = form.querySelector('[data-bake]')
    let count = 1
    function show(n) {
      count = Math.min(max, Math.max(1, n))
      minus.disabled = count === 1
      plus.disabled = all.disabled = count === max
      form.querySelector('output').textContent = count
      const time = count * bakeTime(s, job.arg)
      const costs = job.inputs.map(([id, amount]) => icons[id] + ' ' + amount * count)
      form.querySelector('.batch-cost').textContent = costs.join('  ·  ') + '   ⏱ ' + time + 's'
      confirm.textContent = (s.jobs[3] ? 'Add to queue × ' : 'Bake × ') + count
    }
    minus.onclick = () => show(count - 1)
    plus.onclick = () => show(count + 1)
    all.onclick = () => show(max)
    form.querySelector('[data-back]').onclick = showRecipes
    confirm.onclick = async () => {
      for (const button of form.querySelectorAll('button')) button.disabled = true
      confirm.textContent = 'Adding…'
      const updated = await bake(job.arg, count)
      if (!menu.open) return
      if (!updated) return menu.close()
      s = updated
      showRecipes()
    }
    confirm.disabled = form.querySelector('[data-back]').disabled = false
    show(1)
    menu.scrollTop = 0
  }
  function recipeRow(job) {
    const row = document.createElement('button')
    row.type = 'button'
    row.disabled = job.disabled
    row.dataset.recipe = job.arg
    const name = labels[job.product]
    const time = bakeTime(s, job.arg) + 's'
    const action = job.full ? 'Bag full' : job.missing ? 'Need more' : 'Choose'
    row.innerHTML = `
      <span class="pastry">${job.icon}</span>
      <span>${name} <small>· ${time}</small><span class="ingredients"></span></span>
      <span class="bake">${action}</span>`
    const ingredients = job.inputs.map(([id, n]) => {
      const item = document.createElement('span')
      item.textContent = icons[id] + ' ' + n
      if (s.stock[id] < n) item.className = 'short'
      return item
    })
    row.querySelector('.ingredients').append(...ingredients)
    const needs = job.inputs.map(([id, n]) => n + ' ' + labels[id]).join(', ')
    row.setAttribute('aria-label', action + ' · ' + name + ' · ' + time + ' · ' + needs)
    row.onclick = () => chooseAmount(job)
    return row
  }
  showRecipes()
  done.onclick = menu.querySelector('.glass-close').onclick = () => menu.close()
  const timer = setInterval(showQueue, 1000)
  menu.onclose = () => {
    clearInterval(timer)
    list.replaceChildren()
    for (const button of form.querySelectorAll('button')) button.onclick = null
  }
  menu.showModal()
}
