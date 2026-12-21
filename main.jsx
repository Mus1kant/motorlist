import React, {useState as state,useEffect as effect} from 'react'
import {createRoot} from 'react-dom/client'
import {CarFront, Plus, Search, ArrowRight, Eye, EyeOff, X, LogOut, Pencil, Trash2, Gauge, Mail, LockKeyhole, Camera, ChevronRight,ChevronLeft} from 'lucide-react'
import './style.css'

async function api(path,method='GET',body){
 const r=await fetch('/api/'+path,{method,headers:{'X-Garage':'1'},body}).catch(()=>{throw Error('Сервер недоступен. Попробуйте ещё раз')})
 const result=await r.json()
 if(!r.ok){
 if(r.status===401 && !['me','login'].includes(path)) location.reload()
 throw Error(result.error)
 }
 return result
}
function Logo(){return <strong className="logo"><i/>Моторлист</strong>}
function Login({enter}){
 const [reg,toggle]=state(false),[visible,show]=state(false),[err,error]=state(''),[busy,wait]=state(false)
 async function submit(e){
 e.preventDefault();wait(true);error('')
 try{enter(await api(reg?'register':'login','POST',JSON.stringify(Object.fromEntries(new FormData(e.target)))))}
 catch(e){error(e.message)}finally{wait(false)}
 }
 return <div className="login"><aside><Logo/><div><h1>Ваш гараж<br/>в одном месте<span>.</span></h1><p>Храните фотографии и характеристики<br/>автомобилей в личном реестре.</p></div></aside>
 <section><form onSubmit={submit}><Logo/><h2>{reg?'Регистрация':'Вход в гараж'}</h2>
 <p>{reg?'Создайте аккаунт для своих автомобилей.':'Введите почту и пароль, чтобы продолжить.'}</p>
 <label>Электронная почта<div className="input"><Mail/><input name="Email" required type="email" autoComplete="email" placeholder="name@example.com"/></div></label>
 <label>Пароль<div className="input"><LockKeyhole/><input name="Password" required type={visible?'text':'password'} autoComplete={reg?'new-password':'current-password'} minLength={reg?12:1} placeholder={reg?'Не менее 12 символов':'Введите пароль'}/><button type="button" aria-label="Показать или скрыть пароль" onClick={()=>show(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></div></label>
 {err&&<p role="alert">{err}</p>}<button className="primary" disabled={busy}>{busy?'Подождите…':reg?'Создать аккаунт':'Войти'}<ArrowRight/></button>
 <footer>{reg?'Уже есть аккаунт?':'Нет аккаунта?'} <button type="button" onClick={()=>{toggle(!reg);error('')}}>{reg?'Войти':'Зарегистрироваться'}</button></footer>
 </form></section></div>
}

const fields={Brand:'Марка',Model:'Модель',Year:'Год выпуска',Plate:'Госномер',VIN:'VIN',Mileage:'Пробег, км',Color:'Цвет',BodyType:'Кузов',Fuel:'Топливо',Power:'Мощность, л. с.'}
const numbers=['Year','Mileage','Power']
function Photo({v}){return v.Photo?<img src={'/api/cars/'+v.ID+'/photo?v='+v.Version} alt={v.Brand+' '+v.Model}/>:<div className="blank"><CarFront size={68}/></div>}
function Details({v,close,done}){
 const [edit,set]=state(!v.ID),[err,error]=state(''),[busy,wait]=state(false),[del,confirm]=state(false)
 effect(()=>{const modal=document.querySelector('dialog');modal.showModal();return ()=>modal.close()},[])
 async function submit(e){
 e.preventDefault();wait(true);error('')
 try{
 if(del){await api('cars/'+v.ID+'?version='+v.Version,'DELETE');done('Автомобиль удалён');return}
 const data=new FormData(e.target),car={Version:v.Version}
 for(const k in fields)car[k]=numbers.includes(k)?(data.get(k)===''?null:Number(data.get(k))):data.get(k)
 const body=new FormData();body.append('data',JSON.stringify(car))
 if(data.get('photo').name)body.append('photo',data.get('photo'))
 await api(v.ID?'cars/'+v.ID:'cars',v.ID?'PUT':'POST',body);done(v.ID?'Изменения сохранены':'Автомобиль добавлен')
 }catch(e){error(e.message)}finally{wait(false)}
 }
 return <dialog onCancel={close}><div className="row"><h2>{del?'Удалить автомобиль?':edit?v.ID?'Редактирование':'Новый автомобиль':v.Brand+' '+v.Model}</h2><button onClick={close} aria-label="Закрыть"><X/></button></div>
 {del?<><p>{v.Brand} {v.Model} · {v.Plate} исчезнет из гаража. Восстановить запись через приложение нельзя.</p><div className="row"><button onClick={()=>confirm(false)}>Отмена</button><button className="primary" disabled={busy} onClick={submit}>Удалить</button></div></>:edit?<form onSubmit={submit}>
 <div className="fields">{Object.entries(fields).map(([k,name],i)=><label key={k}>{name}{i<6?' *':''}<input name={k} defaultValue={v[k]??''} required={i<6} type={numbers.includes(k)?'number':'text'} min={k==='Year'?1886:0} max={k==='Year'?new Date().getFullYear():undefined} step={k==='Power'?'any':1} maxLength={k==='VIN'?17:120}/></label>)}</div>
 <label><Camera/> {v.Photo?'Заменить фото':'Фотография'} · JPEG или PNG до 5 МиБ<input type="file" name="photo" accept="image/jpeg,image/png"/></label>
 <button disabled={busy} className="primary">{busy?'Сохранение…':'Сохранить'}</button></form>:<>
 <Photo v={v}/><dl>{Object.entries(fields).map(([k,name])=><div key={k}><dt>{name}</dt><dd>{v[k]??'—'}</dd></div>)}</dl>
 <p>Обновлено {new Date(v.UpdatedAt).toLocaleString('ru')}</p>
 <div className="row"><button className="danger" onClick={()=>confirm(true)}><Trash2/>Удалить</button><button className="primary" onClick={()=>set(true)}><Pencil/>Изменить</button></div></>}
 {err&&<p role="alert">{err}</p>}</dialog>
}
function Garage({user,exit}){
 const [q,query]=state(''),[page,go]=state(1),[data,load]=state(null),[current,open]=state(null),[version,update]=state(0),[err,error]=state(''),[msg,notify]=state('')
 effect(()=>{let active=true;const timer=setTimeout(()=>api('cars?q='+encodeURIComponent(q)+'&page='+page).then(x=>{if(active){load(x);error('')}}).catch(e=>active&&error(e.message)),160)
 return ()=>{active=false;clearTimeout(timer)}},[q,page,version])
 effect(()=>{const t=setTimeout(()=>notify(''),3500);return ()=>clearTimeout(t)},[msg,version])
 function change(x){query(x);go(1)}
 return <><header><div className="row wrap"><Logo/><div className="account">{user.Email}<button aria-label="Выйти" title="Выйти" onClick={()=>api('logout','POST').then(exit).catch(e=>error(e.message))}><LogOut/></button></div></div></header>
 <main className="wrap"><div className="row"><h1>Мой гараж <small>{data?.total}</small></h1><button className="primary" onClick={()=>open({})}><Plus/>Добавить авто</button></div>
 {err&&<p role="alert">{err}</p>}{msg&&<p role="status">{msg}</p>}
 {!!data?.total&&<div className="input"><Search/><input type="search" placeholder="Марка, модель, VIN или госномер" value={q} onChange={e=>change(e.target.value)}/></div>}
 {!data?<p>Загрузка…</p>:!data.count?<div className="empty"><CarFront size={64}/><h2>{data.total?'Ничего не найдено':'В гараже пока пусто'}</h2>{data.total?<button onClick={()=>change('')}>Сбросить поиск</button>:<p>Добавьте первый автомобиль, чтобы сохранить его данные и фото.</p>}</div>:
 <div className="cards">{data.items.map(v=><button className="card" key={v.ID} onClick={()=>api('cars/'+v.ID).then(open).catch(e=>error(e.message))}><Photo v={v}/><section><h3>{v.Brand} {v.Model}</h3><p>{v.Year} г. <Gauge/> {v.Mileage.toLocaleString('ru')} км</p><b>{v.Plate}</b></section></button>)}</div>}
 {data?.count>20&&<footer><button disabled={data.page===1} onClick={()=>go(data.page-1)}><ChevronLeft/></button>{data.page} из {Math.ceil(data.count/20)}<button disabled={data.page*20>=data.count} onClick={()=>go(data.page+1)}><ChevronRight/></button></footer>}
 </main>{current&&<Details v={current} close={()=>open(null)} done={m=>{open(null);change('');update(version+1);notify(m)}}/>}</>
}
function App(){
 const [user,enter]=state(undefined)
 effect(()=>{api('me').then(enter).catch(()=>enter(null))},[])
 return user===undefined?null:user?<Garage user={user} exit={()=>enter(null)}/>:<Login enter={enter}/>
}
createRoot(document.getElementById('root')).render(<App/>)
