import {Matrix4,Quaternion,Vector3} from 'three'

// Average small pose fluctuations. Drop history immediately during deliberate motion.
export class StablePose {
  private samples=Array.from({length:5},()=>({p:new Vector3(),q:new Quaternion()}))
  private count=0
  private cursor=0
  private position=new Vector3()
  private rotation=new Quaternion()
  private unit=new Vector3(1,1,1)
  reset(){this.count=this.cursor=0}
  update(matrix:Matrix4){
    const sample=this.samples[this.cursor]
    sample.p.setFromMatrixPosition(matrix)
    sample.q.setFromRotationMatrix(matrix).normalize()
    this.cursor=(this.cursor+1)%5
    this.count=Math.min(5,this.count+1)
    this.position.copy(sample.p)
    this.rotation.copy(sample.q)
    let n=1
    for(let i=1;i<this.count;i++){
      const other=this.samples[(this.cursor+4-i)%5]
      if(sample.p.distanceToSquared(other.p)>.000144 || sample.q.angleTo(other.q)>.009) break
      n++
      this.position.lerp(other.p,1/n)
      this.rotation.slerp(other.q,1/n)
    }
    this.count=n
    return matrix.compose(this.position,this.rotation,this.unit)
  }
}
