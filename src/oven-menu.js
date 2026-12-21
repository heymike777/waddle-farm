import { icons, labels } from './chapter.js'
import { bakeTime, bakeLimit } from './baking.js'
import './oven-menu.css'

export function chooseRecipe(s, oven, bake) {
  const menu = document.getElementById('oven-menu')
  const form = menu.querySelector('#oven-batch')
  const list = menu.querySelector('#oven-recipes')
  const title = menu.querySelector('#oven-title')
  function showRecipes() {
    title.textContent = 'Choose a recipe'
    form.hidden = true
    list.hidden = false
    menu.scrollTop = 0
  }
  function chooseAmount(job) {
    const max = bakeLimit(s, job)
    title.textContent = job.icon + ' ' + labels[job.product]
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
      confirm.textContent = 'Bake × ' + count
    }
    minus.onclick = () => show(count - 1)
    plus.onclick = () => show(count + 1)
    all.onclick = () => show(max)
    form.querySelector('[data-back]').onclick = showRecipes
    confirm.onclick = () => {
      menu.close()
      bake(job.arg, count)
    }
    show(1)
    menu.scrollTop = 0
  }
  showRecipes()
  const bag = [4, 5, 2].map((id) => icons[id] + ' ' + labels[id] + ' ' + s.stock[id])
  menu.querySelector('.glass-close').onclick = () => menu.close()
  menu.querySelector('#oven-bag').textContent = bag.join('   ')
  menu.querySelector('#oven-order').textContent =
    'Customer wants ' + icons[oven.requested] + ' ' + labels[oven.requested].toLowerCase()
  const rows = oven.choices.map((job) => {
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
  })
  list.replaceChildren(...rows)
  menu.onclose = () => {
    list.replaceChildren()
    for (const button of form.querySelectorAll('button')) button.onclick = null
  }
  menu.showModal()
}
