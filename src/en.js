// English copy for the first farm scene.
export const copy = {
  controls:
    'Harvest carrots and potatoes and deliver them to rabbits and moles at their stalls. Use the arrow keys, WASD, a mouse or touch.',
  harvest: (count) => `Pick ${count} more carrots`,
  coins: (amount) => `+${amount} coins`,
  level: (level) => `Level ${level}`,
  capacity: (amount, hills) => `Backpack upgraded! Carry ${amount} ${hills ? 'crops' : 'carrots'}`,
  order: (count, potatoes = false) =>
    count === 0
      ? 'Order complete'
      : `${count} ${potatoes ? (count === 1 ? 'potato' : 'potatoes') : count === 1 ? 'carrot' : 'carrots'} left`,
}
