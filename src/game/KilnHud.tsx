import { KILN } from './kiln'
import type { KilnCue, State } from './types'

export type KilnFlash = Exclude<KilnCue,'kilnStrike'>
const names: Record<KilnFlash,string> = {kilnPlant:'架炉',kilnBeat:'缘拍',kilnDraw:'引月',kilnClose:'合炉'}
type Furnace = State['technique']['kiln']
type Book = NonNullable<State['kilnBook']>
export const kilnPhase = (k:Furnace) => !k?'idle':k.age+1e-9>=KILN.ready?'recast':'arming'
const bookProgress = (book:Book) => `${Number(book.doubleCut)+Number(book.fullSeal)}/2`
export function kilnSnapshot(s:State) {
  const k=s.technique.kiln
  return {phase:kilnPhase(k),seals:k?.seals,left:k?Math.max(0,KILN.end-k.age):0,book:s.kilnBook&&{...s.kilnBook}} as const
}
type KilnHud = ReturnType<typeof kilnSnapshot>
export function skillAction(k:KilnHud,cd:number,riposte:number,tech:{skill:string;short:string;skillHint:string}) {
  const title=tech.skill+' · '+tech.skillHint
  if(k.phase==='arming')return {state:'arming',label:'落定中',hint:'请稍候',cd:0,title:'月炉尚未落定。等武技变为「回收」再按 Q。',ariaText:'月炉落定中，暂不能回收'}
  if(k.phase==='recast'){
    const left=(Math.ceil(k.left*10)/10).toFixed(1)
    return {state:'recast',label:'回收',hint:`合·${left}s`,cd:0,title:`引月：再按 Q 切回当前位置；不按则在 ${left} 秒后合炉。炉印 ${k.seals}/2。`,ariaText:`回收，引月就绪，炉印 ${k.seals}/2，距合炉 ${left} 秒`}
  }
  return {state:riposte>0?'counter':cd>0?'cooling':'ready',label:riposte>0?'反击':'武技',hint:riposte>0?'逆潮震断':cd>0?`${cd.toFixed(1)}s`:tech.short,cd:riposte>0?0:cd,title:k.book?`${title} 本局猎谱 ${bookProgress(k.book)}，暂停可查两式。`:title}
}
export function KilnMark({event,seals,book}:{event?:KilnFlash;seals?:number;book:Book}) {
  if(!event && seals===undefined)return <span className="ew-kiln-mark ew-kiln-count" aria-hidden="true">谱 {bookProgress(book)}</span>
  return <span className="ew-kiln-mark" data-kiln-event={event} data-kiln-seals={seals} aria-hidden="true">
    {event?names[event]:'炉印'}{seals!==undefined&&<span className="ew-kiln-stamps"><i data-lit={seals>=1}/><i data-lit={seals>=2}/></span>}
  </span>
}
export function KilnBookPanel({book}:{book:Book}) {
  const rows=[['doubleCut','一轮双截','一次引月截中至少两敌，刷新闪避。'],['fullSeal','双印合炉','带两枚炉印合炉并击中敌人，刷新震荡。']] as const
  return <section className="ew-kiln-book" data-kiln-book={bookProgress(book)} aria-label="本局双式猎谱">
    <header><strong>双式猎谱</strong><small>本局各奖一次 · 重试重置</small></header>
    <dl>{rows.map(([key,name,condition])=><div key={key} data-complete={book[key]}><dt>{name}<b>{book[key]?'已完成':'未完成'}</b></dt><dd>{condition}</dd></div>)}</dl>
  </section>
}
