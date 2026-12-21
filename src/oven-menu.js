import { bakeTime, icons, labels } from './chapter.js'
import './oven-menu.css'

export function chooseRecipe(s, oven, bake) {
  const menu = document.getElementById('oven-menu')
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
    const action = job.full ? 'Bag full' : job.missing ? 'Need more' : 'Bake'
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
    row.onclick = () => {
      menu.close()
      bake(job.arg)
    }
    return row
  })
  const list = menu.querySelector('#oven-recipes')
  list.replaceChildren(...rows)
  menu.onclose = () => list.replaceChildren()
  menu.showModal()
}
