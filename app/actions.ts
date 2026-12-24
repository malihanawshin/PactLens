'use server'
import {cookies} from 'next/headers'
import {createHash,randomBytes} from 'node:crypto'
import {drizzle} from 'drizzle-orm/neon-http'
import {store} from '../db/store'

async function repository(create=false){
 const url=process.env.DATABASE_URL
 if(!url) throw Error('Database unavailable')
 const jar=await cookies()
 let token=jar.get('pl_session')?.value
 if(!token || !/^[a-f0-9]{64}$/.test(token)){
   if(!create)return null
   token=randomBytes(32).toString('hex')
   jar.set('pl_session',token,{httpOnly:true,sameSite:'lax',secure:!!process.env.VERCEL,path:'/',maxAge:31536000})
 }
 return store(drizzle(url),createHash('sha256').update(token).digest('hex'))
}
export async function listContracts(){
 return (await repository())?.list() ?? []
}
export async function createContract(value:unknown){
 return (await repository(true))!.create(value)
}
export async function removeContract(id:string){
 return (await repository())?.remove(id) ?? false
}
