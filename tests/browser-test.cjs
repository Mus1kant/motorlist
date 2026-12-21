const {chromium}=require(require.resolve('playwright',{paths:[require('node:path').resolve('frontend')]}))
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 const url=process.env.MOTORLIST_TEST_URL || 'http://127.0.0.1:8086',p=await browser.newPage({viewport:{width:1366,height:850}})
 p.setDefaultTimeout(5500)
 const pageErrors=[]
 p.on('pageerror',e=>pageErrors.push(e.message))
 const pass=crypto.randomUUID(),email='test-'+crypto.randomUUID()+'@example.org'
 const click=t=>p.getByRole('button',{name:t,exact:true}).click()
 const fill=(k,v)=>p.locator('[name="'+k+'"]').fill(v)
 const snap=async name=>{if(process.env.SCREEN_DIR)await p.screenshot({path:process.env.SCREEN_DIR+'/'+name+'.png'})}
 await p.goto(url);await p.waitForSelector('form');await p.waitForLoadState('networkidle');await snap('login')
 await click('Зарегистрироваться');await fill('Email',email);await fill('Password',pass);await click('Создать аккаунт')
 await click('Добавить авто')
 for(const [k,v] of Object.entries({Brand:'Лада',Model:'Веста',Year:'2023',Plate:'А 123-ВС',VIN:'xta00000000000001',Mileage:'12000',Color:'Оранжевый',BodyType:'Седан',Fuel:'Бензин',Power:'106'}))await fill(k,v)
 await snap('form')
 await p.locator('[name=photo]').setInputFiles('frontend/cover.png')
 await click('Сохранить')
 await p.waitForSelector('.card img')
 await p.locator('.card').click()
 await p.waitForSelector('dialog img')
 await snap('detail')
 const src=await p.locator('dialog img').getAttribute('src')
 const api=src.split('/photo')[0]
 assert.equal((await p.request.get(url+src)).status(),200)
 console.log('PASS registration, add, read, photo')
 const other=await browser.newContext()
 const req=other.request
 assert.equal((await req.get(url+src)).status(),401)
 const headers={'X-Garage':'1'}
 assert.equal((await req.post(url+'/api/register',{headers,data:{Email:'other-'+email,Password:pass}})).status(),200)
 for(const path of [src,api])assert.equal((await req.get(url+path)).status(),404)
 assert.equal((await req.delete(url+api+'?version=1',{headers})).status(),409)
 console.log('PASS anonymous and foreign owner isolation')
 await click('Изменить');await fill('Mileage','12500');await click('Сохранить')
 await p.waitForSelector('.card img[src$="v=2"]')
 await snap('garage')
 for(const [q,n] of [['лаД',1],['а123вс',1],['XTA',1],['none',0]]){
 const res=await p.request.get(url+'/api/cars?q='+encodeURIComponent(q));assert.equal((await res.json()).count,n)
 }
 await p.getByRole('searchbox').fill('нет совпадений')
 await p.getByText('Ничего не найдено').waitFor()
 await click('Сбросить поиск')
 await p.waitForSelector('.card img')
 console.log('PASS update, search and reset')
 await p.setViewportSize({width:390,height:844});await snap('mobile')
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.locator('.card').click();await click('Удалить');await click('Удалить')
 await p.getByText('В гараже пока пусто').waitFor()
 assert.equal((await p.request.get(url+src)).status(),404)
 const cookie=(await p.context().cookies())[0]
 await click('Выйти');await fill('Email',email);await fill('Password',pass)
 assert.equal((await req.get(url+'/api/me',{headers:{Cookie:'garage='+cookie.value}})).status(),401)
 await click('Войти');await p.getByText('В гараже пока пусто').waitFor()
 assert.deepEqual(pageErrors,[])
 console.log('PASS mobile layout, soft deletion, logout, session revocation and login')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
