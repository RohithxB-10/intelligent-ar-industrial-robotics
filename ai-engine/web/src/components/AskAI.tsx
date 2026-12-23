import { TRAINING_SCENARIOS } from '../data/training'
import { troubleshoot } from '../lib/troubleshoot'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { INITIAL_COMPONENTS, ROBOT_DISPLAY_NAME, type ComponentId } from '../data/components'
import { askNemotron, ask, endpoint, type Context, type Reply } from '../lib/assistant'
import './AskAI.css'

type Turn = { question:string; reply?:Reply }
function AskPanel({context,close}:{context:Context;close:()=>void}) {
  const [ctx,setContext]=useState(context)
  const [question,setQuestion]=useState('')
  const [turns,setTurns]=useState<Turn[]>([])
  const pending=useRef<AbortController|null>(null)
  const log=useRef<HTMLDivElement>(null)
  const busy=!!turns.length && !turns.at(-1)?.reply
  const suggestions=['Repair problems',ctx.detail?'What is this detail?':'What does this do?',ctx.id==='J3'?'Where is the gearbox?':'What’s inside?']
  useEffect(()=>()=>pending.current?.abort(),[])
  useEffect(()=>{ if(log.current) log.current.scrollTop=log.current.scrollHeight },[turns])
  async function send(value:string) {
    const q=value.trim()
    if (!q || pending.current) return
    const controller=new AbortController()
    pending.current=controller
    setQuestion('')
    setTurns(prev=>[...prev,{question:q}])
    try {
      const previous=turns.at(-1)?.reply?.scenario?.joint
      const repair=troubleshoot(q,ctx,previous)
      const local=repair?.scenario || q==='Repair problems' ? repair! : await ask(q,ctx,controller.signal)
      const needsCloud=!local.scenario && q!=='Repair problems' && (repair?.choices || local.notice ||
        /couldn’t match|cannot verify|don’t have|pending manufacturer|Only the Axis/.test(local.text))
      const reply=needsCloud ? await askNemotron(q,ctx,controller.signal,repair ?? local) : local
      if (!controller.signal.aborted) setTurns(prev=>[...prev.slice(-16,-1),{question:q,reply}])
    } finally {
      if (pending.current===controller) pending.current=null
    }
  }
  return <div className="ask-shade" onClick={e=>{if(e.target===e.currentTarget) close()}}
    onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')close()}}>
    <section role="dialog" aria-modal="true" aria-label="Ask AI" className="ask-panel">
      <header><div><strong>Ask AI</strong><small>{ROBOT_DISPLAY_NAME} · {endpoint?'Manual search + metadata':'Local repair guide'}</small></div>
        <button autoFocus aria-label="Close assistant" onClick={close}>×</button></header>
      <select aria-label="Ask about component" value={ctx.id} onChange={e=>{
        pending.current?.abort(); pending.current=null; setTurns([]); setQuestion('')
        setContext({id:e.target.value as ComponentId})
      }}>{INITIAL_COMPONENTS.map(part=><option key={part.id} value={part.id}>{part.title}</option>)}</select>
      {ctx.detail && <small>{ctx.detail.replaceAll('_',' ')}</small>}
      <div className="ask-log" ref={log} role="log" aria-live="polite">
        {!turns.length && <p>Choose a question or type your own.</p>}
        {turns.map(({question,reply},i)=><div key={i}>
          <p className="ask-question">{question}</p>
          {reply ? <><p>{reply.text}</p><small>{reply.source}</small>{reply.choices && TRAINING_SCENARIOS.map(s=><button key={s.id} disabled={busy} onClick={()=>void send(s.title)} style={{whiteSpace:'normal',marginTop:5}}>{s.title}</button>)}{reply.scenario && <button className="run-guide" onClick={()=>{
            close()
            window.dispatchEvent(new CustomEvent('robot-guide',{detail:reply.scenario!.id}))
          }}>Start 3D walkthrough →</button>}{reply.notice && <small>{reply.notice}</small>}</> : <p>Checking local data…</p>}
        </div>)}
      </div>
      <div className="ask-chips">{suggestions.map(s=><button key={s} disabled={busy} onClick={()=>void send(s)}>{s}</button>)}</div>
      <form onSubmit={e=>{e.preventDefault();void send(question)}}>
        <input aria-label="Question" placeholder="Ask about this part…" maxLength={400} value={question} onChange={e=>setQuestion(e.target.value)}/>
        <button disabled={busy || !question.trim()}>Send</button>
      </form>
    </section>
  </div>
}

// Immersive WebXR can only display descendants of its DOM overlay.
export function openAsk(context:Context,host:HTMLElement=document.body) {
  const mount=document.createElement('div')
  const previous=document.activeElement
  const siblings=Array.from(host.children).filter((el):el is HTMLElement=>el instanceof HTMLElement && !el.inert)
  siblings.forEach(el=>{el.inert=true})
  host.append(mount)
  const root=createRoot(mount)
  let closed=false
  function close() {
    if (closed) return
    closed=true
    root.unmount()
    mount.remove()
    siblings.forEach(el=>{el.inert=false})
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true})
  }
  root.render(<AskPanel context={context} close={close}/>)
  return close
}
