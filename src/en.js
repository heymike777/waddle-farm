// English copy for the first farm scene.
export const copy = {
  controls: 'Harvest carrots and deliver them to the rabbits. Use the arrow keys, WASD, a mouse or touch.',
  harvest: (count) => `Pick ${count} more carrots`,
  coins: (amount) => `+${amount} coins`,
  level: (level) => `Level ${level}`,
  capacity: (amount) => `Backpack upgraded! Carry ${amount} carrots`,
  order: (count) => (count === 0 ? 'Order complete' : `${count} ${count === 1 ? 'carrot' : 'carrots'} left`),
}
