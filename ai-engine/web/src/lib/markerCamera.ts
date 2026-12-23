import { Matrix4, Quaternion, Vector3 } from 'three'
import { AR } from '../vendor/aruco.js'

type Point = {x:number;y:number}
export function markerPose(points:Point[],w:number,h:number,f:number) {
  if (points.length!==4 || points.some((p,i)=>{
    const q=points[(i+1)%4]
    return Math.hypot(p.x-q.x,p.y-q.y)<24
  })) return null
  // Square-to-image homography, normalized by camera intrinsics.
  // Decompose its columns into marker axes and translation in camera space.
  const [a,b,c,d]=points.map(p=>new Vector3((p.x-w/2)/f,(h/2-p.y)/f,-1))
  const u=b.clone().sub(c),v=d.clone().sub(c)
  const residual=a.clone().sub(b).add(c).sub(d)
  const det=u.x*v.y-u.y*v.x
  if(Math.abs(det)<1e-6) return null
  const g=(residual.x*v.y-residual.y*v.x)/det
  const k=(u.x*residual.y-u.y*residual.x)/det
  const x=b.multiplyScalar(1+g).sub(a)
  const down=d.multiplyScalar(1+k).sub(a)
  const scale=.16/(x.length()+down.length())
  const center=a.addScaledVector(x,.5).addScaledVector(down,.5).multiplyScalar(scale)
  if(center.z>=0 || Math.abs(x.clone().normalize().dot(down.clone().normalize()))>.35) return null
  x.normalize()
  const z=new Vector3().crossVectors(down,x).normalize()
  const y=new Vector3().crossVectors(z,x).normalize()
  const m=new Matrix4().makeBasis(x,y,z).setPosition(center)
  return m.elements.every(Number.isFinite) ? m : null
}

export async function markerCamera(root:HTMLElement) {
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{
    facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}
  }})
  const video=document.createElement('video')
  video.className='field-camera'
  video.muted=true
  video.playsInline=true
  video.srcObject=stream
  root.prepend(video)
  const stop=()=>{stream.getTracks().forEach(t=>t.stop());video.srcObject=null;video.remove()}
  try {
    await video.play()
    const detector=new AR.Detector({maxHammingDistance:2})
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!
    const pos=new Vector3(), rotation=new Quaternion(), unit=new Vector3(1,1,1)
    let last=-100, locked=false
    return {stop, sample(time:number,world:Matrix4,projection:Matrix4,width:number,height:number){
      if(time-last<50) return locked
      last=time
      const scale=640/Math.max(video.videoWidth,video.videoHeight)
      const w=Math.round(video.videoWidth*scale),h=Math.round(video.videoHeight*scale)
      if(!w||!h||!width||!height||video.readyState<2||!stream.active) return locked=false
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h}
      ctx.drawImage(video,0,0,w,h)
      const found=detector.detect(ctx.getImageData(0,0,w,h)).filter(m=>m.id===42)
      const f=Math.max(w,h)*.82
      const pose=found.length===1 && markerPose(found[0].corners,w,h,f)
      if(!pose) return locked=false
      const blend=locked?.72:1
      pos.lerp(new Vector3().setFromMatrixPosition(pose),blend)
      rotation.slerp(new Quaternion().setFromRotationMatrix(pose).normalize(),blend)
      world.compose(pos,rotation,unit).invert()
      const pixels=f*Math.max(width/w,height/h)
      const x=width*.005/pixels,y=height*.005/pixels
      projection.makePerspective(-x,x,y,-y,.01,100)
      return locked=true
    }}
  } catch(error) {stop(); throw error}
}
