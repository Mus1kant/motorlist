import test from "node:test"
import assert from "node:assert/strict"
import {metrics} from "../frontend/src/metrics.mjs"

const fill=(ID,Mileage,Milliliters,FullTank=true)=>({
 ID,Mileage,Milliliters,FullTank,Amount:Milliliters*6,Kind:"fuel",VehicleID:1,Date:"2026-01-0"+ID
})
const a=fill(1,1000,30000),b=fill(2,1200,10000,false),c=fill(3,1500,30000)
test("Полные баки, дозаправка и взвешенная цена",()=>{
 const r=metrics([c,{...b,Amount:67000},a],[],1)
 assert.equal(r.consumption,8)
 assert.equal(r.volume,70)
 assert.equal(r.price,6100)
 assert.equal(r.cost,854)
 assert.equal(metrics([a,b,c,fill(4,2500,110000)],[],1).consumption,10)
})
test("Заправка без объёма прерывает расчёт, планы и чужие автомобили исключаются",()=>{
 const r=metrics([a,{...b,Milliliters:null},c,{...c,VehicleID:2},{...c,Kind:"plan",Mileage:4000}],[],1)
 assert.equal(r.consumption,null)
 assert.equal(r.volume,60)
 assert.equal(r.distance,500)
})
test("Одинаковые и убывающие показания",()=>{
 assert.equal(metrics([a,fill(2,1000,30000)],[],1).cost,null)
 assert.equal(metrics([a,fill(2,800,30000)],[],1).conflict,true)
})
