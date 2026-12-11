import React, {useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import {api} from "./client";
import {Catalog, Bookings} from "./Catalog";
import {Manage} from "./Manage";
import "./style.css";

function App() {
  const [user,setUser]=useState(null), [register,setRegister]=useState(false);
  const [tab,setTab]=useState("Explore"), [notice,setNotice]=useState("");
  const [events,setEvents]=useState([]), [bookings,setBookings]=useState([]);
  const [query,setQuery]=useState(""), [now,setNow]=useState(Date.now());
  async function run(action, message="") {
    setNotice("");
    try { await action(); setNotice(message); } catch(error) {setNotice(error.message);}
  }
  async function refresh() {
    if(tab==="My bookings") setBookings(await api("/bookings/me"));
    else setEvents(await api(tab==="Explore"?"/events/search?"+query:"/events"));
  }
  useEffect(()=>{if(sessionStorage.getItem("token")) run(async()=>setUser(await api("/me")));},[]);
  useEffect(()=>{
    let active=true;
    if(user) {
      const personal=tab==="My bookings";
      api(personal?"/bookings/me":tab==="Explore"?"/events/search?"+query:"/events")
        .then(rows=>{if(active) (personal?setBookings:setEvents)(rows);})
        .catch(error=>{if(active)setNotice(error.message);});
    }
    return ()=>{active=false;};
  },[user,tab,query]);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(timer);},[]);
  return <><header><div className="bar"><b className="brand">Ticket Book<span>.</span></b>
    {user && <nav>{["Explore","My bookings",...(user.admin?["Manage events"]:[])].map(name=>
    <button key={name} aria-current={tab===name?"page":undefined} onClick={()=>{setTab(name);setNotice("");}}>{name}</button>)}
    <button onClick={()=>{sessionStorage.removeItem("token");setUser(null);setRegister(false);setTab("Explore");setQuery("");setEvents([]);setBookings([]);setNotice("");}}>Sign out</button></nav>}</div></header>
    <main>{notice && <p role="status" className="notice">{notice}</p>}
    {!user ? <section className="auth"><h1>{register?"Create an account":"Sign in"}</h1><form className="panel grid gap-5" onSubmit={e=>{
      e.preventDefault(); const data=Object.fromEntries(new FormData(e.target));
      run(async()=>{if(register) await api("/auth/register","POST",data);
        const session=await api("/auth/login","POST",data);sessionStorage.setItem("token",session.access_token);
        setUser(await api("/me"));});
    }}><label>Email<input required name="email" type="email" autoComplete="email"/></label>
    <label>Password<input required name="password" type="password" minLength="8" autoComplete={register?"new-password":"current-password"}/></label>
    <button>{register?"Register":"Sign in"}</button></form>
    <button className="link" onClick={()=>{setRegister(!register);setNotice("");}}>{register?"Back to sign in":"Create account"}</button></section>
    :tab==="Explore"?<Catalog events={events} search={setQuery} run={run} refresh={refresh} now={now}/>
    :tab==="My bookings"?<Bookings items={bookings} run={run} refresh={refresh} now={now}/>
    :<Manage events={events} run={run} refresh={refresh}/>}</main></>;
}
createRoot(document.getElementById("root")).render(<App/>);

