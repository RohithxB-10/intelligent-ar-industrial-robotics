import {StablePose} from './stablePose'
import { openAsk } from '../components/AskAI'
import { fieldJoints } from './assistant'
import {overlay, Trace} from './fieldOutline'
import {Matrix4, Ray, Vector3, Quaternion} from 'three'
import {parts, references, alignLabels, tapRay, triangulate} from './fieldGeometry'
import './fieldAR.css'

import {restore,savePreset,snapshot,type Preset} from './presets'
import type {markerCamera} from './markerCamera'

export async function runFieldAR(preset:Preset) {
  const moving=preset.moving
  const tagged=!moving && !!preset.tagged
  const useCamera=moving || tagged
  if (!window.isSecureContext || (!useCamera && !navigator.xr)) throw new Error('Use Android Chrome over HTTPS or USB-forwarded localhost.')
  const root = document.createElement('div')
  root.className = 'field-ar'
  root.innerHTML = `<div class="field-view"><i></i></div>
    <div class="field-top"><strong></strong><button>Exit AR</button></div>
    <div class="field-info" role="status"><b></b><span></span></div>
    <div class="field-controls"><div class="field-parts"></div><div class="field-actions"></div></div>`
  document.body.append(root)
  const view = root.querySelector<HTMLElement>('.field-view')!
  const flash = root.querySelector('i')!
  const badge = root.querySelector('strong')!
  const title = root.querySelector('b')!
  const hint = root.querySelector('span')!
  const picker = root.querySelector<HTMLElement>('.field-parts')!
  const actions = root.querySelector<HTMLElement>('.field-actions')!
  let session: XRSession | undefined, anchor: XRAnchor | undefined
  let closeAsk: (()=>void) | undefined
  const status=document.createElement('div')
  status.className='field-status'
  root.append(status)
  let cameraFeed:Awaited<ReturnType<typeof markerCamera>>|undefined
  let animation=0
  let finish!:()=>void
  const done=new Promise<void>(resolve=>{finish=resolve})
  const leave=()=>{if(session) void session.end(); else cleanup()}
  let ended = false
  const cleanup = () => {
    if(ended) return
    ended = true
    window.removeEventListener('robot-guide',leave)
    cancelAnimationFrame(animation)
    cameraFeed?.stop()
    finish()
    closeAsk?.()
    root.remove()
    anchor?.delete()
    anchor = undefined
  }
  try {
    let gl:WebGL2RenderingContext|null=null, layer:XRWebGLLayer|undefined, space:XRReferenceSpace|undefined
    if(useCamera){
      title.textContent='Starting camera…'
      cameraFeed=await (await import('./markerCamera')).markerCamera(root)
    } else {
      session=await navigator.xr!.requestSession('immersive-ar',{
        requiredFeatures:['dom-overlay'],optionalFeatures:['anchors'],domOverlay:{root}
      })
      session.addEventListener('end',cleanup,{once:true})
      gl=document.createElement('canvas').getContext('webgl2',{alpha:true,xrCompatible:true,depth:false,antialias:false})
      if(!gl) throw new Error('WebGL 2 unavailable.')
      layer=new XRWebGLLayer(session,gl,{framebufferScaleFactor:.35,alpha:true,depth:false,stencil:false,antialias:false})
      session.updateRenderState({baseLayer:layer})
      space=await session.requestReferenceSpace('local')
    }
    if(ended) return
    window.addEventListener('robot-guide',leave)
    root.querySelector('button')!.onclick=leave
    let labels=structuredClone(preset.labels), refs=references(labels)
    let points: Vector3[] = []
    let first: Ray | undefined, base: Matrix4 | null = moving ? new Matrix4() :
      tagged && preset.tagFrame?.length===16 ? new Matrix4().fromArray(preset.tagFrame) : null
    let tracking = false, pending = false, outside = false, temporary = false
    let width = innerWidth, height = innerHeight
    const observer = new ResizeObserver(([e]) => {
      width = e.contentRect.width || innerWidth
      height = e.contentRect.height || innerHeight
    })
    observer.observe(view)
    void done.then(()=>observer.disconnect())
    const cameraFilter=new StablePose(), anchorFilter=new StablePose()
    const world = new Matrix4(), projection = new Matrix4(), vp = new Matrix4()
    const screen = new Vector3()
    const outlines = restore(preset)
    const paint = overlay(view)
    let trace: Trace | null = null
    let focused = ''
    const inverseBase = new Matrix4()
    const cancel = document.createElement('button')
    cancel.textContent = 'Cancel'
    root.querySelector('.field-top')!.prepend(cancel)
    cancel.onclick = () => go('live')
    const askButton=document.createElement('button')
    askButton.className='ask-launch'
    askButton.textContent='Ask AI'
    askButton.hidden=true
    root.querySelector('.field-top')!.insertBefore(askButton,root.querySelector('.field-top')!.lastElementChild)
    askButton.onclick=()=>{
      const part=focused || labels.at(-1)?.name || 'Base'
      closeAsk=openAsk({id:fieldJoints[part] ?? 'BASE'},root)
    }
    const markers = parts.map(name => {
      const dot = document.createElement('div'), text = document.createElement('span')
      dot.className = 'field-marker'
      dot.hidden = true
      text.textContent = name
      text.onclick = () => {
        if (stage!=='live') return
        focused=focused===name ? '' : name
        note=focused ? focused+' selected' : ''
        update()
      }
      dot.append(text)
      view.append(dot)
      return {dot,text}
    })
    type Stage = 'outlinePick'|'outline'|'align'|'teach'|'pick'|'live'|'erase'
    let stage: Stage = labels.length ? (base?'live':'align') : 'teach'
    let name = parts[0], note = ''
    function save() {
      temporary=!savePreset(snapshot({...preset,tagFrame:tagged && base && labels.length ? base.toArray() : undefined},labels,outlines))
      return !temporary
    }
    function go(next: Stage, message = '') {
      if (next!=='outline') trace=null
      focused=''
      stage = next
      first = undefined
      note = message
      outside = false
      update()
    }
    function realign() {
      cameraFilter.reset()
      anchorFilter.reset()
      anchor?.delete()
      anchor = undefined
      base = moving ? new Matrix4() : null
      pending = false
      points = []
      refs = references(labels)
      go(labels.length ? (moving?'live':'align') : 'teach')
    }
    function button(text: string, click: () => void, parent = actions) {
      const b = document.createElement('button')
      b.textContent = text
      b.onclick = click
      parent.append(b)
      return b
    }
    function update() {
      status.textContent=preset.name+'  ·  '+(temporary?'Not saved':useCamera?(tracking?'Marker locked':'Find marker 42'):'Fixed')+'  ·  '+outlines.size+' outlines'
      status.classList.toggle('locked',tracking)
      actions.replaceChildren()
      picker.replaceChildren()
      root.classList.toggle('field-live',stage==='live')
      askButton.hidden = stage!=='live'
      cancel.hidden = stage!=='outline'
      root.classList.toggle('tracing',stage==='outline')
      const align = stage === 'align'
      badge.textContent = (align ? 'ALIGN' : stage === 'live' ? 'LIVE' : 'TEACH') + ' · ' + labels.length + (temporary ? ' temporary' : ' saved')
      if (stage === 'outlinePick') {
        title.textContent = 'Outline a labeled part'
        hint.textContent = 'Mark each corner from two angles. Checked parts have a 3D outline.'
        for (const label of labels) button((outlines.has(label.name)?'✓ ':'')+label.name,()=>{
          name=label.name
          trace=new Trace()
          go('outline')
        },picker)
        button('Back',()=>go('live'))
        return
      }
      if (stage === 'outline' && trace) {
        const draft=trace
        const n=draft.corners.length
        const second=!!draft.first
        badge.textContent='3D · '+n+' locked'
        title.textContent=tracking ? name+' · Corner '+(n+1)+' · '+(second?'2/2':'1/2') : useCamera?'Bring marker 42 back into view':'Waiting for tracking'
        hint.textContent=note || (second ? 'Step sideways. Aim at the same corner and press ✓ when the ring turns green.'
          : n>=3 ? 'Mark another corner with + or tap Finish.' : 'Center the dot on the '+(n?'next':'first')+' corner and press +.')
        if (!n && !second && outlines.has(name)) {
          const remove=button('Remove',()=>{
            remove.textContent='Confirm'
            remove.onclick=()=>{
              outlines.delete(name)
              go('live',save() ? 'Outline removed' : 'Removed for this session only')
            }
          })
        } else {
          const undo=button(second?'Retry':'Undo',()=>{ draft.undo(); note=''; update() })
          undo.disabled=!n && !second
        }
        const add=button(second?'✓':'+',()=>{
          if (!tracking) return
          note=draft.add()
          update()
        })
        add.className='field-add'
        add.setAttribute('aria-label',second?'Confirm 3D corner':'Add corner')
        add.disabled=!tracking
        const finish=button('Finish',()=>{
          if (!draft.canClose()) { note='Add a corner away from the line.'; update(); return }
          outlines.set(name,draft.corners)
          go('live',save() ? name+' highlighted' : 'Outline visible for this session only')
        })
        finish.disabled=n<3 || !tracking || second
        return
      }
      if (stage === 'erase') {
        title.textContent = 'Remove all labels?'
        hint.textContent = 'This clears only the current preset.'
        button('Cancel',()=>go(base ? 'pick' : 'align'))
        button('Delete all',()=>{ labels=[]; outlines.clear(); save(); name=parts[0]; realign() })
        return
      }
      if (stage === 'pick') {
        title.textContent = 'Which part do you want to label?'
        hint.textContent = 'Choose a checked part to move its label.'
        for (const part of parts) button((labels.some(l=>l.name===part) ? '✓ ' : '')+part,()=>{
          name=part; go('teach')
        },picker)
        if (labels.length) {
          button('View live',()=>go('live'))
          button('Clear all',()=>go('erase'))
        }
        return
      }
      if (stage === 'live') {
        title.textContent = outside ? 'Labels outside the view' : note || 'Viewing saved labels'
        hint.textContent = outside ? 'Point back at the robot or realign.' : focused ? 'Tap Ask AI for this part. Tap the label again to deselect.' : 'Tap a label to select it, then tap Ask AI.'
        button('Teach a part',()=>go('pick'))
        button('Outline',()=>go('outlinePick'))
        if(!moving) button('Realign',realign)
      } else {
        const target = align ? refs[points.length].name : name
        title.textContent = first ? '2 of 2 · Tap the same point again' : '1 of 2 · Tap the ' + target
        hint.textContent = note || (first ? 'Move sideways, then tap the same detail on the ' + target + '.'
          : align ? 'To restore labels, tap the point you taught.' + (refs.length===1 ? ' Use the original viewing angle.' : ' Part '+(points.length+1)+' of 2.')
          : 'Choose a detail you can recognize again, like a bolt. Two taps save the label.')
        if (first) button('Retry first tap',()=>go(stage))
        else if (!align) button('Change part',()=>go('pick'))
        if (align) {
          if (points.length) button('Start over',realign)
          button('Clear all',()=>go('erase'))
        } else if (labels.length) button('View live',()=>go('live'))
      }
      if (!tracking) {
        title.textContent = useCamera?'Find marker 42':'Waiting for tracking'
        hint.textContent = tagged?'Mount the tag upright, printed top up. Keep the whole square visible.':useCamera?'Keep the full square and its white border in view.':'Move the phone slowly across a well-lit surface.'
      }
      if (temporary) hint.textContent += ' Browser storage unavailable.'
    }
    space?.addEventListener('reset',realign)
    view.onpointerdown = e => {
      if (!e.isPrimary || !tracking || (stage!=='teach' && stage!=='align')) return
      const rect = view.getBoundingClientRect()
      const x=e.clientX-rect.left, y=e.clientY-rect.top
      flash.style.left=x+'px'
      flash.style.top=y+'px'
      flash.animate([{opacity:1,transform:'scale(.6)'},{opacity:0,transform:'scale(1.6)'}],650)
      const ray = tapRay(2*x/rect.width-1,1-2*y/rect.height,world,projection)
      if (!first) { first=ray; note=''; update(); return }
      const hit = triangulate(first,ray)
      if (hit==='angle') {
        note='Move farther left or right, not just a turn. Tap the same detail again.'
        update(); return
      }
      if (hit==='miss') { go(stage,'The taps missed each other. Start again on a distinctive detail.'); return }
      const facing = first.direction.clone().add(ray.direction).negate().normalize()
      if (stage==='align') {
        points.push(hit)
        if (points.length<refs.length) { go('align'); return }
        base=alignLabels(refs,points,facing)
        if (!base) { points.pop(); go('align','Spacing did not match. Try this part again.'); return }
        pending=!useCamera
        if(tagged) save()
        go('live',tagged && !temporary ? 'Marker linked' : 'Labels restored')
        return
      }
      if (!base) { base=new Matrix4().setPosition(hit); pending=!useCamera }
      const inverse = base.clone().invert()
      labels=labels.filter(l=>l.name!==name)
      labels.push({name,pos:hit.applyMatrix4(inverse).toArray(),side:facing.transformDirection(inverse).toArray()})
      save()
      go('live','✓ '+name+(temporary ? ' placed' : ' saved'))
    }
    update()
    function draw(time:number,frame?:XRFrame){
      if(ended) return
      let valid=false
      if(cameraFeed){
        animation=requestAnimationFrame(t=>draw(t))
        valid=cameraFeed.sample(time,world,projection,width,height)
        if(valid && tagged) cameraFilter.update(world)
        if(valid) vp.copy(world).invert().premultiply(projection)
      } else if(frame && session && gl && layer && space){
        session.requestAnimationFrame(draw)
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
        gl.clear(gl.COLOR_BUFFER_BIT)
        const pose=frame.getViewerPose(space), camera=pose?.views[0]
        const tracked=anchor && frame.getPose(anchor.anchorSpace,space)
        valid=!!camera && !pose?.emulatedPosition && (!anchor || !!tracked)
        if(camera && valid){
          cameraFilter.update(world.fromArray(camera.transform.matrix))
          projection.fromArray(camera.projectionMatrix)
          vp.copy(world).invert().premultiply(projection)
          if (tracked && base) anchorFilter.update(base.fromArray(tracked.transform.matrix))
        }
      }
      if(valid!==tracking){
        if(!valid){ cameraFilter.reset(); anchorFilter.reset() }
        tracking=valid; update()
      }
      if (!tracking || !base) {
        paint.clear()
        if (trace) trace.valid=false
        for (const {dot} of markers) if (!dot.hidden) dot.hidden=true
        return
      }
      if (pending) {
        pending=false
        const current=base, p=new Vector3().setFromMatrixPosition(base), q=new Quaternion().setFromRotationMatrix(base)
        if (frame?.createAnchor && space && session?.enabledFeatures?.includes('anchors')) {
          frame.createAnchor(new XRRigidTransform({x:p.x,y:p.y,z:p.z},{x:q.x,y:q.y,z:q.z,w:q.w}),space)
            .then(a=>{ if (ended || base!==current) a.delete(); else anchor=a })
            .catch(()=>{ /* Local reference space remains usable without an anchor. */ })
        }
      }
      if (trace) {
        const ray=tapRay(0,0,world,projection).applyMatrix4(inverseBase.copy(base).invert())
        trace.aimAt(ray)
        const ready=!!trace.first && typeof trace.result!=='string'
        root.classList.toggle('corner-ready',ready)
        root.classList.toggle('bad-aim',!!trace.first && !ready)
        if (trace.first && !note.startsWith('That corner')) {
          const guidance=ready ? 'Check the dot is on the same corner, then press ✓.'
            : trace.result==='miss' ? 'Aim at the same physical corner until the ring turns green.'
            : 'Step sideways. Aim at the same corner and press ✓ when the ring turns green.'
          if (hint.textContent!==guidance) hint.textContent=guidance
        }
      }
      paint.draw(width,height,vp,base,outlines,trace,trace ? name : outlines.has(focused) ? focused : '')
      let count=0
      for (let i=0;i<markers.length;i++) {
        const {dot,text}=markers[i]
        const label=labels.find(l=>l.name===parts[i])
        if (label) screen.fromArray(label.pos).applyMatrix4(base).applyMatrix4(vp)
        const show=!!label && Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))<=1
        if (dot.hidden===show) dot.hidden=!show
        if (!show) continue
        count++
        const x=Math.round((screen.x+1)*width/2), y=Math.round((1-screen.y)*height/2)
        dot.style.transform=`translate3d(${x}px,${y}px,0)`
        const shift=Math.max(60,Math.min(width-60,x))-x
        text.style.transform=`translate(${shift}px,${y<180 ? 16 : -46}px) translateX(-50%)`
      }
      if (stage==='live' && outside!==(count===0)) { outside=count===0; update() }
    }
    if(session) session.requestAnimationFrame(draw)
    else animation=requestAnimationFrame(t=>draw(t))
    await done
  } catch (error) {
    if (session && !ended) await session.end().catch(()=>{})
    cleanup()
    throw error
  }
}
