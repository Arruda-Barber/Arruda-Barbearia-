const API = "https://kduaktloheptwyzynppf.supabase.co/functions/v1/arruda-organizacao-api";
const $ = (id) => document.getElementById(id);
let role = "staff", token = localStorage.getItem("arruda_org_token") || "", currentRole = "", currentStaff = null, tasks = [];
const today = () => { const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); };
const monthNow = () => today().slice(0,7);
async function api(action, data = {}, auth = true) {
  const res = await fetch(API, { method:"POST", headers:{"Content-Type":"application/json", ...(auth && token ? {Authorization:"Bearer "+token}:{})}, body:JSON.stringify({action,...data}) });
  const out = await res.json().catch(()=>({error:"Resposta inválida do servidor."}));
  if (!res.ok) throw new Error(out.error || "Não foi possível concluir.");
  return out;
}
function msg(id, text, error=false){ $(id).textContent=text||""; $(id).style.color=error?"#ef8b7e":"#d4ad62"; }
function showLogin(){ $("loginView").classList.remove("hidden"); $("appView").classList.add("hidden"); }
function showApp(name){ $("loginView").classList.add("hidden"); $("appView").classList.remove("hidden"); $("welcome").textContent=name; document.querySelectorAll(".admin-only").forEach(x=>x.classList.toggle("hidden",currentRole!=="admin")); }
document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{role=btn.dataset.role;document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));$("staffLogin").classList.toggle("hidden",role!=="staff");$("adminLogin").classList.toggle("hidden",role!=="admin");msg("loginMessage","");}));
async function initLogin(){
  try { const s=await api("status",{},false); if(!s.setup_complete){ document.querySelector('[data-role="admin"]').textContent="Configurar administrador"; role="admin"; document.querySelector('[data-role="admin"]').click(); $("setupHint").textContent="Primeiro acesso: informe o código inicial e crie um PIN administrativo de 4 a 8 números."; $("setupKeyLabel").classList.remove("hidden"); $("setupKey").classList.remove("hidden"); $("adminPinLabel").textContent="Criar PIN"; $("adminPin2Label").classList.remove("hidden"); $("adminPin2").classList.remove("hidden"); $("loginBtn").textContent="Criar acesso administrativo"; $("loginBtn").dataset.setup="1"; } else { $("loginBtn").dataset.setup="0"; } } catch(e){msg("loginMessage","Não foi possível conectar ao sistema. Verifique sua internet.",true);}
}
$("loginBtn").addEventListener("click",async()=>{
  try{
    const pin=role==="admin"?$("adminPin").value:$("staffPin").value;
    let result;
    if(role==="admin" && $("loginBtn").dataset.setup==="1"){
      if(pin!==$("adminPin2").value) throw new Error("Os PINs não coincidem.");
      result=await api("setup_admin",{pin,setup_key:$("setupKey").value},false);
    } else result=await api("login",{role,name:$("staffName").value,pin},false);
    token=result.token;localStorage.setItem("arruda_org_token",token);currentRole=result.role;currentStaff=result.name||null;
    showApp(currentRole==="admin"?"Administrador":currentStaff);
    $("dayDate").value=today();$("dashMonth").value=monthNow();$("scheduleMonth").value=monthNow();
    await openPage("checklist");
  }catch(e){msg("loginMessage",e.message,true);}
});
$("logoutBtn").addEventListener("click",()=>{token="";localStorage.removeItem("arruda_org_token");currentRole="";showLogin();});
document.querySelectorAll(".navbtn").forEach(b=>b.addEventListener("click",()=>openPage(b.dataset.page)));
async function openPage(page){
  document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));$("page-"+page).classList.remove("hidden");
  document.querySelectorAll(".navbtn").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  try{
    if(page==="checklist") await loadDay();
    if(page==="painel") await loadDashboard();
    if(page==="escala") await loadSchedule();
    if(page==="tarefas") await loadAdminTasks();
    if(page==="acessos") await loadPins();
  }catch(e){msg(page==="checklist"?"dayMessage":"drawMessage",e.message,true);}
}
$("dayDate").addEventListener("change",()=>loadDay().catch(e=>msg("dayMessage",e.message,true)));
async function loadDay(){
  msg("dayMessage","");
  const data=await api("day_get",{work_date:$("dayDate").value||today()});
  const {daily,items}=data;
  const name=currentRole==="admin"?"responsável do dia":currentStaff;
  $("assignedTo").textContent="Responsável: "+(currentRole==="admin"?"profissional escalado":name);
  $("taskList").innerHTML="";
  (items||[]).forEach(item=>{
    const row=document.createElement("label");row.className="task"+(item.completed?" done":"");
    const cb=document.createElement("input");cb.type="checkbox";cb.checked=item.completed;cb.disabled=!!daily.submitted_at;
    cb.addEventListener("change",async()=>{try{await api("item_toggle",{item_id:item.id,completed:cb.checked});row.classList.toggle("done",cb.checked);updateProgress();}catch(e){cb.checked=!cb.checked;msg("dayMessage",e.message,true);}});
    const name=document.createElement("span");name.className="taskname";name.textContent=item.title_snapshot+(item.is_optional?" (opcional)":"");
    const pts=document.createElement("small");pts.textContent=item.points_snapshot+" pts";
    row.append(cb,name,pts);$("taskList").append(row);
  });
  $("finishDay").disabled=!!daily.submitted_at;
  $("finishDay").textContent=daily.submitted_at?"Checklist finalizado":"Finalizar checklist";
  $("finishDay").onclick=async()=>{if(!confirm("Finalizar o checklist? Depois disso, as tarefas não poderão ser alteradas."))return;try{await api("day_submit",{daily_id:daily.id});msg("dayMessage","Checklist finalizado com sucesso!");await loadDay();}catch(e){msg("dayMessage",e.message,true);}};
  updateProgress();
}
function updateProgress(){const all=[...$("taskList").querySelectorAll('input[type="checkbox"]')];const done=all.filter(x=>x.checked).length;$("progress").textContent=done+" de "+all.length+" concluídas";}
$("dashMonth").addEventListener("change",()=>loadDashboard().catch(e=>msg("drawMessage",e.message,true)));
async function loadDashboard(){
  const data=await api("dashboard",{month:$("dashMonth").value||monthNow()});
  $("ranking").innerHTML="";
  if(!data.ranking.length){$("ranking").textContent="Ainda não há checklists registrados neste mês.";return;}
  data.ranking.forEach((s,i)=>{const el=document.createElement("div");el.className="rank";const n=document.createElement("span");n.className="ranknum";n.textContent="#"+(i+1);const label=document.createElement("span");label.textContent=s.name+" · "+s.days+" dias";const score=document.createElement("span");score.className="score";score.textContent=s.points+" pts";el.append(n,label,score);$("ranking").append(el);});
  try{const h=await api("draw_history");$("drawHistory").innerHTML=(h.draws||[]).map(d=>'<div class="notice">'+d.month_key.slice(0,7)+' · sorteio realizado</div>').join("")||'<p class="muted">Nenhum sorteio realizado ainda.</p>';}catch(e){$("drawHistory").textContent="";}
}
$("drawBtn").addEventListener("click",async()=>{if(!confirm("Realizar o sorteio do mês? Ele não poderá ser repetido."))return;try{const r=await api("draw",{month:$("dashMonth").value||monthNow()});msg("drawMessage","Vencedor: "+r.winner+"! Participantes elegíveis: "+r.eligible.map(x=>x.name).join(", "));await loadDashboard();}catch(e){msg("drawMessage",e.message,true);}});
$("scheduleMonth").addEventListener("change",()=>loadSchedule().catch(e=>msg("dayMessage",e.message,true)));
async function loadSchedule(){
  const month=$("scheduleMonth").value||monthNow(),data=await api("schedule_get",{month});
  const [y,m]=month.split("-").map(Number),days=new Date(y,m,0).getDate();$("scheduleList").innerHTML="";
  for(let day=1;day<=days;day++){
    const date=new Date(y,m-1,day),dow=date.getDay();if(dow===0||dow===1)continue;
    const key=month+"-"+String(day).padStart(2,"0"),existing=(data.schedule||[]).find(x=>x.work_date===key);
    const row=document.createElement("div");row.className="schedule-row";const info=document.createElement("div");const strong=document.createElement("strong");strong.textContent=date.toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"2-digit"});const small=document.createElement("small");small.textContent=key;info.append(strong,small);
    const select=document.createElement("select");select.innerHTML='<option value="">Definir responsável</option>'+(data.staff||[]).map(s=>'<option value="'+s.id+'">'+s.name+'</option>').join("");select.value=existing?.staff_id||"";
    select.addEventListener("change",async()=>{if(!select.value)return;try{await api("schedule_set",{work_date:key,staff_id:select.value});small.textContent="Salvo · "+key;}catch(e){alert(e.message);}});
    row.append(info,select);$("scheduleList").append(row);
  }
}
async function loadAdminTasks(){
  const data=await api("tasks");tasks=data.tasks||[];$("adminTaskList").innerHTML="";
  tasks.forEach(t=>{const row=document.createElement("div");row.className="admin-task";const label=document.createElement("span");label.textContent=t.title+" · "+t.points+" pts"+(t.is_optional?" · opcional":"");const edit=document.createElement("button");edit.className="ghost";edit.textContent="Editar";edit.onclick=async()=>{const title=prompt("Nome da tarefa:",t.title);if(title===null)return;const points=prompt("Pontos:",t.points);if(points===null)return;try{await api("save_task",{id:t.id,title,points:Number(points),is_optional:t.is_optional,sort_order:t.sort_order});await loadAdminTasks();}catch(e){alert(e.message);}};const del=document.createElement("button");del.className="ghost";del.textContent="Excluir";del.onclick=async()=>{if(!confirm("Excluir esta tarefa dos próximos checklists?"))return;await api("delete_task",{id:t.id});await loadAdminTasks();};row.append(label,edit,del);$("adminTaskList").append(row);});
}
$("taskForm").addEventListener("submit",async e=>{e.preventDefault();try{await api("save_task",{title:$("taskTitle").value,points:Number($("taskPoints").value),is_optional:$("taskOptional").checked});$("taskTitle").value="";$("taskOptional").checked=false;await loadAdminTasks();}catch(err){alert(err.message);}});
async function loadPins(){const data=await api("staff_list");$("pinList").innerHTML="";data.staff.forEach(s=>{const row=document.createElement("div");row.className="pin-row";const label=document.createElement("strong");label.textContent=s.name;const input=document.createElement("input");input.type="password";input.inputMode="numeric";input.maxLength=8;input.placeholder="Novo PIN";const btn=document.createElement("button");btn.className="primary";btn.textContent="Salvar";btn.onclick=async()=>{try{await api("set_pin",{staff_id:s.id,pin:input.value});input.value="";input.placeholder="PIN atualizado";}catch(e){alert(e.message);}};row.append(label,input,btn);$("pinList").append(row);});}
async function restoreSession(){
  if(!token)return;
  try{const me=await api("me");currentRole=me.role;currentStaff=me.staff?.name||null;showApp(currentRole==="admin"?"Administrador":currentStaff);$("dayDate").value=today();$("dashMonth").value=monthNow();$("scheduleMonth").value=monthNow();await openPage("checklist");}
  catch(e){token="";localStorage.removeItem("arruda_org_token");showLogin();}
}
initLogin().then(restoreSession);