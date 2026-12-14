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
function showApp(name){ $("loginView").classList.add("hidden"); $("appView").classList.remove("hidden"); $("welcome").textContent=name; document.querySelectorAll(".admin-only").forEach(x=>x.classList.toggle("hidden",currentRole!=="admin")); $("topbar").classList.remove("hidden"); $("nav").classList.toggle("hidden",currentRole==="staff"); }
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
$("refreshPageBtn").addEventListener("click",()=>{const btn=$("refreshPageBtn");btn.disabled=true;btn.innerHTML='<span aria-hidden="true">↻</span> Atualizando...';window.location.reload();});
async function loadDailyMotivation(workDate){
  const card=$("dailyMessageCard"),display=$("dailyMessageDisplay"),composer=$("dailyMessageComposer");
  card.classList.remove("hidden");display.classList.add("hidden");composer.classList.add("hidden");
  $("dailyMessageStatus").textContent="";
  const result=await api("motivation_get",{work_date:workDate});
  if(result.message){
    display.classList.remove("hidden");
    $("dailyMessageText").textContent="\u201c"+result.message.message+"\u201d";
    $("dailyMessageAuthor").textContent="\u2014 "+(result.message.arruda_org_staff?.name||"Equipe Arruda Barber");
  }else if(currentRole==="staff"){
    composer.classList.remove("hidden");
  }else{
    display.classList.remove("hidden");
    $("dailyMessageText").textContent="A primeira pessoa da equipe ainda pode deixar a mensagem de hoje.";
    $("dailyMessageAuthor").textContent="Aguardando a primeira mensagem";
  }
}
$("publishDailyMessageBtn").addEventListener("click",async()=>{
  const message=$("dailyMessageInput").value.trim();
  if(message.length<3){msg("dailyMessageStatus","Escreva uma frase com pelo menos 3 caracteres.",true);return;}
  const btn=$("publishDailyMessageBtn");btn.disabled=true;btn.textContent="Publicando...";
  try{
    await api("motivation_set",{work_date:$("dayDate").value||today(),message});
    $("dailyMessageInput").value="";
    await loadDailyMotivation($("dayDate").value||today());
    msg("dailyMessageStatus","Mensagem publicada para toda a equipe!");
  }catch(e){
    await loadDailyMotivation($("dayDate").value||today()).catch(()=>{});
    msg("dailyMessageStatus",e.message,true);
  }finally{btn.disabled=false;btn.textContent="Publicar mensagem";}
});

async function loadDay(){
  msg("dayMessage","");
  $("confirmationResult").textContent="";
  $("completionMotivation").classList.add("hidden");
  const selectedDate=$("dayDate").value||today();
  const data=await api("day_get",{work_date:selectedDate});
  await loadDailyMotivation(selectedDate);
  const {items}=data;
  $("taskList").innerHTML="";
  (items||[]).forEach(item=>{
    const row=document.createElement("div");
    row.className="task"+(item.completed?" done":"");
    row.dataset.itemId=item.id;
    row.setAttribute("role","checkbox");
    row.setAttribute("aria-checked",String(!!item.completed));
    row.tabIndex=item.completed?-1:0;
    const cb=document.createElement("input");
    cb.type="checkbox";cb.checked=!!item.completed;cb.disabled=!!item.completed;
    const name=document.createElement("span");
    name.className="taskname";
    name.textContent=item.title_snapshot+(item.is_optional?" (opcional)":"");
    const meta=document.createElement("small");
    meta.className="task-meta";
    meta.textContent=item.completed
      ? (item.completed_by_name?"Concluída por "+item.completed_by_name:"Concluída")
      : (item.points_snapshot+" pts");
    const syncSelection=()=>{
      row.classList.toggle("selected",cb.checked&&!item.completed);
      row.setAttribute("aria-checked",String(cb.checked));
      updateProgress();
    };
    cb.addEventListener("change",syncSelection);
    row.addEventListener("click",e=>{
      if(item.completed||e.target===cb)return;
      cb.checked=!cb.checked;syncSelection();
    });
    row.addEventListener("keydown",e=>{
      if(item.completed||!(e.key==="Enter"||e.key===" "))return;
      e.preventDefault();cb.checked=!cb.checked;syncSelection();
    });
    row.append(cb,name,meta);
    $("taskList").append(row);
  });
  updateProgress();
}
function updateProgress(){
  const all=[...$("taskList").querySelectorAll('input[type="checkbox"]')];
  const done=all.filter(x=>x.checked).length;
  const total=all.length;
  $("progress").textContent=done+" de "+total+" selecionadas";
  $("confirmTasksBtn").disabled=done===0;
  $("confirmTasksBtn").textContent=done===1?"Confirmar 1 tarefa concluída":"Confirmar "+done+" tarefas concluídas";
}
$("confirmTasksBtn").addEventListener("click",async()=>{
  const rows=[...$("taskList").querySelectorAll(".task")];
  const pending=rows.filter(row=>{
    const cb=row.querySelector('input[type="checkbox"]');
    return cb&&!cb.disabled&&cb.checked;
  });
  if(!pending.length)return;
  const points=pending.reduce((sum,row)=>{
    const text=row.querySelector(".task-meta")?.textContent||"";
    return sum+(Number.parseInt(text,10)||0);
  },0);
  $("confirmTasksBtn").disabled=true;
  $("confirmTasksBtn").textContent="Confirmando...";
  try{
    for(const row of pending){
      const itemId=row.dataset.itemId;
      if(!itemId)throw new Error("Não foi possível identificar uma tarefa selecionada.");
      await api("item_toggle",{item_id:itemId,completed:true});
    }
    await loadDay();
    $("confirmationResult").textContent=currentRole==="staff"
      ? "Tarefas concluídas! Você adquiriu "+points+" pontos."
      : "Tarefas concluídas! Pontuação registrada para o profissional que executou.";
    const messages=[
      ["Disciplina é fazer o que precisa ser feito.","A excelência não acontece por acaso. Ela nasce da constância, da responsabilidade e do cuidado em cada detalhe."],
      ["Um time forte cresce junto.","Quando cada um faz a sua parte e também apoia o próximo, todos avançam. O resultado é de toda a equipe."],
      ["Pequenas atitudes criam grandes resultados.","Organização, compromisso e dedicação diária constroem uma barbearia cada vez melhor."],
      ["Faça bem feito, mesmo quando ninguém está olhando.","Disciplina própria é manter o padrão por respeito ao trabalho, aos colegas e a cada cliente."]
    ];
    const encouragement=messages[Math.floor(Math.random()*messages.length)];
    $("motivationTitle").textContent=encouragement[0];
    $("motivationText").textContent=encouragement[1];
    $("completionMotivation").classList.remove("hidden");
  }catch(e){
    await loadDay().catch(()=>{});
    msg("dayMessage",e.message,true);
  }finally{
    updateProgress();
  }
});
$("dashMonth").addEventListener("change",()=>loadDashboard().catch(e=>msg("drawMessage",e.message,true)));
async function loadDashboard(){
  const data=await api("dashboard",{month:$("dashMonth").value||monthNow()});
  $("ranking").innerHTML="";
  if(!data.ranking.length){$("ranking").textContent="Ainda não há tarefas concluídas neste mês.";return;}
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
async function moveTask(index,delta){
  const next=index+delta;
  if(next<0||next>=tasks.length)return;
  const reordered=[...tasks];
  [reordered[index],reordered[next]]=[reordered[next],reordered[index]];
  try{
    for(let i=0;i<reordered.length;i++){
      const t=reordered[i];
      await api("save_task",{id:t.id,title:t.title,points:t.points,is_optional:t.is_optional,sort_order:i+1});
    }
    await loadAdminTasks();
    msg("dayMessage","Ordem das tarefas atualizada.");
  }catch(e){alert(e.message);}
}
async function loadAdminTasks(){
  const data=await api("tasks");
  tasks=(data.tasks||[]).sort((a,b)=>Number(a.sort_order)-Number(b.sort_order));
  $("adminTaskList").innerHTML="";
  tasks.forEach((t,i)=>{
    const row=document.createElement("div");row.className="admin-task";
    const label=document.createElement("span");
    label.className="admin-task-label";
    label.textContent=(i+1)+". "+t.title+" · "+t.points+" pts"+(t.is_optional?" · opcional":"");
    const actions=document.createElement("div");actions.className="task-actions";
    const up=document.createElement("button");up.className="ghost order-btn";up.textContent="↑";up.title="Mover para cima";up.disabled=i===0;up.onclick=()=>moveTask(i,-1);
    const down=document.createElement("button");down.className="ghost order-btn";down.textContent="↓";down.title="Mover para baixo";down.disabled=i===tasks.length-1;down.onclick=()=>moveTask(i,1);
    const edit=document.createElement("button");edit.className="ghost";edit.textContent="Editar";
    edit.onclick=async()=>{
      const title=prompt("Nome da tarefa:",t.title);if(title===null)return;
      if(!title.trim())return alert("Informe um nome para a tarefa.");
      const points=prompt("Pontos:",t.points);if(points===null)return;
      if(!Number.isFinite(Number(points))||Number(points)<0)return alert("Informe uma pontuação válida.");
      try{await api("save_task",{id:t.id,title,points:Number(points),is_optional:t.is_optional,sort_order:t.sort_order});await loadAdminTasks();}catch(e){alert(e.message);}
    };
    const del=document.createElement("button");del.className="ghost";del.textContent="Excluir";
    del.onclick=async()=>{if(!confirm("Excluir esta tarefa dos próximos checklists?"))return;try{await api("delete_task",{id:t.id});await loadAdminTasks();}catch(e){alert(e.message);}};
    actions.append(up,down,edit,del);row.append(label,actions);$("adminTaskList").append(row);
  });
}
$("taskForm").addEventListener("submit",async e=>{e.preventDefault();try{await api("save_task",{title:$("taskTitle").value,points:Number($("taskPoints").value),is_optional:$("taskOptional").checked,sort_order:Math.max(0,...tasks.map(t=>Number(t.sort_order)||0))+1});$("taskTitle").value="";$("taskOptional").checked=false;await loadAdminTasks();}catch(err){alert(err.message);}});
async function loadPins(){const data=await api("staff_list");$("pinList").innerHTML="";data.staff.forEach(s=>{const row=document.createElement("div");row.className="pin-row";const label=document.createElement("strong");label.textContent=s.name;const input=document.createElement("input");input.type="password";input.inputMode="numeric";input.maxLength=8;input.placeholder="Novo PIN";const btn=document.createElement("button");btn.className="primary";btn.textContent="Salvar";btn.onclick=async()=>{try{await api("set_pin",{staff_id:s.id,pin:input.value});input.value="";input.placeholder="PIN atualizado";}catch(e){alert(e.message);}};row.append(label,input,btn);$("pinList").append(row);});}
async function restoreSession(){
  if(!token)return;
  try{const me=await api("me");currentRole=me.role;currentStaff=me.staff?.name||null;showApp(currentRole==="admin"?"Administrador":currentStaff);$("dayDate").value=today();$("dashMonth").value=monthNow();$("scheduleMonth").value=monthNow();await openPage("checklist");}
  catch(e){token="";localStorage.removeItem("arruda_org_token");showLogin();}
}
initLogin().then(restoreSession);