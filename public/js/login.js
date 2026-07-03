const role=new URLSearchParams(location.search).get('role')||'dealer';
document.addEventListener('DOMContentLoaded',()=>{
  const lbl=document.getElementById('roleLabel');
  if(lbl)lbl.textContent=role==='oem'?'OEM / Super Admin Login':'Dealer Login';
});
async function doLogin(e){
  e.preventDefault();
  const username=document.getElementById('username').value.trim();
  const password=document.getElementById('password').value;
  try{
    const d=await api('/auth/login','POST',{username,password});
    if(role==='oem' && d.role==='dealer'){toast('Please use the Dealer option to log in.');return;}
    localStorage.setItem('token',d.token);
    localStorage.setItem('role',d.role);
    localStorage.setItem('dealer_id',d.dealer_id||'');
    localStorage.setItem('perm',JSON.stringify(d.permissions||{}));
    if(d.must_change_password){
      const np=prompt('First login — set a new password (min 6 chars):');
      if(np){try{await api('/auth/change-password','POST',{newPassword:np});}catch(_){}}
    }
    location.href=d.role==='dealer'?'dealer.html':'oem.html';
  }catch(err){toast((err&&err.error)||'Login failed');}
}
