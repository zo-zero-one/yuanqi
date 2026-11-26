import * as T from 'three'

// The same board ends anchor the nail heads in the 3D deck and the grain on its surface.
export const deckHalfWidth = 11.6
export const boardWidth = .86
export const boardSeam = (row: number) => Math.sin(row * 2.14 + .67) * 4.8

export function deckSurface() {
  const canvas = document.createElement('canvas')
  const size = 1024
  canvas.width = size
  canvas.height = size
  const c = canvas.getContext('2d')!
  const height = 27 * boardWidth
  const tones = ['#827d70', '#868176', '#8a8073', '#7a7971', '#878277']
  let seed = 1761
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  c.fillStyle = '#494b47'
  c.fillRect(0, 0, size, size)
  for (let row = -13; row <= 13; row++) {
    const y = (row + 13) * size / 27
    const h = size / 27, joint = size * (.5 + boardSeam(row) / (2 * deckHalfWidth))
    for (const [start, end] of [[0, joint], [joint, size]]) {
      const width = end - start
      c.fillStyle = tones[Math.floor(random() * tones.length)]
      c.fillRect(start + 1, y + 1, width - 2, h - 1.5)
      c.save()
      c.beginPath()
      c.rect(start + 1, y + 1, width - 2, h - 2)
      c.clip()
      const knot = start + width * (.15 + random() * .7), knotY = y + h * (.35 + random() * .3)
      for (let strand = 0; strand < 40; strand++) {
        const base = y + random() * h, left = start - 4 + random() * width * .75
        const length = (.13 + random() * .72) * width
        const phase = random() * 6.28
        c.beginPath()
        for (let j = 0; j <= 14; j++) {
          const x = left + length * j / 14
          const bend = Math.exp(-((x-knot) ** 2) / 740) * Math.exp(-((base-knotY) ** 2) / 85)
          const yy = base + Math.sin(x * .024 + phase) * .85 + (base < knotY ? -4 : 4) * bend
          if (j === 0) c.moveTo(x, yy)
          else c.lineTo(x, yy)
        }
        c.strokeStyle = strand % 4 === 0 ? '#dfc59e33' : '#3e46442a'
        c.lineWidth = .5 + random() * 1.1
        c.stroke()
      }
      c.strokeStyle = '#413e362e'
      for (let j = 1; j <= 3; j++) {
        c.beginPath(); c.ellipse(knot, knotY, j * 5, j * .95, 0, 0, Math.PI * 2); c.stroke()
      }
      c.restore()
    }
  }
  const shade = c.createRadialGradient(size*.48,size*.43,size*.16,size*.49,size*.5,size*.70)
  shade.addColorStop(0,'#e3d7b412'); shade.addColorStop(.60,'#243e4505'); shade.addColorStop(1,'#0d313f99')
  c.fillStyle=shade; c.fillRect(0,0,size,size)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 2
  const deck = new T.Mesh(new T.PlaneGeometry(deckHalfWidth*2,height),new T.MeshBasicMaterial({map:texture}))
  deck.rotation.x = -Math.PI/2
  deck.position.y = -.004
  return deck
}
