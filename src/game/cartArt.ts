import { Brush } from './art'

// Wax panels sit over a dark bentwood chassis. Open space around the eggs
// keeps the cargo silhouette readable at the combat camera's distance.
export function cartBody() {
  const b = new Brush()
  const wood = '#4b3534', bronze = '#966843', honey = '#d9933e'
  for (const z of [-.53, .53]) {
    b.stick([-.83,.35,z], [.83,.35,z], .09,.09,wood)
    for (const side of [-1,1]) {
      const x = side * .70
      b.stick([x-.085,.35,z],[x+.085,.35,z],.34,.34,wood,10)
      b.stick([x+side*.085,.35,z],[x+side*.12,.35,z],.25,.24,bronze,10)
      b.solid('gem',[x+side*.13,.35,z],[.07,.12,.12],'#f0c57b')
    }
  }
  b.form([[.37,.56,.70,0,0],[.52,.74,.87,0,0],[.70,.80,.86,0,0]], [wood,bronze],8)
  for (const side of [-1,1]) for (const z of [-.47,.03,.52]) {
    b.solid('rock',[side*.62,.74,z],[.25,.31,.35],honey,[0,.25,side*-.24])
    b.stick([side*.74,.53,z],[side*.76,.91,z-.068],.047,.034,'#ffe0a0')
  }
  for (const side of [-1,1]) {
    b.stick([side*.42,.57,.63],[side*.31,.42,1.13],.075,.05,wood)
    b.stick([side*.57,.63,-.68],[side*.50,1.12,-.64],.064,.045,bronze)
  }
  return b.bake()
}

export function cartEggs() {
  const b = new Brush()
  for (const [x,z,h] of [[-.28,-.27,1],[.28,-.12,.86],[-.06,.36,.78]]) {
    b.form([[.59,.14,.13,x,z],[.76,.29,.26,x,z],[.94,.34,.30,x,z],[.97+h*.26,.27,.23,x,z],[.97+h*.45,.11,.12,x,z],[1+h*.46,.045,.04,x,z]],
      ['#94622f','#dea045','#f7c865','#f8dd84','#fcf2b2'],9,.32)
    b.solid('gem',[x,.96,z+.24],[.105,.14,.055],'#eaf8ad')
  }
  return b.bake()
}
