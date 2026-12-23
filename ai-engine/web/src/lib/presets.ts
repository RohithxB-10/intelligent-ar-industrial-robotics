import type {Label} from './fieldGeometry'
import {parts} from './fieldGeometry'
import {Vector3} from 'three'
import {readOutlines,type Outlines} from './fieldOutline'

export type Preset={id:string;name:string;moving:boolean;tagged?:boolean;tagFrame?:number[];labels:Label[];paths:[string,number[][]][]}
const store='roboviz.presets.v1'
export function presets():Preset[] {
  try {
    const saved=localStorage.getItem(store)
    if(saved) return JSON.parse(saved)
    const labels:Label[]=JSON.parse(localStorage.getItem('roboviz.irb2600.two-view.v1')||'[]')
      .filter((l:Label)=>parts.includes(l.name)&&[l.pos,l.side].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))
    return labels.length?[snapshot({id:'legacy',name:'Original scan',moving:false},labels,readOutlines())]:[]
  }catch{return []}
}
export function snapshot(p:Pick<Preset,'id'|'name'|'moving'|'tagFrame'|'tagged'>,labels:Label[],paths:Outlines):Preset{
  return {...p,labels:structuredClone(labels),paths:Array.from(paths,([name,list])=>[name,list.map(v=>v.toArray())])}
}
export function restore(p:Preset):Outlines {
  return new Map(p.paths.map(([name,list])=>[name,list.map(v=>new Vector3().fromArray(v))]))
}
export function savePreset(p:Preset){
  try {
    localStorage.setItem(store,JSON.stringify([p,...presets().filter(item=>item.id!==p.id)]))
    return true
  }catch{return false}
}

