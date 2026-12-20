{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:0});
const tl=n=>n==null||!isFinite(n)?'–':fmt.format(n)+' TL';
const num=(n,d=1)=>Number(n).toLocaleString('tr-TR',{maximumFractionDigits:d});
const pct=n=>isFinite(n)?'%'+num(n):'–';
const parse=s=>{s=String(s??'').trim().replace(/\s|TL|₺|%/g,'');if(!s)return null;if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');const n=Number(s);return isFinite(n)?n:null};
const show=n=>n==null?'':String(n).replace('.',',');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const PAL=['#f5c542','#ff6b8a','#7cc4ff','#ff9a6b','#c6b3ff','#ffffff','#14b8a6','#b6e36b','#a3a3a3','#04140d'];
const PALC=PAL;
const dark=c=>c==='#04140d';
const TURLER=['Hisse','Fon','Altın','Nakit','Mevduat','Döviz','BES','Gayrimenkul','Araç','Kripto','Diğer'];
$('#iTur').innerHTML=TURLER.map(t=>`<option>${t}</option>`).join('');

let byT=false,route='ozet',curK=null,editId=null,editSrc=null,editRule=null,undo=null;
const S={kaynak:{},varlik:{},puan:{},ayar:null};
const got={kaynak:0,varlik:0,puan:0,ayar:0};

const val=v=>(v.adet!=null&&v.fiyat!=null)?v.adet*v.fiyat:(+v.deger||0);
const items=k=>Object.values(S.varlik).filter(v=>!k||v.kaynak===k);
const dahil=()=>!!(S.ayar&&S.ayar.kullanimDahil);
const isKul=v=>!!(v.kullanim||S.kaynak[v.kaynak]?.kullanim);
const isTamp=v=>!!(v.tampon||S.kaynak[v.kaynak]?.tampon);
const inv=v=>!isKul(v);
const hItems=k=>items(k).filter(v=>dahil()||inv(v));
const invTotal=()=>items().filter(inv).reduce((a,v)=>a+val(v),0);
const total=()=>hItems().reduce((a,v)=>a+val(v),0);
const kulTotal=()=>items().filter(v=>!inv(v)).reduce((a,v)=>a+val(v),0);
const srcs=()=>Object.values(S.kaynak).sort((a,b)=>(a.sira??99)-(b.sira??99)||a.ad.localeCompare(b.ad,'tr'));
const srcColor=id=>{const k=S.kaynak[id];if(k&&k.renk!=null&&PAL[k.renk])return k.renk;const i=srcs().findIndex(s=>s.id===id);return i<0?0:i%PAL.length};
const ayar=()=>Object.assign({aylikGider:null,tamponHedefAy:6,aylikTasarruf:null,dagilim:[],kurallar:[],puanEsik:70},S.ayar||{});
const tags=v=>(v.etiketler||[]).map(t=>t.toLocaleLowerCase('tr'));
const hisseTop=()=>items().filter(v=>inv(v)&&v.tur==='Hisse').reduce((a,v)=>a+val(v),0);

function toast(msg,act,fn){const t=$('#toast');t.innerHTML='';const s=document.createElement('span');s.textContent=msg;t.append(s);if(act){const b=document.createElement('button');b.textContent=act;b.onclick=()=>{t.hidden=true;fn()};t.append(b)}t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,act?8000:4000)}
function info(title,html){$('#infoT').textContent=title;$('#infoB').innerHTML=html;$('#dInfo').showModal()}

const KEY='varlik-v1';
function apply(k,id,data){if(k==='ayar'){if(id==='genel')S.ayar=data;return}if(!S[k])return;if(data==null)delete S[k][id];else S[k][id]={...data,id:data.id||id,...(k==='puan'?{kod:data.kod||id}:{})}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));return true}catch(e){toast('Kaydedilemedi: telefonda yer kalmamış olabilir');return false}}
async function put(path,data){const [k,id]=path.split('/');apply(k,id,data);const ok=save();render();return ok}
async function del(path){const [k,id]=path.split('/');apply(k,id,null);save();render()}

/* ---------- Hero ---------- */
function renderHero(){
  const T=total();$('#total').textContent=tl(T);$('#hLbl').textContent=dahil()?'Toplam servet':'Yatırım varlıkları';$('#kulDahil').checked=dahil();const KT=kulTotal();$('#kulRow').hidden=!KT;
  const ks=srcs();
  const st=items().map(v=>v.fiyatTarih).filter(Boolean).sort().pop()||items().map(v=>v.guncel).filter(Boolean).sort().pop();
  $('#stamp').textContent=st?(items().some(v=>v.fiyatTarih)?'Fiyatlar ':'Son güncelleme ')+st.split('-').reverse().join('.'):'';
  $('#totalSub').textContent=ks.length?ks.length+' kaynak, '+items().length+' kalem'+(KT&&!dahil()?' · ev ve araba hariç ('+tl(KT)+')':''):'Henüz kaynak yok';
  let parts;
  if(!byT)parts=ks.map(s=>({ad:s.ad,v:hItems(s.id).reduce((a,x)=>a+val(x),0),c:PAL[srcColor(s.id)]}));
  else{const m={};hItems().forEach(v=>m[v.tur||'Diğer']=(m[v.tur||'Diğer']||0)+val(v));parts=Object.entries(m).map(([ad,v],i)=>({ad,v,c:PAL[i%PAL.length]}))}
  parts=parts.filter(p=>p.v>0).sort((a,b)=>b.v-a.v);
  $('#bar').innerHTML=T>0?parts.map(p=>{const w=p.v/T*100;return `<div style="width:${w}%;background:${p.c};color:${dark(p.c)?'#fff':'#0a0a0a'}" title="${esc(p.ad)} ${pct(w)}">${w>=12?esc(p.ad)+' '+pct(w):''}</div>`}).join(''):'';
  $('#bar').setAttribute('aria-label','Dağılım: '+parts.map(p=>p.ad+' '+pct(p.v/T*100)).join(', '));
}

/* ---------- Özet ---------- */
function renderOzet(){
  const T=total(),ks=srcs();
  $('#srcList').innerHTML=ks.length?ks.map(s=>{const all=items(s.id),hv=hItems(s.id).reduce((a,x)=>a+val(x),0),v=all.reduce((a,x)=>a+val(x),0),w=T?hv/T*100:0,n=all.length,c=PALC[srcColor(s.id)],onlyK=n&&all.every(x=>!inv(x));
    return `<a class="src" href="#k-${esc(s.id)}"><span class="dot" style="background:${c}"></span><span><strong>${esc(s.ad)}</strong><br><span class="muted">${n?n+' kalem':'Boş, değer ekle'}${onlyK?' · kullanım':''}${s.not?' · '+esc(s.not):''}</span></span><span class="v">${tl(v)}<br><span class="muted">${onlyK&&!dahil()?'toplama girmez':pct(w)}</span></span><span class="pb"><i style="width:${w}%;background:${c}"></i></span></a>`}).join('')
    :`<div class="empty">Henüz kaynak yok. Midas, BES, banka hesabı, fiziki altın, arsa veya araba gibi her varlık yerini bir kaynak olarak ekle.</div>`;
  const a=ayar(),tv=items().filter(isTamp).reduce((s,v)=>s+val(v),0);
  if(a.aylikGider){const ay=tv/a.aylikGider,need=Math.max(0,a.tamponHedefAy*a.aylikGider-tv);
    $('#bufCard').innerHTML=`<h3 style="font-size:20px">Acil durum tamponu</h3><div class="big" style="margin-top:6px">${num(ay)} ay</div><div class="meter"><i style="width:${Math.min(100,ay/a.tamponHedefAy*100)}%"></i></div><div class="muted">${tl(tv)} · hedef ${a.tamponHedefAy} ay${need>0?', eksik '+tl(need):', hedef tamam'} · aylık gider ${tl(a.aylikGider)} (Plan'dan değiştir)</div>`}
  else $('#bufCard').innerHTML=`<h3 style="font-size:20px">Acil durum tamponu</h3><p class="muted">Aylık giderini Plan sekmesine girersen kaç aylık tamponun olduğunu burada görürsün.</p>`;
}

/* ---------- Kaynak ---------- */
function renderKaynak(){
  const s=S.kaynak[curK];if(!s){$('#kName').textContent='Kaynak bulunamadı';$('#itemTable').innerHTML='';return}
  const list=items(curK).sort((a,b)=>val(b)-val(a)),kt=list.reduce((a,v)=>a+val(v),0),T=total(),hk=hItems(curK).reduce((a,v)=>a+val(v),0);
  $('#kName').textContent=s.ad;$('#kSub').textContent=(s.not?s.not+' · ':'')+(hk?'Toplamın '+pct(T?hk/T*100:0)+'\'i':'Kullanım varlığı, toplama girmiyor');$('#kTotal').textContent=tl(kt);
  if(!list.length){$('#itemTable').innerHTML=`<tbody><tr><td class="muted" style="padding:20px 0">Bu kaynakta henüz kalem yok. "Varlık ekle" ile değerini gir, ya da ekran görüntüsü yükle.</td></tr></tbody>`;return}
  $('#itemTable').innerHTML=`<thead><tr><th>Varlık</th><th class="n">Değer</th><th class="n">Pay</th><th class="n">Kâr/zarar</th></tr></thead><tbody>`+list.map(v=>{const d=val(v),kz=v.maliyet!=null?d-v.maliyet:null,kp=kz!=null&&v.maliyet?kz/v.maliyet*100:null,p=S.puan[(v.kod||'').toUpperCase()];
    const back=kz!=null&&kz<0?` · başabaş için %${num(-kz/d*100)}`:'';
    return `<tr data-id="${esc(v.id)}" style="cursor:pointer"><td><strong>${esc(v.ad)}</strong><br><span class="muted">${esc(v.tur||'')}${v.adet!=null&&v.fiyat!=null?' · '+num(v.adet,4)+' × '+num(v.fiyat,4):''}${p?' · puan '+p.puan:''}${isTamp(v)?' · tampon':''}${isKul(v)?' · kullanım':''}${(v.etiketler||[]).length?' · '+esc(v.etiketler.join(', ')):''}</span></td><td class="n">${tl(d)}</td><td class="n">${pct(kt?d/kt*100:0)}</td><td class="n ${kz==null?'':kz>=0?'pos':'neg'}">${kz==null?'<span class="muted">maliyet yok</span>':(kz>=0?'+':'')+tl(kz)+'<br><span class="muted">'+(kp!=null?(kp>=0?'+':'')+pct(kp):'')+back+'</span>'}</td></tr>`}).join('')+'</tbody>';
}
$('#itemTable').addEventListener('click',e=>{const tr=e.target.closest('tr[data-id]');if(tr)openItem(tr.dataset.id)});

function openItem(id){
  editId=id;const v=id?S.varlik[id]:{tur:'Hisse'};
  $('#dItemT').textContent=id?'Varlığı düzenle':'Varlık ekle';
  $('#iAd').value=v.ad||'';$('#iTur').value=v.tur||'Diğer';$('#iKod').value=v.kod||'';$('#iAdet').value=show(v.adet);$('#iFiyat').value=show(v.fiyat);$('#iDeger').value=v.adet!=null&&v.fiyat!=null?'':show(v.deger);$('#iMal').value=show(v.maliyet);$('#iEt').value=(v.etiketler||[]).join(', ');$('#iTampon').checked=!!v.tampon;$('#iKul').checked=!!v.kullanim;$('#iNot').value=v.not||'';
  $('#iDel').hidden=!id;$('#iDel').textContent='Sil';$('#dItem').showModal();
}
$('#addItem').onclick=()=>openItem(null);
$('#iCancel').onclick=()=>$('#dItem').close();
$('#fItem').addEventListener('submit',async e=>{e.preventDefault();
  const old=editId?S.varlik[editId]:{};const id=editId||uid();
  const o={id,kaynak:old.kaynak||curK,ad:$('#iAd').value.trim(),tur:$('#iTur').value,kod:$('#iKod').value.trim().toUpperCase()||null,adet:parse($('#iAdet').value),fiyat:parse($('#iFiyat').value),deger:parse($('#iDeger').value),maliyet:parse($('#iMal').value),etiketler:$('#iEt').value.split(',').map(s=>s.trim()).filter(Boolean),tampon:$('#iTampon').checked,kullanim:$('#iKul').checked,not:$('#iNot').value.trim()||null,guncel:today(),fiyatKaynak:null,fiyatTarih:null};
  if(o.adet!=null&&o.fiyat!=null)o.deger=o.adet*o.fiyat;
  if(o.deger==null){toast('Değer gir, ya da adet ve birim fiyatı birlikte gir');return}
  if(await put('varlik/'+id,o))$('#dItem').close();
});
$('#iDel').onclick=async()=>{const b=$('#iDel');if(b.textContent==='Sil'){b.textContent='Silmek için tekrar dokun';return}
  const old=S.varlik[editId];await del('varlik/'+editId);$('#dItem').close();toast(old.ad+' silindi','Geri al',()=>put('varlik/'+old.id,old))};

/* kaynak dialog */
function openSrc(id){editSrc=id;const s=id?S.kaynak[id]:{};$('#dSrcT').textContent=id?'Kaynağı düzenle':'Kaynak ekle';
  $('#sAd').value=s.ad||'';$('#sNot').value=s.not||'';$('#sKul').checked=!!s.kullanim;$('#sTamp').checked=!!s.tampon;
  const cur=id?srcColor(id):srcs().length%PAL.length;$('#sRenk').innerHTML=PAL.map((c,i)=>`<label style="display:inline-flex;width:44px;height:44px;align-items:center;justify-content:center;cursor:pointer"><input type="radio" name="renk" value="${i}" ${i===cur?'checked':''} style="position:absolute;opacity:0;width:1px;height:1px"><span aria-label="Renk ${i+1}" style="width:32px;height:32px;border-radius:10px;background:${c};box-shadow:0 0 0 1px var(--line)${i===cur?',0 0 0 4px var(--bg),0 0 0 6px var(--ink)':''}"></span></label>`).join('');
  $('#sRenk').querySelectorAll('input').forEach(r=>r.onchange=()=>$('#sRenk').querySelectorAll('span').forEach((sp,i)=>sp.style.boxShadow='0 0 0 1px var(--line)'+(i===+r.value?',0 0 0 4px var(--bg),0 0 0 6px var(--ink)':'')));
  const others=srcs().filter(x=>x.id!==id),n=id?items(id).length:0;
  $('#sEdit').hidden=!id;$('#sMoveBox').hidden=!id||!n||!others.length;
  $('#sHedef').innerHTML=others.map(x=>`<option value="${esc(x.id)}">${esc(x.ad)}</option>`).join('');$('#sMoveN').textContent=n+' kalem';
  const ks=srcs(),i=ks.findIndex(x=>x.id===id);$('#sUp').disabled=i<=0;$('#sDown').disabled=i<0||i>=ks.length-1;
  $('#sDel').hidden=!id;$('#sDel').textContent='Sil';$('#dSrc').showModal()}
$('#addSrc').onclick=()=>openSrc(null);$('#editSrc').onclick=()=>openSrc(curK);$('#sCancel').onclick=()=>$('#dSrc').close();
$('#fSrc').addEventListener('submit',async e=>{e.preventDefault();const ad=$('#sAd').value.trim();if(!ad){toast('Ad gir');return}
  const id=editSrc||uid(),old=S.kaynak[id]||{},r=$('#sRenk').querySelector('input:checked');
  if(await put('kaynak/'+id,{...old,id,ad,not:$('#sNot').value.trim()||null,kullanim:$('#sKul').checked,tampon:$('#sTamp').checked,renk:r?+r.value:(old.renk??null),sira:old.sira??srcs().length})){$('#dSrc').close();toast(ad+' kaydedildi')}});
async function moveSrc(d){const ks=srcs(),i=ks.findIndex(x=>x.id===editSrc),j=i+d;if(i<0||j<0||j>=ks.length)return;
  [ks[i],ks[j]]=[ks[j],ks[i]];ks.forEach((x,n)=>apply('kaynak',x.id,{...x,sira:n}));save();render();
  $('#sUp').disabled=j<=0;$('#sDown').disabled=j>=ks.length-1;toast(S.kaynak[editSrc].ad+' '+(d<0?'yukarı':'aşağı')+' taşındı')}
$('#sUp').onclick=()=>moveSrc(-1);$('#sDown').onclick=()=>moveSrc(1);
$('#sMove').onclick=async()=>{const to=$('#sHedef').value,b=$('#sMove');if(!to)return;if(b.dataset.c!=='1'){b.dataset.c='1';b.textContent='Emin misin? Taşı';return}b.dataset.c='';b.textContent='Kalemleri taşı';
  const its=items(editSrc).map(v=>({...v}));its.forEach(v=>apply('varlik',v.id,{...v,kaynak:to}));save();$('#dSrc').close();location.hash='k-'+to;
  toast(its.length+' kalem '+S.kaynak[to].ad+' kaynağına taşındı','Geri al',()=>{its.forEach(v=>apply('varlik',v.id,v));save();render()})};
$('#sDel').onclick=async()=>{const b=$('#sDel'),n=items(editSrc).length;if(b.textContent==='Sil'){b.textContent=n?n+' kalemiyle birlikte silinsin mi? Tekrar dokun':'Silmek için tekrar dokun';return}
  const s=S.kaynak[editSrc],its=items(editSrc);for(const v of its)await del('varlik/'+v.id);await del('kaynak/'+editSrc);$('#dSrc').close();location.hash='ozet';
  toast(s.ad+' silindi','Geri al',async()=>{await put('kaynak/'+s.id,s);for(const v of its)await put('varlik/'+v.id,v)})};

/* ---------- Puanlar ---------- */
function pfScore(){let w=0,s=0;items().filter(v=>v.tur==='Hisse').forEach(v=>{const p=S.puan[(v.kod||'').toUpperCase()];if(p&&p.olcek!=='altin'){w+=val(v);s+=val(v)*p.puan}});return w?s/w:null}
function renderPuan(){
  const ps=Object.values(S.puan),hs=hisseTop(),ps1=pfScore();
  $('#pfScore').textContent=ps1==null?'–':num(ps1,0)+' / 100';
  const own=k=>items().filter(v=>(v.kod||'').toUpperCase()===k).reduce((a,v)=>a+val(v),0);
  const row=p=>{const o=own(p.kod),ch=p.onceki!=null?p.puan-p.onceki:null,d=p.detay||{};
    return `<div class="card"><div class="row" style="justify-content:space-between"><div><strong style="font-size:20px">${esc(p.kod)}</strong> <span class="muted">${esc(p.ad||'')}</span><br><span class="muted">${p.donem?'Bilanço '+esc(p.donem)+' · ':''}${p.tarih?esc(p.tarih.split('-').reverse().join('.')):''}${o?' · portföyde '+(hs&&p.olcek!=='altin'?pct(o/hs*100)+' (hisseler içinde)':tl(o)):''}</span></div><div style="text-align:end"><span class="big">${p.puan}</span>${ch?`<br><span class="${ch>0?'pos':'neg'}">${ch>0?'+':''}${ch} önceki ${p.onceki}</span>`:''}</div></div>
    <div class="sbar"><i style="width:${p.puan}%;background:${p.puan>=70?'var(--em)':p.puan>=50?'#e0a800':'var(--red)'}"></i></div>
    ${d.karlilik!=null?`<div class="muted" style="margin-top:6px">${p.olcek==='altin'?`Prim ${d.karlilik}/40 · reel getiri ${d.buyume}/20 · maliyet ${d.borc}/20 · çeşitlendirme ${d.degerleme}/20`:`Kârlılık ${d.karlilik}/30 · büyüme ${d.buyume}/25 · borç ${d.borc}/25 · değerleme ${d.degerleme}/20`}</div>`:''}
    ${p.not?`<div style="margin-top:6px">${esc(p.not)}</div>`:''}
    ${(p.kaynaklar||[]).filter(u=>/^https:\/\//.test(u)).slice(0,3).map((u,i)=>`<a class="muted" href="${esc(u)}" target="_blank" rel="noopener">kaynak ${i+1}</a>`).join(' · ')}
    <div class="row" style="margin-top:6px"><button class="ghost" data-r="${esc(p.kod)}">Düzenle</button></div></div>`};
  const hl=ps.filter(p=>p.olcek!=='altin').sort((a,b)=>b.puan-a.puan),al=ps.filter(p=>p.olcek==='altin');
  $('#scoreList').innerHTML=(hl.length?hl.map(row).join(''):'<div class="empty">Puan listesi boş.</div>')+(al.length?`<h3 style="font-size:22px;margin-top:22px">Altın (ayrı ölçek)</h3><p class="muted">Bilançosu olmadığı için hisselerle birebir kıyaslanmaz.</p>`+al.map(row).join(''):'');
}
$('#scoreList').addEventListener('click',e=>{const r=e.target.closest('[data-r]');if(r)openScore(r.dataset.r)});
let editScore=null;
function openScore(kod){editScore=kod;const p=kod?S.puan[kod]:{olcek:'hisse'};$('#dScoreT').textContent=kod?'Puanı düzenle':'Hisse ekle';
  $('#pcKod').value=p.kod||'';$('#pcKod').disabled=!!kod;$('#pcAd').value=p.ad||'';$('#pcPuan').value=p.puan??'';$('#pcDonem').value=p.donem||'';$('#pcOlcek').value=p.olcek||'hisse';$('#pcNot').value=p.not||'';
  $('#pcDel').hidden=!kod;$('#pcDel').textContent='Listeden çıkar';$('#dScore').showModal()}
$('#addScore').onclick=()=>openScore(null);$('#pcCancel').onclick=()=>$('#dScore').close();
$('#fScore').addEventListener('submit',async e=>{e.preventDefault();const kod=(editScore||$('#pcKod').value.trim().toUpperCase()),n=Math.round(parse($('#pcPuan').value));
  if(!/^[A-Z0-9.]{2,12}$/.test(kod)){toast('Geçerli bir kod gir');return}if(!(n>=0&&n<=100)){toast('Puan 0 ile 100 arasında olmalı');return}
  const old=S.puan[kod]||{};const o={...old,kod,ad:$('#pcAd').value.trim()||null,puan:n,olcek:$('#pcOlcek').value,donem:$('#pcDonem').value.trim()||null,not:$('#pcNot').value.trim()||null,tarih:today()};
  if(old.puan!=null&&old.puan!==n){o.onceki=old.puan;o.oncekiDonem=old.donem??null}
  if(await put('puan/'+kod,o))$('#dScore').close()});
$('#pcDel').onclick=async()=>{const b=$('#pcDel');if(b.textContent!=='Emin misin?'){b.textContent='Emin misin?';return}const old=S.puan[editScore];await del('puan/'+editScore);$('#dScore').close();toast(old.kod+' çıkarıldı','Geri al',()=>put('puan/'+old.kod,old))};

/* ---------- Kurallar ---------- */
function ruleState(r){
  const base=r.taban==='toplam'?total():hisseTop();if(!base)return null;
  if(r.tip==='tek'){const h=items().filter(v=>v.tur==='Hisse');const m={};h.forEach(v=>{const k=v.kod||v.ad;m[k]=(m[k]||0)+val(v)});const top=Object.entries(m).sort((a,b)=>b[1]-a[1])[0];return top?{oran:top[1]/base*100,kim:top[0]}:null}
  const et=(r.etiket||'').toLocaleLowerCase('tr');const pool=r.taban==='toplam'?items():items().filter(v=>v.tur==='Hisse');
  const s=pool.filter(v=>tags(v).includes(et));return {oran:s.reduce((a,v)=>a+val(v),0)/base*100,kim:s.map(v=>v.kod||v.ad).join(', ')};
}
function renderKural(){
  const a=ayar();
  $('#ruleList').innerHTML=a.kurallar.length?a.kurallar.map((r,i)=>{const st=ruleState(r);const over=st&&st.oran>r.limit;
    return `<div class="card" data-i="${i}" style="cursor:pointer"><div class="row" style="justify-content:space-between"><strong style="font-size:18px">${esc(r.ad)}</strong><span class="${over?'neg':'pos'}" style="font-weight:800">${st?pct(st.oran):'–'} / %${num(r.limit)}</span></div><div class="meter"><i class="${over?'over':''}" style="width:${st?Math.min(100,st.oran):0}%"></i><b style="left:${Math.min(100,r.limit)}%"></b></div><div class="muted">${r.taban==='toplam'?'Tüm varlık içinde':'Hisselerin içinde'}${st&&st.kim?' · '+esc(st.kim):''}${over?' · sınır aşıldı':''}</div></div>`}).join(''):'<div class="empty">Henüz kural yok.</div>';
  $('#esik').value=a.puanEsik;
  const below=items().filter(v=>v.tur==='Hisse').map(v=>({v,p:S.puan[(v.kod||'').toUpperCase()]})).filter(x=>x.p&&x.p.puan<a.puanEsik).sort((x,y)=>x.p.puan-y.p.puan);
  $('#belowList').innerHTML=below.length?'<div class="muted">Eşiğin altında kalan hisselerin:</div>'+below.map(x=>`<div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding:8px 0"><span>${esc(x.v.kod)} <span class="muted">${tl(val(x.v))}</span></span><strong>${x.p.puan}</strong></div>`).join(''):'<div class="muted">Eşiğin altında hissen yok.</div>';
}
$('#ruleList').addEventListener('click',e=>{const c=e.target.closest('[data-i]');if(c)openRule(+c.dataset.i)});
function openRule(i){editRule=i;const r=i==null?{tip:'etiket',taban:'hisse'}:ayar().kurallar[i];$('#rAd').value=r.ad||'';$('#rTip').value=r.tip;$('#rEt').value=r.etiket||'';$('#rLim').value=show(r.limit);$('#rTab').value=r.taban;$('#rDel').hidden=i==null;$('#dRule').showModal()}
$('#addRule').onclick=()=>openRule(null);$('#rCancel').onclick=()=>$('#dRule').close();
async function saveAyar(patch){const a={...ayar(),...patch};return put('ayar/genel',a)}
$('#fRule').addEventListener('submit',async e=>{e.preventDefault();const k=[...ayar().kurallar],r={ad:$('#rAd').value.trim(),tip:$('#rTip').value,etiket:$('#rEt').value.trim()||null,limit:parse($('#rLim').value),taban:$('#rTab').value};
  if(r.limit==null){toast('Üst sınır gir');return}if(r.tip==='etiket'&&!r.etiket){toast('Etiket gir');return}
  editRule==null?k.push(r):k[editRule]=r;if(await saveAyar({kurallar:k}))$('#dRule').close()});
$('#rDel').onclick=async()=>{const k=[...ayar().kurallar],old=k.splice(editRule,1)[0];await saveAyar({kurallar:k});$('#dRule').close();toast(old.ad+' silindi','Geri al',()=>{const k2=[...ayar().kurallar];k2.push(old);saveAyar({kurallar:k2})})};
$('#esik').addEventListener('change',()=>{const n=parse($('#esik').value);if(n!=null)saveAyar({puanEsik:n})});

/* ---------- Plan ---------- */
function renderPlan(){
  const a=ayar(),f=$('#planForm');
  if(!f.dataset.on||document.activeElement?.closest('#planForm')==null){
    const inp=(id,l,v)=>`<label style="display:grid;gap:4px" class="muted">${l}<input id="${id}" inputmode="decimal" value="${esc(show(v))}" style="min-height:44px;border-radius:10px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px"></label>`;
    f.dataset.on=1;
    f.innerHTML=`<div class="g2">${inp('pTas','Aylık birikim (TL)',a.aylikTasarruf)}${inp('pGid','Aylık gider (TL)',a.aylikGider)}</div><div class="g2" style="margin-top:10px">${inp('pHed','Tampon hedefi (ay)',a.tamponHedefAy)}<div></div></div>
    <h3 style="font-size:18px;margin-top:16px">Tampon dolduktan sonra dağılım</h3><div id="pDag">${a.dagilim.map((d,i)=>`<div class="g2" style="margin-top:8px"><input data-ad="${i}" value="${esc(d.ad)}" aria-label="Hedef adı" style="min-height:44px;border-radius:10px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px"><div class="row" style="flex-wrap:nowrap"><input data-or="${i}" inputmode="decimal" value="${esc(show(d.oran))}" aria-label="Oran yüzde" style="min-height:44px;border-radius:10px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px;width:100%"><button class="ghost" data-dx="${i}" aria-label="Satırı sil" style="color:var(--mute)">Sil</button></div></div>`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="sec" id="pAdd">Satır ekle</button><button id="pSave">Kaydet</button></div>`;
    $('#pAdd').onclick=()=>{const d=[...ayar().dagilim,{ad:'Yeni hedef',oran:0}];saveAyar({dagilim:d})};
    f.querySelectorAll('[data-dx]').forEach(b=>b.onclick=()=>{const d=[...ayar().dagilim];d.splice(+b.dataset.dx,1);saveAyar({dagilim:d})});
    $('#pSave').onclick=()=>{const d=ayar().dagilim.map((x,i)=>({ad:f.querySelector(`[data-ad="${i}"]`).value.trim()||x.ad,oran:parse(f.querySelector(`[data-or="${i}"]`).value)??0}));
      saveAyar({aylikTasarruf:parse($('#pTas').value),aylikGider:parse($('#pGid').value),tamponHedefAy:parse($('#pHed').value)??6,dagilim:d}).then(ok=>ok&&toast('Plan kaydedildi'))};
  }
  const out=$('#planOut');
  if(!a.aylikTasarruf){out.innerHTML='<p class="muted">Aylık birikimi gir, 12 aylık tablo burada çıkar.</p>';return}
  const tv=items().filter(isTamp).reduce((s,v)=>s+val(v),0);let need=a.aylikGider?Math.max(0,a.tamponHedefAy*a.aylikGider-tv):0;
  const so=a.dagilim.reduce((s,d)=>s+(+d.oran||0),0)||1,acc={Tampon:0};a.dagilim.forEach(d=>acc[d.ad]=0);let doneM=null;const months=[];
  for(let m=1;m<=12;m++){let x=a.aylikTasarruf;const t=Math.min(need,x);need-=t;x-=t;acc.Tampon+=t;a.dagilim.forEach(d=>acc[d.ad]+=x*(+d.oran||0)/so);if(need<=0&&doneM==null&&a.aylikGider)doneM=m;months.push({m,t,rest:x})}
  const tot=a.aylikTasarruf*12,ent=Object.entries(acc).filter(([,v])=>v>0);
  out.innerHTML=`<h3 style="font-size:20px">12 ayda ${tl(tot)} birikir</h3><p class="muted">Getiri dahil değil. ${a.aylikGider?(doneM?'Tampon '+doneM+'. ayda hedefe ulaşır.':'Tampon 12 ayda hedefe ulaşmıyor.'):'Aylık gider girilmediği için tampon hesaplanmadı.'}${Math.abs(so-100)>0.5&&a.dagilim.length?' Dağılım oranları toplamı %'+num(so)+', orantılı bölündü.':''}</p>
  ${ent.map(([k,v])=>`<div style="margin-top:10px"><div class="row" style="justify-content:space-between"><span>${esc(k)}</span><strong>${tl(v)}</strong></div><div class="sbar"><i style="width:${v/tot*100}%"></i></div></div>`).join('')}
  <div class="scroll" style="margin-top:14px"><table><thead><tr><th>Ay</th><th class="n">Tampona</th><th class="n">Yatırıma</th></tr></thead><tbody>${months.map(r=>`<tr><td>${r.m}</td><td class="n">${tl(r.t)}</td><td class="n">${tl(r.rest)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- Alerts ---------- */
function renderAlerts(){
  const a=ayar(),list=[];
  a.kurallar.forEach(r=>{const s=ruleState(r);if(s&&s.oran>r.limit)list.push(`<div class="al"><b>!</b><span>${esc(r.ad)}: ${pct(s.oran)}, sınır %${num(r.limit)}. <a href="#kurallar">Kurallar</a></span></div>`)});
  if(a.aylikGider){const tv=items().filter(isTamp).reduce((s,v)=>s+val(v),0),ay=tv/a.aylikGider;if(ay<a.tamponHedefAy)list.push(`<div class="al"><b>!</b><span>Tampon ${num(ay)} ay, hedef ${a.tamponHedefAy} ay.</span></div>`)}
  $('#alerts').hidden=!list.length;$('#alertList').innerHTML=list.join('');
}

/* ---------- Router ---------- */
function render(){renderHero();renderAlerts();
  document.querySelectorAll('.view').forEach(v=>v.hidden=true);
  const r=route.startsWith('k-')?'kaynak':route;($('#v-'+r)||$('#v-ozet')).hidden=false;
  document.querySelectorAll('#tabs a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+(r==='kaynak'?'ozet':r))&&a.setAttribute('aria-current','page'));
  if(r==='kaynak'){curK=route.slice(2);renderKaynak()}else if(r==='puanlar')renderPuan();else if(r==='kurallar')renderKural();else if(r==='plan')renderPlan();else renderOzet();
}
function go(){route=location.hash.slice(1)||'ozet';render();}
addEventListener('hashchange',()=>{go();scrollTo(0,0)});
$('#kulDahil').onchange=e=>saveAyar({kullanimDahil:e.target.checked});
$('#byK').onclick=()=>{byT=false;$('#byK').setAttribute('aria-pressed','true');$('#byT').setAttribute('aria-pressed','false');renderHero()};
$('#byT').onclick=()=>{byT=true;$('#byT').setAttribute('aria-pressed','true');$('#byK').setAttribute('aria-pressed','false');renderHero()};


/* ---------- Ayarlar: dışa/içe aktar, çıkış ---------- */
$('#outBtn').onclick=async()=>{const all=[];Object.entries({kaynak:S.kaynak,varlik:S.varlik,puan:S.puan}).forEach(([k,m])=>Object.values(m).forEach(v=>all.push({koleksiyon:k,id:k==='puan'?v.kod:v.id,veri:v})));if(S.ayar)all.push({koleksiyon:'ayar',id:'genel',veri:S.ayar});
  const blob=new Blob([JSON.stringify(all,null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='varlik-yedek-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
function checkImport(txt,name){const note=$('#inNote');let rows;
  let t=String(txt).replace(/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB]/g,'"').replace(/[\u2018\u2019\u201A\u2032]/g,"'").replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').replace(/\u00A0/g,' ').trim();
  const i0=t.indexOf('['),i1=t.lastIndexOf(']');if(i0>=0&&i1>i0&&!t.startsWith('{'))t=t.slice(i0,i1+1);
  try{rows=JSON.parse(t)}catch(err){note.className='neg';note.textContent='Metin okunamadı ('+t.length+' karakter'+(t.length<9000?', eksik kopyalanmış olabilir':'')+'). '+(err.message||'');return}
  if(rows&&!Array.isArray(rows)&&rows.kaynak){const a=[];['kaynak','varlik','puan'].forEach(k=>Object.entries(rows[k]||{}).forEach(([id,v])=>a.push({koleksiyon:k,id,veri:v})));if(rows.ayar)a.push({koleksiyon:'ayar',id:'genel',veri:rows.ayar});rows=a}
  if(!Array.isArray(rows)||!rows.length||!rows.every(r=>r&&['kaynak','varlik','puan','ayar'].includes(r.koleksiyon)&&r.id!=null&&r.veri&&typeof r.veri==='object')){note.textContent='Bu dosya bir varlık yedeği değil.';note.className='neg';return}
  window._imp=rows;note.className='pos';note.textContent=(name?name+': ':'')+rows.length+' kayıt bulundu. Aynı kayıtların üzerine yazılır. Onaylamak için "İçeri al"a bas.';$('#inGo').hidden=false;$('#inGo').scrollIntoView({block:'center'})}
$('#inFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('#inNote').className='';$('#inNote').textContent='Okunuyor…';
  try{checkImport(await f.text(),f.name)}catch(_){try{const t=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsText(f)});checkImport(t,f.name)}catch(__){$('#inNote').className='neg';$('#inNote').textContent='Dosya okunamadı.'}}});
$('#inPaste').onclick=()=>checkImport($('#inText').value,'');
$('#inGo').onclick=async()=>{const rows=window._imp;if(!rows)return;
  rows.forEach(r=>apply(r.koleksiyon,String(r.id),r.veri));save();
  window._imp=null;$('#inGo').hidden=true;$('#inText').value='';$('#inNote').className='pos';$('#inNote').textContent=rows.length+' kayıt içeri alındı.';render();toast(rows.length+' kayıt içeri alındı')};

/* ---------- Başlat ---------- */
try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(d){S.kaynak=d.kaynak||{};S.varlik=d.varlik||{};S.puan=d.puan||{};S.ayar=d.ayar||null}}catch(_){toast('Kayıtlı veriler okunamadı')}
try{navigator.storage?.persist?.()}catch(_){}
if(!Object.keys(S.kaynak).length&&!Object.keys(S.varlik).length)$('#totalSub').textContent='Başlamak için kaynak ekle ya da Plan sekmesinden yedeği içeri al';
go();
async function fiyatYukle(){try{
  const r=await fetch('fiyatlar.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const F=(await r.json()).fiyatlar||{};let n=0;
  for(const v of Object.values(S.varlik)){if(!v.kod||v.adet==null)continue;const p=F[String(v.kod).toUpperCase()];if(!p||!(p.f>0))continue;
    const ref=v.fiyatTarih||v.guncel||'';if(!(p.t>ref||(p.t===v.fiyatTarih&&p.f!==v.fiyat)))continue;
    S.varlik[v.id]={...v,fiyat:p.f,deger:v.adet*p.f,fiyatTarih:p.t,fiyatKaynak:p.k||null,guncel:p.t};n++}
  if(n){save();render();toast(n+' kalemin fiyatı güncellendi')}
}catch(_){}}
fiyatYukle();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')fiyatYukle()});
}
