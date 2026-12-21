// Fixed vocabulary shared with the collector. No free text or identifiers.
export const events = [
  'trial',
  'restore',
  'demo',
  'resume',
  'harvest',
  'sale',
  'upgrade',
  'hire',
  'unlock',
  'travel',
  'warehouse',
  'truck',
  'disconnect',
  'recovered',
  'save_error',
  'script_error',
  'promise_error',
  'graphics_error',
  'asset_error',
  'audio_error',
]
export const validEvent = ([name, zone, count]) =>
  events.includes(name) &&
  Number.isInteger(zone) &&
  zone >= 0 &&
  zone < 10 &&
  Number.isInteger(count) &&
  count > 0 &&
  count <= 999
