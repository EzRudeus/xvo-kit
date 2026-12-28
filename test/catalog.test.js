import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {tools,categories} from '../src/kit/registry.js'
import catalog from '../src/kit/catalog.json' with {type:'json'}
import {run as text} from '../src/kit/text.js'
import {run as extra} from '../src/kit/extra.js'
import {run as pdf} from '../src/kit/pdf.js'
import {PDFDocument} from 'pdf-lib'
test('catalog IDs and reference keys are unique',()=>{
 assert.equal(categories.length,12)
 assert.equal(new Set(tools.map(t=>t.id)).size,tools.length)
 const mapped=tools.filter(t=>Number.isInteger(t.key))
 assert.equal(new Set(mapped.map(t=>t.key)).size,mapped.length)
 for(const t of mapped)assert.equal(t.group,catalog[t.key][0],t.name)
})
test('UTF-8 round trip, literal replacement and percentile',async()=>{
 const message='दिन ☀️ → 夜'
 assert.equal(await text(181,[await text(180,[message])]),message)
 assert.equal(await text(291,['aac','a','$&']),'$&$&c')
 assert.equal((await text(175,['1,2,3,4','50'])).percentile,2.5)
})
test('Rust transforms preserve alpha and handle unsigned input',async()=>{
 const {instance:{exports:w}}=await WebAssembly.instantiate(await readFile(new URL('../src/kit/core.wasm',import.meta.url)))
 assert.equal(w.gcd(1920,1080),120)
 assert.equal(w.prime(97),1)
 assert.equal(w.prime(121),0)
 const p=new Uint8Array(w.memory.buffer,w.buffer(),4)
 p.set([0,50,255,95]);w.filter(4,28,0)
 assert.deepEqual([...p],[255,205,0,95])
})
test('encrypted text and files round trip, incorrect password rejects',async()=>{
 const secret='test only passphrase',message='Hello ✨'
 const cipher=await extra(506,[secret,message])
 assert.equal(await extra(507,[secret,cipher]),message)
 await assert.rejects(extra(507,[secret+'a',cipher]))
 let encrypted,plain
 await extra(504,[secret],[new File([message],'note.txt')],blob=>{encrypted=blob})
 await extra(505,[secret],[new File([encrypted],'note.txt.xvo')],blob=>{plain=blob})
 assert.equal(await plain.text(),message)
})
test('split, reverse and delete yield expected page dimensions',async()=>{
 const doc=await PDFDocument.create()
 for(let i=1;i<=4;i++)doc.addPage([100*i,200])
 const input=new File([await doc.save()],'sample.pdf')
 for(const [key,field,expected] of [[94,'2',[[100,200],[300,400]]],[100,'',[[400,300,200,100]]],[96,'2-3',[[100,400]]]]){
 const results=[]
 await pdf(key,[field],[input],blob=>results.push(blob),()=>true)
 const widths=await Promise.all(results.map(async blob=>(await PDFDocument.load(await blob.arrayBuffer())).getPages().map(p=>p.getWidth())))
 assert.deepEqual(widths,expected)
 }
})
