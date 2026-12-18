import * as T from 'three'

// A camera-facing plaque on the front lip of the cap pedestal.
export function shiftClock(scene, pad) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 152
  const ctx = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sign = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
  sign.position.set(pad.x, 0.34, pad.z + 0.69)
  sign.scale.set(1.44, 0.57, 1)
  sign.visible = false
  scene.add(sign)

  let last
  return function update(remaining) {
    sign.visible = !!remaining
    if (remaining && remaining !== last) {
      last = remaining
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.beginPath()
      ctx.roundRect(6, 6, 372, 132, 66)
      ctx.fillStyle = '#245832'
      ctx.shadowColor = '#55290399'
      ctx.shadowOffsetY = 12
      ctx.fill()
      ctx.shadowOffsetY = 0
      ctx.lineWidth = 10
      ctx.strokeStyle = '#fff4bb'
      ctx.stroke()

      ctx.lineCap = 'round'
      ctx.lineWidth = 8
      ctx.fillStyle = ctx.strokeStyle = '#fffbda'
      ctx.beginPath()
      ctx.arc(69, 77, 29, 0, Math.PI * 2)
      ctx.moveTo(61, 36)
      ctx.lineTo(77, 36)
      ctx.moveTo(69, 60)
      ctx.lineTo(69, 77)
      ctx.lineTo(81, 84)
      ctx.stroke()
      ctx.font = '900 88px Nunito, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(remaining, 227, 103, 223)
      map.needsUpdate = true
    }
    return sign
  }
}
