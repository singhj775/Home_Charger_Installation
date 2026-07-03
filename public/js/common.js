const API='/api';
const token=()=>localStorage.getItem('token');
const authHdr=()=>({'Content-Type':'application/json','Authorization':'Bearer '+token()});
function _page(){return location.pathname.split('/').pop()||'index.html';}
function requireLogin(){if(!token()){location.href='index.html';}}
async function api(path,method='GET',body){
  const p=_page();
  if(!token() && p!=='index.html' && p!=='login.html'){location.href='index.html';return;}
  const res=await fetch(API+path,{method,headers:authHdr(),body:body?JSON.stringify(body):undefined});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw data;
  return data;
}
function toast(msg,ok=false){
  const t=document.createElement('div');t.className='toast'+(ok?' ok':'');t.textContent=msg;
  document.body.appendChild(t);setTimeout(()=>t.remove(),4000);
}
function logout(){localStorage.clear();location.href='index.html';}
async function fetchCityByPin(pin,cityInput){
  if(!/^\d{6}$/.test(pin))return;
  try{const r=await fetch(`https://api.postalpincode.in/pincode/${pin}`).then(x=>x.json());
    const po=r[0]&&r[0].PostOffice&&r[0].PostOffice[0];
    if(po)cityInput.value=`${po.District}, ${po.State}`;}catch(e){}
}
function fmtIST(dt){
  if(!dt)return'';const d=new Date(dt);if(isNaN(d))return String(dt);
  try{return new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',
    hour:'2-digit',minute:'2-digit',hour12:true,timeZone:'Asia/Kolkata'}).format(d);}catch(e){return d.toISOString();}
}
async function downloadAuth(path,filename){
  try{
    const res=await fetch(API+path,{headers:{'Authorization':'Bearer '+token()}});
    if(!res.ok){toast('Export failed');return;}
    const blob=await res.blob();const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();
    a.remove();URL.revokeObjectURL(url);toast('Downloaded '+filename,true);
  }catch(e){toast('Export failed');}
}
function toggleSidebar(){document.querySelector('.app').classList.toggle('collapsed');}
