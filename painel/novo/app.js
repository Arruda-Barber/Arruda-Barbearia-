const SUPABASE_URL = "https://kduaktloheptwyzynppf.supabase.co";
const SUPABASE_KEY = "sb_publishable_avmpjV37mxZihhOW_Ov8VQ_YbVWyae4";
const ADMIN_ID = "3a00229d-a83e-45e0-b02e-162960bcfd67";
const API_URL = SUPABASE_URL + "/functions/v1/admin-panel-api";
const DEVICE_KEY = "arruda_barber_device_pin";
let devicePin = localStorage.getItem(DEVICE_KEY) || "";
const $ = id => document.getElementById(id);
const brl = value => (Number(value)||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const today = () => new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo"}).format(new Date());
const currentMonth = () => today().slice(0,7);
let services=[], movements=[], bookings=[], stockProducts=[];

function removeDuplicateStockSalePanels(){
 const panels=[...document.querySelectorAll("#appView section.panel")].filter(section=>{
  const heading=section.querySelector("h3");
  return heading&&heading.textContent.trim().toLowerCase()==="registrar venda e baixar estoque";
 });
 panels.slice(1).forEach(section=>section.remove());
}
removeDuplicateStockSalePanels();

function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");window.setTimeout(()=>el.classList.remove("show"),3000)}
function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function setMessage(id,message,isError=false){const el=$(id);el.textContent=message;el.classList.toggle("error",isError)}
function showApp(){ $("pinView").classList.add("hidden");$("appView").classList.remove("hidden"); }
function showAuth(){ $("appView").classList.add("hidden");$("pinView").classList.remove("hidden");}
function rangeFor(month){const [year,mon]=month.split("-").map(Number);return {start:month+"-01",end:new Date(year,mon,0).toLocaleDateString("en-CA")}}
function setTab(tab){document.querySelectorAll(".tab").forEach(el=>el.classList.add("hidden"));$("tab-"+tab).classList.remove("hidden");document.querySelectorAll(".nav").forEach(el=>el.classList.toggle("active",el.dataset.tab===tab));$("pageTitle").textContent=({overview:"Visão geral",services:"Serviços realizados",cash:"Fluxo de caixa",bookings:"Agendamentos"})[tab]}

async function api(action, extra={}) {
  let response;
  try {
    response = await fetch(API_URL,{method:"POST",mode:"cors",cache:"no-store",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":"Bearer "+SUPABASE_KEY},body:JSON.stringify({pin:devicePin,action,...extra})});
  } catch (networkError) {
    throw new Error("Servidor financeiro indisponível no momento. Seus dados não foram apagados. Tente novamente quando a conexão for restabelecida.");
  }
  const data=await response.json().catch(()=>({error:"O servidor respondeu em formato inválido."}));
  if(!response.ok) throw new Error(data.error||("Falha no servidor (HTTP "+response.status+")."));
  return data;
}
async function loadData(){
  const data=await api("load");
  services=data.services||[];movements=data.movements||[];bookings=data.bookings||[];stockProducts=data.stockProducts||[];renderAll();
}
function byMonth(rows,key,month){return rows.filter(row=>String(row[key]||"").slice(0,7)===month)}
function renderAll(){
  const month=$("monthFilter").value||currentMonth(), sm=byMonth(services,"service_date",month), mm=movements.filter(x=>String(x.created_at||"").slice(0,7)===month);
  const attended=new Set([...sm.map(x=>x.booking_id).filter(Boolean),...bookings.filter(x=>String(x.booking_date||"").slice(0,7)===month&&x.status==="completed").map(x=>x.id)]).size, noShows=bookings.filter(x=>String(x.booking_date||"").slice(0,7)===month&&x.status==="no_show").length;
  $("mAttended").textContent=attended;$("mNoShow").textContent=noShows;
  const newClientRows=sm.filter(x=>x.is_new_client===true);
  $("mNewClients").textContent=newClientRows.length;
  const selectedYear=month.slice(0,4),newClientsYear=services.filter(x=>x.is_new_client===true&&String(x.service_date||"").slice(0,4)===selectedYear).length;
  $("mNewClientsNote").textContent="Primeira visita no mês · no ano: "+newClientsYear;
  $("newClientsByBarber").innerHTML=["Arruda","Felipe","Thalita"].map(name=>{
    const count=newClientRows.filter(x=>x.barber===name).length;
    return '<div class="barber-row"><b>'+name+'</b><div class="bar-track"><div class="bar-fill new-client-fill" style="width:'+(count/Math.max(1,...["Arruda","Felipe","Thalita"].map(n=>newClientRows.filter(x=>x.barber===n).length))*100)+'%"></div></div><div class="barber-value">'+count+' '+(count===1?'cliente novo':'clientes novos')+'</div></div>';
  }).join("");
  const revenue=sm.reduce((sum,x)=>sum+Number(x.amount),0), income=mm.filter(x=>x.type==="entrada").reduce((sum,x)=>sum+Number(x.amount),0), expense=mm.filter(x=>x.type==="saida").reduce((sum,x)=>sum+Number(x.amount),0);
  $("mRevenue").textContent=brl(revenue);$("mCount").textContent=sm.length;$("mIncome").textContent=brl(income);$("mExpense").textContent=brl(expense);
  const activeDays=new Set(sm.map(x=>String(x.service_date||"").slice(0,10))).size;
  $("mTicket").textContent=brl(sm.length?revenue/sm.length:0);
  $("mDailyAverage").textContent=brl(activeDays?revenue/activeDays:0);
  const resolvedBookings=attended+noShows;
  const attendanceRate=resolvedBookings?attended/resolvedBookings*100:null;
  $("mAttendanceRate").textContent=attendanceRate===null?"—":attendanceRate.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
  const payments={"Pix":0,"Cartão":0,"Dinheiro":0,"Outros":0};
  sm.forEach(item=>{const key=String(item.payment_method||"").trim().toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"");const bucket=key==="pix"?"Pix":key==="cartao"||key==="credito"||key==="debito"?"Cartão":key==="dinheiro"||key==="cash"?"Dinheiro":"Outros";payments[bucket]+=Number(item.amount)||0;});
  $("paymentSummary").innerHTML=Object.entries(payments).map(([name,value])=>'<div class="payment-row"><span>'+name+'</span><b>'+brl(value)+'</b><small>'+(revenue?((value/revenue)*100).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%":"0%")+'</small></div>').join("");
  $("cashBalance").textContent=brl(revenue+income-expense);$("totalIn").textContent=brl(revenue+income);$("totalOut").textContent=brl(expense);
  $("cashIncome").textContent=brl(income);$("cashExpense").textContent=brl(expense);$("cashNet").textContent=brl(income-expense);
  const barbers=["Arruda","Felipe","Thalita"], totals=barbers.map(name=>({name,total:sm.filter(x=>x.barber===name).reduce((sum,x)=>sum+Number(x.amount),0),count:sm.filter(x=>x.barber===name).length})), max=Math.max(1,...totals.map(x=>x.total));
  $("barberStats").innerHTML=totals.map(x=>'<div class="barber-row"><b>'+x.name+'</b><div class="bar-track"><div class="bar-fill" style="width:'+(x.total/max*100)+'%"></div></div><div class="barber-value">'+brl(x.total)+' <small>('+x.count+' serviços)</small></div></div>').join("");
  $("recentServices").innerHTML=sm.slice(0,7).map(serviceRow).join("")||emptyRow(5,"Nenhum serviço concluído neste mês");
  renderOverviewStatus(month);
  renderServiceBreakdown(sm);
  renderBarberPeriodTotals(month);
  renderProfessionalReport(month);
  renderDailyCharts(sm,month);
  renderServices();renderMovements();renderBookings();
}
function svgEl(tag,attrs={},content=""){return '<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+String(v).replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'"').join(" ")+'>'+content+'</'+tag+'>'}
function renderDailyCharts(rows,month){
  const [year,mon]=month.split("-").map(Number),days=new Date(year,mon,0).getDate();
  const daily=Array.from({length:days},(_,i)=>({day:i+1,total:0,count:0,Arruda:0,Felipe:0,Thalita:0}));
  rows.forEach(x=>{
    const day=Number(String(x.service_date||"").slice(8,10));
    if(day<1||day>days)return;
    const p=daily[day-1],amount=Number(x.amount)||0;
    p.total+=amount;p.count++;
    if(Object.prototype.hasOwnProperty.call(p,x.barber))p[x.barber]+=amount;
  });
  const brlShort=v=>"R$ "+Math.round(v).toLocaleString("pt-BR");
  const makeChart=(id,series,{currency=true,accumulated=false}={})=>{
    const el=$(id);if(!el)return;
    const W=Math.max(660,days*31),H=260,L=58,R=14,T=16,B=35,plotW=W-L-R,plotH=H-T-B;
    let max=Math.max(1,...series.flatMap(s=>s.values));
    const nice=Math.pow(10,Math.floor(Math.log10(max)));max=Math.ceil(max/(nice/2))*(nice/2);
    const x=i=>L+(days===1?plotW/2:i/(days-1)*plotW),y=v=>T+plotH-(v/max*plotH);
    let out='';
    for(let n=0;n<=4;n++){const v=max*n/4,yy=y(v);out+=svgEl("line",{x1:L,y1:yy,x2:W-R,y2:yy,stroke:"#343434","stroke-width":1})+svgEl("text",{x:L-8,y:yy+4,"text-anchor":"end",fill:"#92918b","font-size":10},currency?brlShort(v):String(Math.round(v)));}
    const labels=daily.map((d,i)=>i===0||d.day%5===0||d.day===days?svgEl("text",{x:x(i),y:H-10,"text-anchor":"middle",fill:"#92918b","font-size":10},String(d.day).padStart(2,"0")):"").join("");
    series.forEach(s=>{
      const points=s.values.map((v,i)=>x(i)+","+y(v)).join(" ");
      out+=svgEl("polyline",{points,fill:"none",stroke:s.color,"stroke-width":2.8,"stroke-linejoin":"round","stroke-linecap":"round"});
      s.values.forEach((v,i)=>{if(v>0)out+=svgEl("circle",{cx:x(i),cy:y(v),r:3.2,fill:s.color})});
    });
    el.setAttribute("viewBox","0 0 "+W+" "+H);el.setAttribute("width",W);el.setAttribute("height",H);el.innerHTML=out+labels;
  };
  const total=daily.map(d=>d.total),running=[];total.reduce((sum,v,i)=>{running[i]=sum+v;return sum+v},0);
  makeChart("revenueChart",[{values:total,color:"#c7a66a"},{values:running,color:"#83b69a"}]);
  makeChart("barberChart",["Arruda","Felipe","Thalita"].map((name,i)=>({values:daily.map(d=>d[name]),color:["#c7a66a","#80a9d2","#83b69a"][i]})));
  makeChart("countChart",[{values:daily.map(d=>d.count),color:"#c7a66a"}],{currency:false});
  const totalRevenue=total.reduce((s,v)=>s+v,0),daysWithSales=daily.filter(d=>d.count).length,peak=daily.reduce((a,b)=>b.total>a.total?b:a,daily[0]);
  $("chartSummary").innerHTML='<div><small>FATURAMENTO NO MÊS</small><b>'+brl(totalRevenue)+'</b></div><div><small>DIAS COM ATENDIMENTO</small><b>'+daysWithSales+' de '+days+'</b></div><div><small>MELHOR DIA</small><b>'+(peak.total?String(peak.day).padStart(2,"0")+'/'+String(mon).padStart(2,"0")+' · '+brl(peak.total):'—')+'</b></div>';
}
function renderProfessionalReport(selectedMonth){
  const barbers=["Arruda","Felipe","Thalita"];
  const [year,monthNumber]=selectedMonth.split("-").map(Number);
  const end=new Date(Date.UTC(year,monthNumber,0));
  const start=new Date(end.getTime()-29*86400000);
  const iso=d=>d.toISOString().slice(0,10);
  const startDate=iso(start),endDate=iso(end);
  const periodRows=services.filter(item=>{
    const date=String(item.service_date||"").slice(0,10);
    return date>=startDate&&date<=endDate;
  });
  const paymentKey=value=>{
    const normalized=String(value||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    if(normalized==="pix")return "pix";
    if(normalized==="cartao"||normalized==="credito"||normalized==="debito")return "card";
    if(normalized==="dinheiro"||normalized==="cash")return "cash";
    return "other";
  };
  const summaries=barbers.map(barber=>{
    const rows=periodRows.filter(item=>item.barber===barber);
    const sum=rows.reduce((total,item)=>total+(Number(item.amount)||0),0);
    const payments={pix:0,card:0,cash:0,other:0};
    rows.forEach(item=>payments[paymentKey(item.payment_method)]+=(Number(item.amount)||0));
    return {barber,count:rows.length,total:sum,payments};
  });
  $("professionalSummary").innerHTML=summaries.map(item=>'<tr><td><b>'+esc(item.barber)+'</b></td><td>'+item.count+'</td><td><span class="period-amount">'+brl(item.total)+'</span></td><td>'+brl(item.payments.pix)+'</td><td>'+brl(item.payments.card)+'</td><td>'+brl(item.payments.cash)+'</td><td>'+brl(item.total/30)+'</td><td>'+(item.count/30).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+'</td></tr>').join("");
  $("professionalPeriodNote").textContent="Período analisado: "+new Date(startDate+"T12:00:00").toLocaleDateString("pt-BR")+" a "+new Date(endDate+"T12:00:00").toLocaleDateString("pt-BR")+" (30 dias). A média diária divide o faturamento e os atendimentos por 30. Pagamentos não identificados aparecem como zero nas colunas Pix, Cartão e Dinheiro.";
  const daily=Array.from({length:30},(_,index)=>{
    const date=new Date(start.getTime()+index*86400000);
    return {date:iso(date),byBarber:Object.fromEntries(barbers.map(name=>[name,{count:0,total:0}]))};
  });
  const indexByDate=new Map(daily.map((item,index)=>[item.date,index]));
  periodRows.forEach(item=>{
    const date=String(item.service_date||"").slice(0,10),index=indexByDate.get(date);
    if(index===undefined||!daily[index].byBarber[item.barber])return;
    const slot=daily[index].byBarber[item.barber];
    slot.count++;slot.total+=Number(item.amount)||0;
  });
  const totals={count:0,total:0};
  const barberTotals=Object.fromEntries(barbers.map(name=>[name,{count:0,total:0}]));
  $("professionalDailyRows").innerHTML=daily.map(day=>{
    let dayCount=0,dayTotal=0;
    const cells=barbers.map(name=>{
      const value=day.byBarber[name];
      dayCount+=value.count;dayTotal+=value.total;
      barberTotals[name].count+=value.count;barberTotals[name].total+=value.total;
      return '<td>'+value.count+'</td><td>'+brl(value.total)+'</td>';
    }).join("");
    totals.count+=dayCount;totals.total+=dayTotal;
    return '<tr><td>'+new Date(day.date+"T12:00:00").toLocaleDateString("pt-BR")+'</td>'+cells+'<td><b>'+brl(dayTotal)+'</b><small class="breakdown-count">'+dayCount+' atendimentos</small></td></tr>';
  }).join("");
  $("professionalDailyFoot").innerHTML='<tr><th>TOTAL DOS 30 DIAS</th>'+barbers.map(name=>'<th>'+barberTotals[name].count+' atend.</th><th>'+brl(barberTotals[name].total)+'</th>').join("")+'<th>'+brl(totals.total)+'<small class="breakdown-count">'+totals.count+' atendimentos</small></th></tr>';
}
function renderBarberPeriodTotals(selectedMonth){
  const barbers=["Arruda","Felipe","Thalita"];
  const startMonth=(month,count)=>{
    const [year,mon]=month.split("-").map(Number);
    const date=new Date(year,mon-1-(count-1),1);
    return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");
  };
  const ranges=[
    {label:"Mês selecionado",start:selectedMonth},
    {label:"Últimos 3 meses",start:startMonth(selectedMonth,3)},
    {label:"Últimos 12 meses",start:startMonth(selectedMonth,12)}
  ];
  const totals=barbers.map(barber=>{
    const periods=ranges.map(range=>{
      const matched=services.filter(item=>{
        const month=String(item.service_date||"").slice(0,7);
        return item.barber===barber&&month>=range.start&&month<=selectedMonth;
      });
      return {amount:matched.reduce((sum,item)=>sum+(Number(item.amount)||0),0),count:matched.length};
    });
    return {barber,periods};
  });
  $("barberPeriodTotals").innerHTML=totals.map(item=>'<tr><td><b>'+esc(item.barber)+'</b></td>'+item.periods.map(period=>'<td><span class="period-amount">'+brl(period.amount)+'</span><small class="breakdown-count">'+period.count+' '+(period.count===1?"serviço":"serviços")+'</small></td>').join("")+'</tr>').join("");
}
function renderServiceBreakdown(rows){
  const barbers=["Arruda","Felipe","Thalita"];
  const grouped=new Map();
  const totals=Object.fromEntries(barbers.map(name=>[name,{amount:0,count:0}]));
  let grandAmount=0,grandCount=0;
  rows.forEach(item=>{
    const service=String(item.service||"Serviço não informado");
    const barber=barbers.includes(item.barber)?item.barber:null;
    const amount=Number(item.amount)||0;
    if(!grouped.has(service)) grouped.set(service,{service,byBarber:Object.fromEntries(barbers.map(name=>[name,{amount:0,count:0}])),amount:0,count:0});
    const group=grouped.get(service);
    group.amount+=amount;group.count++;
    grandAmount+=amount;grandCount++;
    if(barber){group.byBarber[barber].amount+=amount;group.byBarber[barber].count++;totals[barber].amount+=amount;totals[barber].count++;}
  });
  const ordered=[...grouped.values()].sort((a,b)=>b.amount-a.amount);
  const cell=x=>'<span class="breakdown-value">'+brl(x.amount)+'</span><small class="breakdown-count">'+x.count+' '+(x.count===1?'serviço':'serviços')+'</small>';
  $("serviceBreakdown").innerHTML=ordered.map(group=>'<tr><td><b>'+esc(group.service)+'</b></td>'+barbers.map(name=>'<td>'+cell(group.byBarber[name])+'</td>').join('')+'<td>'+cell(group)+'</td></tr>').join("")||emptyRow(5,"Nenhum serviço registrado neste mês");
  $("serviceBreakdownFoot").innerHTML='<tr><th>TOTAL DO MÊS</th>'+barbers.map(name=>'<th>'+brl(totals[name].amount)+'<small class="breakdown-count">'+totals[name].count+' serviços</small></th>').join('')+'<th>'+brl(grandAmount)+'<small class="breakdown-count">'+grandCount+' serviços</small></th></tr>';
}
function renderOverviewStatus(month){
  const rows=bookings.filter(x=>String(x.booking_date||"").slice(0,7)===month&&x.status!=="cancelled");
  const attended=rows.filter(x=>x.status==="completed"||services.some(s=>s.booking_id===x.id)).sort((a,b)=>(b.booking_date+" "+b.start_time).localeCompare(a.booking_date+" "+a.start_time));
  const missed=rows.filter(x=>x.status==="no_show").sort((a,b)=>(b.booking_date+" "+b.start_time).localeCompare(a.booking_date+" "+a.start_time));
  const row=x=>'<div style="display:grid;grid-template-columns:1fr auto;gap:8px;padding:12px 0;border-bottom:1px solid rgba(128,128,128,.2)"><div><b>'+esc(x.client_name)+'</b><div class="muted" style="font-size:12px">'+esc(x.service)+' · '+esc(x.barber)+'</div></div><div style="text-align:right;font-size:12px;white-space:nowrap">'+esc(x.booking_date)+'<br>'+esc(String(x.start_time||"").slice(0,5))+'</div></div>';
  $("overviewAttended").innerHTML=attended.map(row).join("")||'<p class="muted">Nenhum atendimento registrado neste mês.</p>';
  $("overviewNoShow").innerHTML=missed.map(row).join("")||'<p class="muted">Nenhuma falta registrada neste mês.</p>';
}
function emptyRow(cols,message){return '<tr><td colspan="'+cols+'" style="text-align:center;color:#888;padding:25px">'+esc(message)+'</td></tr>'}
function clientNameCell(x){return esc(x.client_name)+(x.is_new_client?'<span class="new-client-tag">NOVO</span>':'')}
function serviceRow(x){return '<tr><td>'+esc(x.service_date)+'</td><td>'+clientNameCell(x)+'</td><td>'+esc(x.service)+'</td><td>'+esc(x.barber)+'</td><td class="amount">'+brl(x.amount)+'</td></tr>'}
function renderServices(){
 const month=$("serviceMonth").value||currentMonth(),barber=$("serviceBarber").value,rows=byMonth(services,"service_date",month).filter(x=>!barber||x.barber===barber);
 $("servicesTable").innerHTML=rows.map(x=>'<tr><td>'+esc(x.service_date)+'</td><td>'+clientNameCell(x)+'</td><td>'+esc(x.service)+'</td><td>'+esc(x.barber)+'</td><td>'+esc(x.payment_method)+'</td><td class="amount">'+brl(x.amount)+'</td><td class="service-actions"><button class="action" data-edit-service="'+esc(x.id)+'">Editar</button><button class="action danger-action" data-delete-service="'+esc(x.id)+'">Excluir</button></td></tr>').join("")||emptyRow(7,"Nenhum serviço encontrado")
}
function renderStockSaleOptions(){const el=$("stockSaleProduct");if(!el)return;const old=el.value;el.innerHTML='<option value="">Selecione o produto...</option>'+stockProducts.filter(p=>p.active).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+p.stock_quantity+' un. · '+brl(p.sale_price)+'</option>').join("");if(stockProducts.some(p=>p.id===old&&p.active))el.value=old;updateStockSalePreview()}
function updateStockSalePreview(){const p=stockProducts.find(x=>x.id===$("stockSaleProduct")?.value),qty=Math.max(0,Math.floor(Number($("stockSaleQty")?.value)||0)),el=$("stockSalePreview");if(el)el.textContent=p?"Total: "+brl(qty*Number(p.sale_price))+" · Restante: "+(Number(p.stock_quantity)-qty)+" un.":"Selecione um produto."}
function renderMovements(){renderStockSaleOptions();
 const month=$("cashMonth").value||currentMonth();
 const rows=movements.filter(x=>String(x.created_at||"").slice(0,7)===month);
 $("movementsTable").innerHTML=rows.map(x=>{
   const isExpense=x.type==="saida";
   return '<tr class="'+(isExpense?"movement-expense":"movement-income")+'"><td>'+new Date(x.created_at).toLocaleDateString("pt-BR")+'</td><td><span class="pill '+(isExpense?"expense-pill":"income-pill")+'">'+(isExpense?"Saída":"Entrada")+'</span></td><td>'+esc(x.description)+'</td><td>'+esc(x.barber)+'</td><td class="'+(isExpense?"expense-amount":"income-amount")+'">'+(isExpense?"− ":"+ ")+brl(x.amount)+'</td><td class="service-actions"><button class="action" data-edit-movement="'+esc(x.id)+'">Editar</button><button class="action danger-action" data-delete-movement="'+esc(x.id)+'">Excluir</button></td></tr>';
 }).join("")||emptyRow(6,"Nenhuma movimentação neste mês");
}
function renderBookings(){
  const from=$("bookingDate").value||today(),to=$("bookingDateEnd").value||"9999-12-31",barber=$("bookingBarber").value;
  const booked=bookings.filter(x=>x.booking_date>=from&&x.booking_date<=to&&x.status!=="cancelled"&&(!barber||x.barber===barber)).map(x=>{
    const done=x.status==="completed"||services.some(s=>s.booking_id===x.id),missed=x.status==="no_show";
    const label=done?"Atendido":missed?"Faltou":x.status==="pending"?"Pendente":"Confirmado";
    const serviceRecord=services.find(s=>s.booking_id===x.id);
    return {date:x.booking_date,time:String(x.start_time||"").slice(0,5),client:x.client_name,isNewClient:!!serviceRecord?.is_new_client,service:x.service,barber:x.barber,status:label,missed,done,id:x.id,amount:serviceRecord?Number(serviceRecord.amount)||0:null,walkin:false};
  });
  const walkins=services.filter(x=>!x.booking_id&&String(x.service_date||"")>=from&&String(x.service_date||"")<=to&&(!barber||x.barber===barber)).map(x=>({
    date:x.service_date,time:"—",client:x.client_name,isNewClient:!!x.is_new_client,service:x.service,barber:x.barber,status:"Avulso",missed:false,done:true,id:x.id,amount:Number(x.amount)||0,walkin:true
  }));
  const rows=[...booked,...walkins].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const completedBookingIds=new Set(booked.filter(x=>x.done).map(x=>x.id));
  const totalEntries=services.filter(x=>String(x.service_date||"")>=from&&String(x.service_date||"")<=to&&(!barber||x.barber===barber)).reduce((sum,x)=>sum+(Number(x.amount)||0),0);
  const totalEl=$("bookingsRevenueTotal");if(totalEl)totalEl.textContent=brl(totalEntries);
  const countEl=$("bookingsRevenueCount");if(countEl)countEl.textContent=services.filter(x=>String(x.service_date||"")>=from&&String(x.service_date||"")<=to&&(!barber||x.barber===barber)).length+" atendimentos no período";
  $("bookingsTable").innerHTML=rows.map(x=>'<tr class="'+(x.walkin?"walkin-row":"")+'"><td>'+esc(x.date)+' · '+esc(x.time)+'</td><td>'+esc(x.client)+(x.isNewClient?'<span class="new-client-tag">NOVO</span>':'')+'</td><td>'+esc(x.service)+'</td><td>'+esc(x.barber)+'</td><td><span class="pill '+(x.missed?"cancelled":x.walkin?"walkin-pill":"")+'">'+x.status+'</span></td><td class="amount">'+(x.amount===null?"—":brl(x.amount))+'</td><td>'+(x.walkin?'<div class="service-actions"><button class="action" data-edit-walkin="'+esc(x.id)+'">Editar</button><button class="action danger-action" data-delete-walkin="'+esc(x.id)+'">Excluir</button><span class="muted">Atendimento avulso</span></div>':'<div class="service-actions"><button class="action" data-edit-booking="'+esc(x.id)+'">Editar</button><button class="action danger-action" data-delete-booking="'+esc(x.id)+'">Excluir</button>'+(x.done?'<span class="muted">Registrado</span>':x.missed?'<span class="muted">Faltou</span>':'<button class="action" data-complete="'+esc(x.id)+'">Concluir serviço</button>')+'</div>')+'</td></tr>').join("")||emptyRow(7,"Nenhum agendamento ou atendimento encontrado");
}
async function completeBooking(id){
  const booking=bookings.find(x=>x.id===id);if(!booking)return;
  const prices={"Corte degradê":35,"Corte infantil":35,"Corte degradê (navalhado)":40,"Corte social":35,"Cabelo e barba":55,"Cabelo, barba e sobrancelha":60,"Corte 2 pentes":25,"Corte 1 pente":20,"Pezinhos":15,"Sobrancelha":10,"Barba":25};
  const extrasRaw=prompt("Serviços extras (opcional). Separe por vírgula. Ex.: Corte de cabelo, sobrancelha","");
  if(extrasRaw===null)return;
  const extras=extrasRaw.split(",").map(x=>x.trim()).filter(Boolean);
  if(extras.some(x=>x.length>60)||extras.length>5){toast("Informe até 5 serviços extras, com no máximo 60 caracteres cada.");return}
  const suggested=prices[booking.service]||"";
  const raw=prompt("Valor TOTAL recebido (serviço + extras), em R$:",suggested);if(raw===null)return;
  const amount=Number(raw.replace(",","."));if(!Number.isFinite(amount)||amount<=0){toast("Informe um valor válido.");return}
  const method=prompt("Forma de pagamento: Pix, Cartão ou Dinheiro","Pix");if(!method)return;
  const normalized=method.trim().toLowerCase(),payment=normalized==="pix"?"Pix":normalized==="cartão"||normalized==="cartao"?"Cartão":normalized==="dinheiro"?"Dinheiro":null;
  if(!payment){toast("Use Pix, Cartão ou Dinheiro.");return}
  try{await api("complete-booking",{bookingId:booking.id,amount,payment,extras});toast("Atendimento e serviços extras registrados!");await loadData()}catch(error){toast(error.message)}
}

$("pinForm").addEventListener("submit",async event=>{
 event.preventDefault();const pin=$("adminPin").value.trim();
 if(!/^\d{4}$/.test(pin)){setMessage("pinMessage","Digite os 4 números do PIN.",true);return;}
 const button=$("pinForm").querySelector('button[type="submit"]');if(!button){setMessage("pinMessage","Botão de acesso não encontrado. Atualize a página.",true);return;}button.disabled=true;button.textContent="Verificando...";devicePin=pin;
 try{await api("check");localStorage.setItem(DEVICE_KEY,pin);showApp();setMessage("pinMessage","Acesso autorizado. Carregando seus dados...");try{await loadData();}catch(loadError){toast("Painel aberto, mas houve erro ao carregar os dados: "+loadError.message);}}
 catch(error){devicePin="";localStorage.removeItem(DEVICE_KEY);showAuth();setMessage("pinMessage","Não foi possível validar o acesso: "+error.message,true);}
 button.disabled=false;button.textContent="Acessar painel";
});
$("logoutBtn").addEventListener("click",()=>{localStorage.removeItem(DEVICE_KEY);devicePin="";$("adminPin").value="";showAuth();setMessage("pinMessage","Painel bloqueado neste aparelho.");});
document.querySelectorAll(".nav").forEach(button=>button.addEventListener("click",()=>setTab(button.dataset.tab)));
document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>setTab(button.dataset.go)));
$("refreshBtn").addEventListener("click",async()=>{try{await loadData();toast("Dados atualizados.")}catch(error){toast(error.message)}});
["monthFilter","serviceMonth","cashMonth"].forEach(id=>$(id).value=currentMonth());
$("monthFilter").addEventListener("change",renderAll);$("serviceMonth").addEventListener("change",renderServices);$("serviceBarber").addEventListener("change",renderServices);$("cashMonth").addEventListener("change",renderMovements);
$("bookingDate").value=currentMonth()+"-01";$("bookingDateEnd").value=rangeFor(currentMonth()).end;$("bookingDate").addEventListener("change",renderBookings);$("bookingDateEnd").addEventListener("change",renderBookings);$("bookingBarber").addEventListener("change",renderBookings);
$("walkinForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const name=$("walkinClient").value.trim(),clientType=$("walkinClientType").value,service=$("walkinService").value.trim(),barber=$("walkinBarber").value,date=$("walkinDate").value,amount=Number($("walkinAmount").value),payment=$("walkinPayment").value;
  const extras=$("walkinExtras").value.split(",").map(x=>x.trim()).filter(Boolean);
  if(!name||!service||!date||!Number.isFinite(amount)||amount<=0){toast("Confira nome, serviço, data e valor.");return}
  if(extras.length>5||extras.some(x=>x.length>60)){toast("Informe até 5 serviços extras, com no máximo 60 caracteres cada.");return}
  try{
    await api("add-walkin",{clientName:clientType+name,service,extras,barber,serviceDate:date,amount,payment});
    event.target.reset();$("walkinDate").value=today();$("walkinBarber").value="Arruda";$("walkinPayment").value="Pix";$("walkinClientType").value="!N!";
    toast("Atendimento avulso registrado no financeiro.");
    await loadData();
  }catch(error){toast(error.message)}
});
$("walkinDate").value=today();

$("stockSaleProduct").addEventListener("change",updateStockSalePreview);
$("stockSaleQty").addEventListener("input",updateStockSalePreview);
$("stockSaleForm").addEventListener("submit",async event=>{event.preventDefault();const productId=$("stockSaleProduct").value,quantity=Math.floor(Number($("stockSaleQty").value)),barber=$("stockSaleBarber").value,payment=$("stockSalePayment").value;if(!productId||!Number.isInteger(quantity)||quantity<1){toast("Selecione o produto e informe a quantidade.");return}try{await api("sell-stock-product",{productId,quantity,barber,payment});event.target.reset();$("stockSaleQty").value=1;$("stockSaleBarber").value="Barbearia";await loadData();toast("Venda lançada no financeiro e estoque atualizado.")}catch(error){toast(error.message)}});

$("servicesTable").addEventListener("click",async event=>{
 const edit=event.target.closest("[data-edit-service]"),del=event.target.closest("[data-delete-service]");
 if(edit){
  const item=services.find(x=>x.id===edit.dataset.editService);if(!item)return;
  const service=prompt("Edite o serviço e os extras (remova o extra incorreto se necessário):",item.service);if(service===null)return;
  const cleanService=service.trim();if(!cleanService||cleanService.length>300){toast("Informe um serviço válido, com até 300 caracteres.");return}
  const raw=prompt("Valor total recebido (R$):",String(item.amount));if(raw===null)return;
  const amount=Number(raw.replace(",", "."));if(!Number.isFinite(amount)||amount<=0){toast("Informe um valor válido.");return}
  const paymentRaw=prompt("Forma de pagamento: Pix, Cartão ou Dinheiro",item.payment_method);if(paymentRaw===null)return;
  const normalized=paymentRaw.trim().toLowerCase(),payment=normalized==="pix"?"Pix":normalized==="cartão"||normalized==="cartao"?"Cartão":normalized==="dinheiro"?"Dinheiro":null;
  if(!payment){toast("Use Pix, Cartão ou Dinheiro.");return}
  try{await api("update-service-record",{serviceId:item.id,service:cleanService,amount,payment});toast("Serviço atualizado.");await loadData()}catch(error){toast(error.message)}
 }
 if(del){
  const item=services.find(x=>x.id===del.dataset.deleteService);if(!item)return;
  if(!confirm("Excluir este registro de serviço? O valor será removido dos relatórios e do faturamento. Esta ação não pode ser desfeita."))return;
  try{await api("delete-service-record",{serviceId:item.id});toast("Registro de serviço excluído.");await loadData()}catch(error){toast(error.message)}
 }
});

$("bookingsTable").addEventListener("click",async event=>{
 const editWalkin=event.target.closest("[data-edit-walkin]"),delWalkin=event.target.closest("[data-delete-walkin]");
 if(editWalkin){
  const item=services.find(x=>x.id===editWalkin.dataset.editWalkin);if(!item)return;
  const service=prompt("Edite o serviço e os extras (remova o extra incorreto se necessário):",item.service);if(service===null)return;
  const cleanService=service.trim();if(!cleanService||cleanService.length>300){toast("Informe um serviço válido, com até 300 caracteres.");return}
  const raw=prompt("Valor total recebido (R$):",String(item.amount));if(raw===null)return;
  const amount=Number(raw.replace(",", "."));if(!Number.isFinite(amount)||amount<=0){toast("Informe um valor válido.");return}
  const paymentRaw=prompt("Forma de pagamento: Pix, Cartão ou Dinheiro",item.payment_method);if(paymentRaw===null)return;
  const normalized=paymentRaw.trim().toLowerCase(),payment=normalized==="pix"?"Pix":normalized==="cartão"||normalized==="cartao"?"Cartão":normalized==="dinheiro"?"Dinheiro":null;
  if(!payment){toast("Use Pix, Cartão ou Dinheiro.");return}
  try{await api("update-service-record",{serviceId:item.id,service:cleanService,amount,payment});toast("Atendimento avulso atualizado.");await loadData()}catch(error){toast(error.message)}
 }
 if(delWalkin){
  const item=services.find(x=>x.id===delWalkin.dataset.deleteWalkin);if(!item)return;
  if(!confirm("Excluir este atendimento avulso? O valor será removido dos relatórios e do faturamento. Esta ação não pode ser desfeita."))return;
  try{await api("delete-service-record",{serviceId:item.id});toast("Atendimento avulso excluído.");await loadData()}catch(error){toast(error.message)}
 }
 const edit=event.target.closest("[data-edit-booking]"),del=event.target.closest("[data-delete-booking]"),complete=event.target.closest("[data-complete]");
 if(edit){
  const item=bookings.find(x=>x.id===edit.dataset.editBooking);if(!item)return;
  const clientName=prompt("Nome do cliente:",item.client_name);if(clientName===null)return;
  const service=prompt("Serviço:",item.service);if(service===null)return;
  const barber=prompt("Profissional (Arruda, Felipe ou Thalita):",item.barber);if(barber===null)return;
  const bookingDate=prompt("Data (AAAA-MM-DD):",item.booking_date);if(bookingDate===null)return;
  const startTime=prompt("Horário inicial (HH:MM):",String(item.start_time||"").slice(0,5));if(startTime===null)return;
  const oldStart=String(item.start_time||"00:00").slice(0,5),oldEnd=String(item.end_time||"00:30").slice(0,5);
  const duration=(Number(oldEnd.slice(0,2))*60+Number(oldEnd.slice(3,5)))-(Number(oldStart.slice(0,2))*60+Number(oldStart.slice(3,5)));
  const [hh,mm]=startTime.split(":").map(Number),endMinutes=hh*60+mm+Math.max(1,duration);
  if(!Number.isFinite(endMinutes)||endMinutes>=1440){toast("Horário final inválido.");return}
  const endTime=String(Math.floor(endMinutes/60)).padStart(2,"0")+":"+String(endMinutes%60).padStart(2,"0");
  try{await api("update-booking",{bookingId:item.id,clientName:clientName.trim(),service:service.trim(),barber:barber.trim(),bookingDate,startTime,endTime});toast("Agendamento atualizado.");await loadData()}catch(error){toast(error.message)}
 }
 if(del){
  const item=bookings.find(x=>x.id===del.dataset.deleteBooking);if(!item)return;
  if(!confirm("Excluir este agendamento da agenda? Ele será marcado como cancelado. Se já houver serviço concluído, o registro financeiro será preservado."))return;
  try{await api("delete-booking",{bookingId:item.id});toast("Agendamento removido da agenda.");await loadData()}catch(error){toast(error.message)}
 }
 if(complete)completeBooking(complete.dataset.complete);
});
$("movementsTable").addEventListener("click",async event=>{
 const edit=event.target.closest("[data-edit-movement]"),del=event.target.closest("[data-delete-movement]");
 if(edit){
  const item=movements.find(x=>x.id===edit.dataset.editMovement);if(!item)return;
  const typeRaw=prompt("Tipo: Entrada ou Despesa",item.type==="saida"?"Despesa":"Entrada");if(typeRaw===null)return;
  const type=["despesa","saida"].includes(typeRaw.trim().toLowerCase())?"saida":["entrada"].includes(typeRaw.trim().toLowerCase())?"entrada":null;
  if(!type){toast("Informe Entrada ou Despesa.");return}
  const description=prompt("Descrição:",item.description);if(description===null)return;
  const raw=prompt("Valor (R$):",String(item.amount));if(raw===null)return;
  const amount=Number(raw.replace(",", "."));if(!Number.isFinite(amount)||amount<=0){toast("Informe um valor válido.");return}
  const barber=prompt("Responsável: Arruda, Felipe, Thalita ou Barbearia",item.barber);if(barber===null)return;
  try{await api("update-movement",{movementId:item.id,type,amount,description:description.trim(),barber:barber.trim()});toast("Movimentação atualizada.");await loadData()}catch(error){toast(error.message)}
 }
 if(del){
  const item=movements.find(x=>x.id===del.dataset.deleteMovement);if(!item)return;
  if(!confirm("Excluir esta movimentação do fluxo de caixa? O valor será retirado dos totais e relatórios."))return;
  try{await api("delete-movement",{movementId:item.id});toast("Movimentação excluída.");await loadData()}catch(error){toast(error.message)}
 }
});

$("todayLabel").textContent=new Date().toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"short",year:"numeric"});

(async()=>{if(devicePin){try{await api("check");showApp();try{await loadData();}catch(loadError){toast("Painel aberto, mas houve erro ao carregar os dados: "+loadError.message);}return}catch(error){localStorage.removeItem(DEVICE_KEY);devicePin="";setMessage("pinMessage","Autorize novamente: "+error.message,true);}}showAuth();})();
