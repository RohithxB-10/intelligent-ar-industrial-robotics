import { useRef, useState } from 'react'
import { CameraIcon } from './icons'
import { runFieldAR } from '../lib/fieldAR'
import { presets, type Preset } from '../lib/presets'

export function LiveAR({onFieldChange}: {onFieldChange: (active: boolean) => void}) {
  const dialog=useRef<HTMLDialogElement>(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [items,setItems]=useState<Preset[]>([])
  const [tagged,setTagged]=useState(false)
  const [moving,setMoving]=useState(false)
  const [name,setName]=useState('')
  function show(){
    const list=presets()
    setItems(list)
    setName('Scan '+(list.length+1))
    setError('')
    dialog.current?.showModal()
  }
  async function open(p:Preset){
    dialog.current?.close()
    setBusy(true)
    try {
      onFieldChange(true)
      await runFieldAR(p)
    } catch(e) {
      setError(e instanceof DOMException ? 'Camera or AR unavailable. Allow camera access, then try again in Android Chrome.' : String(e))
      dialog.current?.showModal()
    } finally {
      onFieldChange(false)
      setBusy(false)
    }
  }
  return <>
    <button type="button" disabled={busy} onClick={show}
      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#171717] px-3 py-2 text-xs font-semibold text-white">
      <CameraIcon className="h-4 w-4 text-amber-accent" /> Live AR
    </button>
    <dialog ref={dialog} className="scan-library" aria-label="AR presets">
      <header><div><small>IRB 2600 / LIVE AR</small><h2>Scan presets</h2></div>
        <button aria-label="Close" onClick={()=>dialog.current?.close()}>×</button></header>
      {error && <p role="alert">{error}</p>}
      {items.length>0 && <section>{items.map(p=><div key={p.id}><button className="scan-row" onClick={()=>open(p)}>
        <span><b>{p.name}</b><small>{p.moving?'Moving · 42':p.tagged?'Fixed · 42':'Fixed · realign'} · {p.labels.length} labels · {p.paths.length} outlines</small></span>Open ›
      </button>
      {!p.moving && <button className="tag-option" onClick={()=>open({...p,tagged:!p.tagged,tagFrame:undefined})}>
        {p.tagged?'Open without tag':'Link marker 42'}
      </button>}</div>)}</section>}
      <form onSubmit={e=>{
        e.preventDefault()
        if(!name.trim() || items.some(p=>p.name.toLowerCase()===name.trim().toLowerCase())){
          setError('Choose a unique preset name.');return
        }
        void open({id:crypto.randomUUID(),name:name.trim(),moving,tagged:!moving && tagged,labels:[],paths:[]})
      }}>
        <label>New preset<input value={name} onChange={e=>setName(e.target.value)} maxLength={28} required /></label>
        <div className="scan-toggle">{['Fixed','Moving object'].map((text,i)=>
          <button key={text} type="button" aria-pressed={moving===!!i} onClick={()=>setMoving(!!i)}>{text}</button>)}</div>
        {!moving && <label className="tag-check"><input type="checkbox" checked={tagged} onChange={e=>setTagged(e.target.checked)}/> Use marker 42 for automatic alignment</label>}
        {moving || tagged ? <div className="marker-help">
          <img src="/robot-marker.svg" alt="Tracking marker 42"/>
          <p><a href="/robot-marker.svg" target="_blank" rel="noreferrer">Print marker 42 ↗</a> at 100%. {moving?'Attach it flat to the object.':'Mount it upright beside the robot, printed top facing up.'} Keep it visible and in the same spot for every scan.</p>
        </div> : <p>For stationary objects. Reopen by matching the saved reference points.</p>}
        <button className="scan-start">Start scan →</button>
        <small>Labels and finished outlines autosave in this browser.</small>
      </form>
    </dialog>
  </>
}
