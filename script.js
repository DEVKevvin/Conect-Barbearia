// Cole aqui os dados do seu projeto Supabase. Vazio = modo demonstração.
const SUPA_URL='', SUPA_KEY='';
const sb = SUPA_URL ? supabase.createClient(SUPA_URL,SUPA_KEY) : null;
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const hm=m=>String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const iso=d=>d.toLocaleDateString('sv-SE'), br=s=>s.split('-').reverse().join('/');
const G={Cabelo:['Corte','Corte com tesoura','Corte longo','Cabelos cacheados','Penteados afro','Raspar o cabelo ou a cabeça'],Barba:['Barba','Aparar','Barba com navalha','Condicionamento','Tingimento'],'Química e tratamento':['Alisamento','Coloração de cabelo e de sobrancelhas','Tratamento capilar'],Especiais:['Corte infantil','Pacote para noivos']};
let cfg={abre:540,fecha:1200,dias:[1,2,3,4,5,6]}, S=[], P=[], B=[], F=[], f={};
const ler=k=>{try{return JSON.parse(localStorage[k])}catch{return null}}, grava=(k,v)=>{try{localStorage[k]=JSON.stringify(v)}catch{}};

async function q(p){const {data,error}=await p;if(error)throw error;return data}

async function carregar(){
 if(sb){
  [S,P]=await Promise.all([q(sb.from('servicos').select('*').order('id')),q(sb.from('profissionais').select('*').eq('ativo',true))]);
  cfg=await q(sb.from('config').select('*').single())
 }else{
  const d=ler('demo')||{};let i=0;
  S=d.S||Object.entries(G).flatMap(([g,l])=>l.map(nome=>({id:++i,grupo:g,nome,preco:null,duracao:30})));
  P=d.P||[{id:1,nome:'Profissional 1'},{id:2,nome:'Profissional 2'}];B=d.B||[];F=d.F||[]
 }
 $('#hor').textContent=sb?cfg.dias.map(n=>['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][n]).join(', ')+`, das ${hm(cfg.abre)} às ${hm(cfg.fecha)}`:'Fechamos às 20h. Consulte os horários pelo WhatsApp.';
 $('#lista').innerHTML=Object.keys(G).map((g,i)=>`<div class="col"><small>0${i+1} ✂</small><h3>${g}</h3>`+S.filter(s=>s.grupo==g).map(s=>`<button class="item" onclick="iniciar(${s.id})"><span>${esc(s.nome)}</span><span>${s.preco==null?'Consultar':preco(s)}</span></button>`).join('')+'</div>').join('');
 meu();
}
const salvar=()=>grava('demo',{S,P,B,F});
const preco=s=>s.preco==null?'preço a consultar':'R$ '+Number(s.preco).toFixed(2).replace('.',',');
const tela=h=>{const e=$('#fluxo');e.hidden=false;e.innerHTML=h;e.scrollIntoView()};

function iniciar(id){f={};if(id)return servico(id);tela('<h3>1. Escolha o serviço</h3>'+S.map(s=>`<button onclick="servico(${s.id})">${esc(s.nome)}</button>`).join(''))}

function servico(id){f.s=S.find(s=>s.id==id);
 if(!f.s.duracao)return tela('<p>Este serviço é marcado pelo WhatsApp.</p><a class="btn" href="https://wa.me/5511966265557">Abrir WhatsApp</a>');
 tela('<h3>2. Profissional</h3><button onclick="prof(0)">Sem preferência</button>'+P.map(p=>`<button onclick="prof(${p.id})">${esc(p.nome)}</button>`).join(''))}

function prof(id){f.p=id;tela(`<h3>3. Data e horário</h3><input type="date" aria-label="Data" min="${iso(new Date)}" onchange="horas(this.value)"><div class="grid" id="hs"></div>`)}

async function horas(dia){f.d=dia;const h=$('#hs');h.textContent='Buscando…';
 if(!cfg.dias.includes(new Date(dia+'T12:00').getDay()))return h.textContent='Fechado neste dia.';
 const ocup=sb?await q(sb.rpc('ocupados',{d:dia})):[...B.filter(b=>b.dia==dia&&b.status!='cancelado'&&b.cod!=f.cod),...F.filter(x=>x.dia==dia).flatMap(x=>(x.pro_id?[x.pro_id]:P.map(p=>p.id)).map(pro_id=>({pro_id,inicio:0,fim:1440})))];
 const agora=new Date, min=dia==iso(agora)?agora.getHours()*60+agora.getMinutes():0, out=[];
 for(let t=cfg.abre;t+f.s.duracao<=cfg.fecha;t+=15){
  const p=P.find(p=>(!f.p||p.id==f.p)&&!ocup.some(o=>o.pro_id==p.id&&t<o.fim&&t+f.s.duracao>o.inicio));
  if(p&&t>min)out.push(`<button onclick="hora(${t},${p.id})">${hm(t)}</button>`)
 }
 h.innerHTML=out.join('')||'Sem horários livres.'}

function hora(t,p){f.t=t;f.pid=p;if(f.cod)return remarcar();
 tela(`<h3>4. Seus dados</h3><p>${esc(f.s.nome)}, ${br(f.d)} às ${hm(t)}</p><input id="n" placeholder="Seu nome" autocomplete="name" maxlength="60"><input id="w" type="tel" placeholder="WhatsApp com DDD" autocomplete="tel"><label class="c"><input type="checkbox" id="ok">Autorizo o uso destes dados para o agendamento.</label><button onclick="confirmar()">Confirmar agendamento</button>`)}

async function confirmar(){const nome=$('#n').value.trim(),zap=$('#w').value.replace(/\D/g,'');
 if(nome.length<2||zap.length<10||zap.length>11||!$('#ok').checked)return alert('Informe nome, WhatsApp com DDD e marque a autorização.');
 try{let cod;
  if(sb)cod=await q(sb.rpc('agendar',{s:f.s.id,p:f.pid,d:f.d,t:f.t,n:nome,w:zap}));
  else{
   if(B.some(b=>b.pro_id==f.pid&&b.dia==f.d&&b.status!='cancelado'&&f.t<b.fim&&f.t+f.s.duracao>b.inicio))throw 0;
   cod=String(Date.now());B.push({cod,id:cod,pro_id:f.pid,dia:f.d,inicio:f.t,fim:f.t+f.s.duracao,servico_id:f.s.id,nome,whatsapp:zap,status:'pendente'});salvar()
  }
  grava('meu',{cod,s:f.s.id,d:f.d,t:f.t,p:f.pid});fim()
 }catch(e){alert('Não foi possível reservar. Escolha outro horário.');prof(f.p)}}

function fim(){tela(`<img class="logo" src="${$('.logo').src}" alt="Conect Barbershop"><h3>Horário reservado</h3><p>${esc(f.s.nome)}<br>${br(f.d)} às ${hm(f.t)}<br>${esc(P.find(p=>p.id==f.pid).nome)}</p>`);meu()}

function meu(){const m=ler('meu');$('#meu').innerHTML=m?`<div class="box"><b>Seu horário: ${br(m.d)} às ${hm(m.t)}</b><button onclick="reabrir()">Remarcar</button><button onclick="cancelar()">Cancelar</button></div>`:''}

function reabrir(){const m=ler('meu');f={cod:m.cod,s:S.find(s=>s.id==m.s)};prof(m.p)}

async function remarcar(){try{
 if(sb)await q(sb.rpc('remarcar',{c:f.cod,p:f.pid,d:f.d,t:f.t}));
 else{Object.assign(B.find(b=>b.cod==f.cod),{pro_id:f.pid,dia:f.d,inicio:f.t,fim:f.t+f.s.duracao,status:'pendente'});salvar()}
 grava('meu',{cod:f.cod,s:f.s.id,d:f.d,t:f.t,p:f.pid});fim()
}catch{alert('Não foi possível remarcar.')}}

async function cancelar(){if(!confirm('Cancelar seu horário?'))return;try{const c=ler('meu').cod;
 if(sb)await q(sb.rpc('cancelar',{c}));
 else{const b=B.find(b=>b.cod==c);if(b)b.status='cancelado';salvar()}
 grava('meu',null);$('#fluxo').hidden=true;meu()
}catch{alert('Fale com a barbearia pelo WhatsApp.')}}

let visao=1, ref=iso(new Date);

async function painel(){const e=$('#painel');e.hidden=false;e.scrollIntoView();
 if(sb&&!(await sb.auth.getSession()).data.session){e.innerHTML='<h3>Entrar</h3><input id="em" type="email" placeholder="E-mail"><input id="se" type="password" placeholder="Senha"><button onclick="entrar()">Entrar</button>';return}
 const ate=iso(new Date(+new Date(ref+'T12:00')+(visao-1)*864e5));
 const l=(sb?await q(sb.from('agendamentos').select('*').gte('dia',ref).lte('dia',ate)):B.filter(b=>b.dia>=ref&&b.dia<=ate)).sort((a,b)=>(a.dia+hm(a.inicio)).localeCompare(b.dia+hm(b.inicio)));
 e.innerHTML=(sb?'':'<small>Demonstração: sem senha, dados só neste aparelho.</small>')
 +`<h3>Agenda</h3><input type="date" value="${ref}" onchange="ref=this.value;painel()"><button onclick="visao=1;painel()">Dia</button><button onclick="visao=7;painel()">Semana</button>`
 +(l.map(b=>`<p><b>${br(b.dia)} ${hm(b.inicio)}</b> ${esc(b.nome)} (${esc(b.whatsapp)})<br>${esc(S.find(s=>s.id==b.servico_id)?.nome)} com ${esc(P.find(p=>p.id==b.pro_id)?.nome)}, ${b.status}</p><button onclick="status('${b.id}','confirmado')">Confirmar</button><button onclick="status('${b.id}','cancelado')">Cancelar</button>`).join('')||'<p>Nenhum horário neste período.</p>')
 +`<h3>Bloquear folga</h3><select id="fp"><option value="">Todos</option>${P.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</select><input type="date" id="fd"><button onclick="folga()">Bloquear dia</button><h3>Serviços e preços</h3><select id="es">${S.map(s=>`<option value="${s.id}">${esc(s.nome)}</option>`).join('')}</select><input id="ep" type="number" min="0" step="0.01" placeholder="Preço em R$"><input id="ed" type="number" min="5" step="5" placeholder="Duração em minutos"><button onclick="editar()">Salvar serviço</button>`}

async function entrar(){const {error}=await sb.auth.signInWithPassword({email:$('#em').value,password:$('#se').value});error?alert('E-mail ou senha incorretos.'):painel()}

async function status(id,st){if(sb)await q(sb.from('agendamentos').update({status:st}).eq('id',id));else{B.find(b=>b.id==id).status=st;salvar()}painel()}

async function folga(){const x={dia:$('#fd').value,pro_id:+$('#fp').value||null};if(!x.dia)return;if(sb)await q(sb.from('folgas').insert(x));else{F.push(x);salvar()}alert('Dia bloqueado.')}

async function editar(){const id=+$('#es').value,u={};if($('#ep').value)u.preco=+$('#ep').value;if($('#ed').value)u.duracao=+$('#ed').value;if(sb)await q(sb.from('servicos').update(u).eq('id',id));else{Object.assign(S.find(s=>s.id==id),u);salvar()}await carregar();alert('Salvo.')}

['O espaço','Cortes','Detalhes','Nosso time'].forEach((n,i)=>$('#fotos').insertAdjacentHTML('beforeend',`<div class="foto">${n}<img src="fotos/${i+1}.jpg" alt="${n}" onerror="this.remove()"></div>`));

carregar().catch(()=>$('#lista').textContent='Não foi possível carregar. Fale pelo WhatsApp.');