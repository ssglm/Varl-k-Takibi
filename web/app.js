{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:0});
const tl=n=>n==null||!isFinite(n)?'–':fmt.format(n)+' TL';
const num=(n,d=1)=>Number(n).toLocaleString('tr-TR',{maximumFractionDigits:d});
const pct=n=>isFinite(n)?(n<0?'-%':'%')+num(Math.abs(n)):'–';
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
const S={kaynak:{},varlik:{},puan:{},islem:{},gider:{},ayar:null};
const got={kaynak:0,varlik:0,puan:0,ayar:0};

const BIR={TRY:'TL',USD:'$',EUR:'€',GBP:'£'};
let FIY={},KUR={};try{KUR=JSON.parse(localStorage.getItem('varlik-kur')||'{}')}catch(_){}
const kur=b=>!b||b==='TRY'?1:((FIY[b]&&FIY[b].f)||KUR[b]||0);
const sym=b=>BIR[b||'TRY']||b;
const fmtB=(x,b)=>!b||b==='TRY'?tl(x):num(x,2)+' '+sym(b);
const ham=v=>(v.adet!=null&&v.fiyat!=null)?v.adet*v.fiyat:(+v.deger||0);
const val=v=>ham(v)*kur(v.birim);
const items=k=>Object.values(S.varlik).filter(v=>!v.satis&&(!k||v.kaynak===k));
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
    return `<a class="src" draggable="false" data-s="${esc(s.id)}" href="#k-${esc(s.id)}"><span class="dot" style="background:${c}"></span><span><strong>${esc(s.ad)}</strong><br><span class="muted">${n?n+' kalem':'Boş, değer ekle'}${onlyK?' · kullanım':''}${s.not?' · '+esc(s.not):''}</span></span><span class="v">${tl(v)}<br><span class="muted">${onlyK&&!dahil()?'toplama girmez':pct(w)}</span></span><span class="pb"><i style="width:${w}%;background:${c}"></i></span></a>`}).join('')
    :`<div class="empty">Henüz kaynak yok. Midas, BES, banka hesabı, fiziki altın, arsa veya araba gibi her varlık yerini bir kaynak olarak ekle.</div>`;
  const a=ayar(),tv=items().filter(isTamp).reduce((s,v)=>s+val(v),0);
  if(a.aylikGider){const ay=tv/a.aylikGider,need=Math.max(0,a.tamponHedefAy*a.aylikGider-tv);
    $('#bufCard').innerHTML=`<h3 style="font-size:20px">Acil durum tamponu</h3><div class="big" style="margin-top:6px">${num(ay)} ay</div><div class="meter"><i style="width:${Math.min(100,ay/a.tamponHedefAy*100)}%"></i></div><div class="muted">${tl(tv)} · hedef ${a.tamponHedefAy} ay${need>0?', eksik '+tl(need):', hedef tamam'} · aylık gider ${tl(a.aylikGider)} (Plan'dan değiştir)</div>`}
  else $('#bufCard').innerHTML=`<h3 style="font-size:20px">Acil durum tamponu</h3><p class="muted">Aylık giderini Plan sekmesine girersen kaç aylık tamponun olduğunu burada görürsün.</p>`;
}

/* ---------- Kaynak ---------- */
function renderKaynak(){
  $('#kPie').innerHTML='';const s=S.kaynak[curK];if(!s){$('#kName').textContent='Kaynak bulunamadı';$('#itemTable').innerHTML='';return}
  const list=items(curK).sort((a,b)=>val(b)-val(a)),kt=list.reduce((a,v)=>a+val(v),0),T=total(),hk=hItems(curK).reduce((a,v)=>a+val(v),0);
  $('#kName').textContent=s.ad;$('#kSub').textContent=(s.not?s.not+' · ':'')+(hk?'Toplamın '+pct(T?hk/T*100:0)+'\'i':'Kullanım varlığı, toplama girmiyor');$('#kTotal').textContent=tl(kt);
  if(!list.length&&!Object.values(S.varlik).some(v=>v.satis&&v.kaynak===curK)){$('#itemTable').innerHTML=`<tbody><tr><td class="muted" style="padding:20px 0">Bu kaynakta henüz kalem yok. "Varlık ekle" ile değerini gir, ya da ekran görüntüsü yükle.</td></tr></tbody>`;return}
  const rowH=v=>{const d=val(v),kz=v.maliyet!=null?d-v.maliyet:null,kp=kz!=null&&v.maliyet>0?kz/v.maliyet*100:null,p=S.puan[(v.kod||'').toUpperCase()];
    const back=kz!=null&&kz<0?` · başabaş için %${num(-kz/d*100)}`:'',tx_=txOf(v.id).length>0;
    return `<tr data-id="${esc(v.id)}" style="cursor:pointer"><td><strong>${esc(v.ad)}</strong><br><span class="muted">${esc(v.tur||'')}${v.adet!=null&&v.fiyat!=null?' · '+num(v.adet,4)+' × '+num(v.fiyat,4)+(v.birim&&v.birim!=='TRY'?' '+sym(v.birim):''):(v.birim&&v.birim!=='TRY'?' · '+fmtB(+v.deger||0,v.birim):'')}${p?' · puan '+p.puan:''}${(()=>{if(!txOf(v.id).length)return '';const h=hesap(v.id),SB=v.birim&&v.birim!=='TRY'?' '+sym(v.birim):'';return h.adet?'<br>Net maliyet <strong style="color:var(--ink)">'+(h.netOrt>0?num(h.netOrt,2)+SB:'çıkarıldı')+'</strong> · ort. alış '+num(h.ort,2)+SB:''})()}${isTamp(v)?' · tampon':''}${isKul(v)?' · kullanım':''}${(v.etiketler||[]).length?' · '+esc(v.etiketler.join(', ')):''}</span></td><td class="n">${tl(d)}</td><td class="n">${pct(kt?d/kt*100:0)}</td><td class="n ${kz==null?'':kz>=0?'pos':'neg'}">${kz==null?'<span class="muted">maliyet yok</span>':(kz>=0?'+':'')+tl(kz)+'<br><span class="muted">'+(()=>{if(tx_){const h=hesap(v.id);if(h.adet&&h.mal>0){const ko=(d-h.mal)/h.mal*100;return (ko>=0?'+':'')+pct(ko)+' (net '+(kp!=null?(kp>=0?'+':'')+pct(kp):'maliyet çıktı')+')'}}return kp!=null?(kp>=0?'+':'')+pct(kp):''})()+back+'</span>'}</td></tr>`};
  const kapali=v=>val(v)<1e-6&&!(+v.adet>0)&&txOf(v.id).length>0;
  const acik=list.filter(v=>!kapali(v)),kap=list.filter(kapali);
  const TUR_AD={Hisse:'Borsa',Fon:'Fonlar',Altın:'Altın'};
  const g={};acik.forEach(v=>{const k=v.tur||'Diğer';(g[k]=g[k]||[]).push(v)});
  const gs=Object.entries(g).sort((x,y)=>y[1].reduce((a,v)=>a+val(v),0)-x[1].reduce((a,v)=>a+val(v),0));
  const GR={Hisse:'#14b8a6',Fon:'#7cc4ff',Altın:'#f5c542'},ekR=['#ff6b8a','#c6b3ff','#ff9a6b','#b6e36b','#a3a3a3'];
  const head=(key,ad,n,top,pay,kz,extra,renk)=>{const ac=acikG.has(curK+'|'+key);return `<tr class="grp" data-g="${esc(key)}" style="cursor:pointer"><td><span style="display:inline-block;width:1.1em">${ac?'▾':'▸'}</span>${renk?`<span class="dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${renk};margin-inline-end:6px"></span>`:''}<strong style="font-size:17px">${ad}</strong> <span class="muted">${n} kalem${extra||''}</span></td><td class="n"><strong>${top==null?'':tl(top)}</strong></td><td class="n">${pay==null?'':pct(pay)}</td><td class="n ${kz==null?'':kz>=0?'pos':'neg'}">${kz==null?'':(kz>=0?'+':'')+tl(kz)}</td></tr>`};
  let body='',dil=[];
  const satL=Object.values(S.varlik).filter(v=>v.satis&&v.kaynak===curK).sort((a,b)=>b.satis.tarih.localeCompare(a.satis.tarih));
  if(gs.length>1||kap.length||satL.length){gs.forEach(([k,vs],i)=>{const top=vs.reduce((a,v)=>a+val(v),0),m=vs.filter(v=>v.maliyet!=null),kz=m.length?m.reduce((a,v)=>a+val(v)-v.maliyet,0):null,renk=GR[k]||ekR[i%ekR.length];dil.push({ad:TUR_AD[k]||k,v:top,renk});body+=head(k,esc(TUR_AD[k]||k),vs.length,top,kt?top/kt*100:0,kz,'',renk)+(acikG.has(curK+'|'+k)?vs.map(rowH).join(''):'')});
    if(kap.length){const r=kap.reduce((a,v)=>{const h=hesap(v.id);return a+h.ger+h.tem},0);body+=head('__kap','Kapanmış pozisyonlar',kap.length,null,null,r,' · gerçekleşen kâr/zarar + temettü')+(acikG.has(curK+'|__kap')?kap.sort((a,b)=>String(a.ad).localeCompare(b.ad)).map(v=>{const h=hesap(v.id),z=h.ger+h.tem;return `<tr data-id="${esc(v.id)}" style="cursor:pointer"><td><strong>${esc(v.ad)}</strong><br><span class="muted">${esc(v.tur||'')} · ${txOf(v.id).length} işlem</span></td><td class="n muted">kapalı</td><td class="n"></td><td class="n ${z>=0?'pos':'neg'}">${(z>=0?'+':'')+tl(z)}</td></tr>`}).join(''):'')}
    if(satL.length){const ac=acikG.has(curK+'|__sat');body+=head('__sat','Satılanlar',satL.length,null,null,null,' · bilgi kartı ve gider geçmişi saklanıyor')+(ac?satL.map(v=>{const r=satSonuc(v);return `<tr data-id="${esc(v.id)}" style="cursor:pointer"><td><strong>${esc(v.ad)}</strong><br><span class="muted">${esc(v.tur||'')} · ${trTarih(v.satis.tarih)} tarihinde satıldı</span></td><td class="n">${tl(v.satis.tutar||0)}</td><td class="n"></td><td class="n ${r.net==null?'':r.net>=0?'pos':'neg'}">${r.net==null?'<span class="muted">alış fiyatı yok</span>':(r.net>=0?'+':'')+tl(r.net)}</td></tr>`}).join(''):'')}}
  else body=list.map(rowH).join('');
  $('#kPie').innerHTML=dil.length>1?pasta(dil,kt):'';
  $('#itemTable').innerHTML=`<thead><tr><th>Varlık</th><th class="n">Değer</th><th class="n">Pay</th><th class="n">Kâr/zarar</th></tr></thead><tbody>`+body+'</tbody>';
}
const acikG=new Set();
function pasta(d,T){const R=70,r=44,c=80;let a=-Math.PI/2,yol='';const pt=(ang,rr)=>(c+rr*Math.cos(ang)).toFixed(2)+' '+(c+rr*Math.sin(ang)).toFixed(2);
  d.filter(x=>x.v>0).forEach(x=>{const s=x.v/T*Math.PI*2,b=a+Math.min(s,Math.PI*2-1e-4),L=s>Math.PI?1:0;yol+=`<path d="M${pt(a,R)} A${R} ${R} 0 ${L} 1 ${pt(b,R)} L${pt(b,r)} A${r} ${r} 0 ${L} 0 ${pt(a,r)}Z" fill="${x.renk}" stroke="var(--bg,#fff)" stroke-width="2"/>`;a=b});
  return `<div class="card" style="display:flex;align-items:center;gap:18px;margin-top:14px;flex-wrap:wrap"><svg viewBox="0 0 160 160" width="150" height="150" role="img" aria-label="Dağılım">${yol}<text x="80" y="78" text-anchor="middle" font-size="11" fill="currentColor" opacity=".6">Toplam</text><text x="80" y="95" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">${tl(T).replace(' TL','')}</text></svg><div style="display:grid;gap:8px;flex:1;min-width:140px">${d.map(x=>`<div style="display:flex;align-items:center;gap:8px"><span style="width:12px;height:12px;border-radius:3px;background:${x.renk};flex:none"></span><span style="flex:1">${esc(x.ad)}</span><strong>${pct(T?x.v/T*100:0)}</strong></div>`).join('')}</div></div>`}
$('#itemTable').addEventListener('click',e=>{{const g=e.target.closest('tr[data-g]');if(g){const k=curK+'|'+g.dataset.g;acikG.has(k)?acikG.delete(k):acikG.add(k);renderKaynak();return}}const tr=e.target.closest('tr[data-id]');if(tr)openItem(tr.dataset.id)});

function openItem(id){
  editId=id;$('#iErr').hidden=true;const v=id?S.varlik[id]:{tur:'Hisse'};
  $('#dItemT').textContent=id?'Varlığı düzenle':'Varlık ekle';
  $('#iAd').value=v.ad||'';$('#iTur').value=v.tur||'Diğer';$('#iBirim').value=v.birim||'TRY';$('#iKod').value=v.kod||'';$('#iAdet').value=show(v.adet);$('#iFiyat').value=show(v.fiyat);$('#iDeger').value=v.adet!=null&&v.fiyat!=null?'':show(v.deger);$('#iMal').value=show(v.maliyet);$('#iEt').value=(v.etiketler||[]).join(', ');$('#iTampon').checked=!!v.tampon;$('#iKul').checked=!!v.kullanim;$('#iNot').value=v.not||'';
  $('#iDel').hidden=!id;$('#iTx').hidden=!id;if(id)$('#iTx').textContent=kartli(v)?'Bilgi kartı ve giderler':'İşlemler ('+txOf(id).length+')';$('#iDel').textContent='Sil';
  const tx=!!(id&&txOf(id).length);$('#iElle').hidden=tx;$('#iElle').open=!tx&&!!id&&(v.adet>0||v.deger>0);
  $('#iSave').textContent=id?'Kaydet':'Kaydet, işlemleri gir';
  itemKilit();$('#dItem').showModal();
}
/* Kod için otomatik fiyat: günlük fiyat listesi, yoksa aynı kodlu başka kalemin otomatik fiyatı */
function oto(kod){kod=(kod||'').trim().toUpperCase();if(!kod)return null;const p=FIY[kod];if(p&&p.f>0)return {f:p.f,t:p.t,k:p.k||null};
  const es=Object.values(S.varlik).find(v=>(v.kod||'').toUpperCase()===kod&&v.fiyat>0&&v.fiyatTarih);return es?{f:es.fiyat,t:es.fiyatTarih,k:es.fiyatKaynak||null}:null}
const kodBul=()=>{const k=$('#iKod').value.trim();if(k)return k;const a=$('#iAd').value.trim();return oto(a)?a:''};
function kilitle(el,on){el.readOnly=on;el.style.opacity=on?.55:'';el.tabIndex=on?-1:0}
function itemKilit(){const tx=!!(editId&&txOf(editId).length),kod=kodBul(),B=$('#iBirim').value,p=B==='TRY'?oto(kod):null;document.querySelectorAll('.bSym').forEach(e=>e.textContent=sym(B));
  if(p)$('#iFiyat').value=show(p.f);kilitle($('#iFiyat'),!!p);kilitle($('#iDeger'),!!p);
  const oz=$('#iOzet');
  if(tx){const h=hesap(editId),f=p?p.f:S.varlik[editId].fiyat;oz.innerHTML=`<strong>${num(h.adet,4)} adet</strong> · net maliyet ${h.netOrt>0?num(h.netOrt,4)+' '+sym(B):'çıkarıldı'} <span class="muted">(ortalama alış ${num(h.ort,4)})</span><br>${f!=null?'Değer '+(B==='TRY'?tl(h.adet*f):fmtB(h.adet*f,B)+' ≈ '+tl(h.adet*f*kur(B)))+(p?' <span class="muted">(fiyat '+num(p.f,4)+', '+p.t.split('-').reverse().join('.')+')</span>':''):''}<br><span class="muted">İşlem geçmişinden hesaplanıyor.</span>`;oz.hidden=false}
  else if(p){oz.innerHTML=`<span class="muted">Fiyat otomatik gelir: ${num(p.f,4)} TL (${p.t.split('-').reverse().join('.')})${$('#iKod').value.trim()?'':' · kod: '+esc(kod.toUpperCase())}</span>`;oz.hidden=false}
  else oz.hidden=true}
$('#iBirim').addEventListener('change',()=>{if($('#iFiyat').readOnly&&$('#iBirim').value!=='TRY')$('#iFiyat').value='';itemKilit()});
$('#iKod').addEventListener('input',()=>{if(!oto(kodBul())&&$('#iFiyat').readOnly)$('#iFiyat').value='';itemKilit()});
$('#iElle').addEventListener('toggle',()=>{if(!editId)$('#iSave').textContent=$('#iElle').open?'Kaydet':'Kaydet, işlemleri gir'});
$('#iAd').addEventListener('input',()=>{if(!$('#iKod').value.trim())itemKilit()});
$('#addItem').onclick=()=>openItem(null);
$('#iCancel').onclick=()=>$('#dItem').close();
async function itemKaydet(){
  const old=editId?S.varlik[editId]:{};const yeni=!editId,id=editId||uid(),tx=!!(editId&&txOf(editId).length),elle=!tx&&$('#iElle').open;
  const kod=kodBul().toUpperCase()||null;
  const B=$('#iBirim').value;const o={...old,id,kaynak:old.kaynak||curK,ad:$('#iAd').value.trim(),tur:$('#iTur').value,birim:B==='TRY'?null:B,kod,etiketler:$('#iEt').value.split(',').map(s=>s.trim()).filter(Boolean),tampon:$('#iTampon').checked,kullanim:$('#iKul').checked,not:$('#iNot').value.trim()||null,guncel:today()};
  const err=$('#iErr');err.hidden=true;
  if(!o.ad){err.textContent='Ad gir.';err.hidden=false;return}
  const p=B==='TRY'?oto(kod):null;
  if(B!=='TRY'&&old.fiyatTarih&&(old.birim||'TRY')!==B){o.fiyatTarih=null;o.fiyatKaynak=null}
  if(p){o.fiyat=p.f;o.fiyatTarih=p.t;o.fiyatKaynak=p.k}
  if(tx){S.varlik[id]={...S.varlik[id],birim:o.birim};const h=hesap(id);o.adet=+h.adet.toFixed(6);o.maliyet=+(h.adet?h.net:h.mal).toFixed(2);if(o.fiyat==null)o.fiyat=h.sonF;if(o.fiyat!=null)o.deger=o.adet*o.fiyat}
  else if(elle){o.adet=parse($('#iAdet').value);o.maliyet=parse($('#iMal').value);if(!p){o.fiyat=parse($('#iFiyat').value);o.fiyatTarih=null;o.fiyatKaynak=null}
    o.deger=o.adet!=null&&o.fiyat!=null?o.adet*o.fiyat:parse($('#iDeger').value);
    if(o.deger==null){err.textContent=o.adet==null?'Adet gir ya da Değer alanına toplam tutarı yaz.':'Birim fiyatı da gir.';err.hidden=false;err.scrollIntoView({block:'center'});return}}
  else{o.adet=old.adet??0;o.deger=o.fiyat!=null?o.adet*o.fiyat:(old.deger??0);if(o.maliyet==null&&!old.id)o.maliyet=null}
  if(await put('varlik/'+id,o)){$('#dItem').close();if(yeni&&!elle){location.hash='i-'+id;setTimeout(()=>openTx(null),150)}}
}
$('#fItem').addEventListener('submit',e=>{e.preventDefault();itemKaydet()});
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
function renderPuan(){document.querySelectorAll('#puanSirala [data-ps]').forEach(b=>{const on=b.dataset.ps===puanSira;b.style.background=on?'var(--ink)':'';b.style.color=on?'var(--bg)':''});{const o=Object.values(S.puan).find(p=>p.oto);$('#otoBilgi').textContent=o?'Son hesaplama '+o.tarih.split('-').reverse().join('.')+'. Her hafta son bilanço ve güncel fiyatla yeniden hesaplanır.':'Her hafta son bilanço ve güncel fiyatla yeniden hesaplanır.'}
  const ps=Object.values(S.puan),hs=hisseTop(),ps1=pfScore();
  $('#pfScore').textContent=ps1==null?'–':num(ps1,0)+' / 100';
  const own=k=>items().filter(v=>(v.kod||'').toUpperCase()===k).reduce((a,v)=>a+val(v),0);
  const lim=(ayar().kurallar.find(r=>r.tip==='tek')||{}).limit??20;
  const etiket=p=>{if(p.olcek==='altin')return null;const w=hs?own(p.kod)/hs*100:0,ok=w>0;
    if(ok&&w>lim)return {ad:'Ağırlık fazla',r:'var(--red)',s:1,a:`Portföydeki payı %${num(w,1)}, sınır %${num(lim)}.`};
    if(ok&&p.puan<50)return {ad:'Gözden geçir',r:'var(--red)',s:2,a:`Puanı 50'nin altında, payı %${num(w,1)}.`};
    if(ok&&p.puan<60&&w>=10)return {ad:'Ağırlık fazla',r:'var(--red)',s:1,a:`Puanı ${p.puan} ama payı %${num(w,1)}.`};
    if(ok&&p.puan>=70&&w<5)return {ad:'Takviye adayı',r:'var(--em)',s:3,a:`Puanı yüksek, payı sadece %${num(w,1)}.`};
    if(!ok&&p.puan>=70)return {ad:'Güçlü, portföyde yok',r:'var(--em)',s:4,a:''};
    if(ok)return {ad:'Dengede',r:'var(--mut,#888)',s:5,a:''};return null};
  const row=p=>{const o=own(p.kod),ch=p.onceki!=null?p.puan-p.onceki:null,d=p.detay||{},et=etiket(p);
    return `<div class="card"><div class="row" style="justify-content:space-between"><div><strong style="font-size:20px">${esc(p.kod)}</strong> <span class="muted">${esc(p.ad||'')}</span><br><span class="muted">${p.donem?'Bilanço '+esc(p.donem)+' · ':''}${p.tarih?esc(p.tarih.split('-').reverse().join('.')):''}${o?' · portföyde '+(hs&&p.olcek!=='altin'?pct(o/hs*100)+' (hisseler içinde)':tl(o)):''}</span></div><div style="text-align:end"><span class="big">${p.puan}</span>${ch?`<br><span class="${ch>0?'pos':'neg'}">${ch>0?'+':''}${ch} önceki ${p.onceki}</span>`:''}</div></div>
    ${et?`<div style="margin-top:6px"><span style="display:inline-block;padding:2px 10px;border-radius:999px;border:2px solid ${et.r};color:${et.r};font-weight:700;font-size:14px">${et.ad}</span> <span class="muted" style="font-size:14px">${et.a}</span></div>`:''}
    ${p.kilit?`<div class="muted" style="margin-top:6px;font-size:14px">🔒 Kilitli${p.otoPuan!=null?' · otomatik puan '+p.otoPuan+(p.otoDonem?' ('+esc(p.otoDonem)+')':''):''}</div>`:''}
    ${(p.uyari||[]).length?`<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--pk);color:var(--pki);font-size:14px"><strong>Dikkat:</strong> ${p.uyari.map(esc).join(' · ')}</div>`:''}
    <div class="sbar"><i style="width:${p.puan}%;background:${p.puan>=70?'var(--em)':p.puan>=50?'#e0a800':'var(--red)'}"></i></div>
    ${d.karlilik!=null?`<div class="muted" style="margin-top:6px">${p.olcek==='altin'?`Prim ${d.karlilik}/40 · reel getiri ${d.buyume}/20 · maliyet ${d.borc}/20 · çeşitlendirme ${d.degerleme}/20`:`Kârlılık ${d.karlilik}/30 · büyüme ${d.buyume}/25 · borç ${d.borc}/25 · değerleme ${d.degerleme}/20`}</div>`:''}
    ${p.not?`<div style="margin-top:6px">${p.oto?'<span class="muted">Otomatik: </span>':''}${esc(p.not)}</div>`:''}
    ${p.yorum?`<div class="muted" style="margin-top:6px;font-size:14px">Claude'un notu${p.yorumTarih?' ('+esc(p.yorumTarih.split('-').reverse().join('.'))+')':''}: ${esc(p.yorum)}</div>`:''}
    ${(p.kaynaklar||[]).filter(u=>/^https:\/\//.test(u)).slice(0,3).map((u,i)=>`<a class="muted" href="${esc(u)}" target="_blank" rel="noopener">kaynak ${i+1}</a>`).join(' · ')}
    <div class="row" style="margin-top:6px"><button class="ghost" data-r="${esc(p.kod)}">Düzenle</button></div></div>`};
  const hl=ps.filter(p=>p.olcek!=='altin').sort((a,b)=>puanSira==='etiket'?((etiket(a)?.s??9)-(etiket(b)?.s??9))||b.puan-a.puan:b.puan-a.puan),al=ps.filter(p=>p.olcek==='altin');
  $('#scoreList').innerHTML=(hl.length?hl.map(row).join(''):'<div class="empty">Puan listesi boş.</div>')+(al.length?`<h3 style="font-size:22px;margin-top:22px">Altın (ayrı ölçek)</h3><p class="muted">Bilançosu olmadığı için hisselerle birebir kıyaslanmaz.</p>`+al.map(row).join(''):'');
}
let puanSira='puan';
$('#puanSirala').addEventListener('click',e=>{const b=e.target.closest('[data-ps]');if(!b)return;puanSira=b.dataset.ps;renderPuan()});
$('#scoreList').addEventListener('click',e=>{const r=e.target.closest('[data-r]');if(r)openScore(r.dataset.r)});
let editScore=null;
function openScore(kod){editScore=kod;const p=kod?S.puan[kod]:{olcek:'hisse'};$('#dScoreT').textContent=kod?'Puanı düzenle':'Hisse ekle';
  $('#pcKod').value=p.kod||'';$('#pcKod').disabled=!!kod;$('#pcAd').value=p.ad||'';$('#pcPuan').value=p.puan??'';$('#pcDonem').value=p.donem||'';$('#pcOlcek').value=p.olcek||'hisse';$('#pcNot').value=p.not||'';$('#pcKilit').checked=!!p.kilit;
  $('#pcDel').hidden=!kod;$('#pcDel').textContent='Listeden çıkar';$('#dScore').showModal()}
$('#addScore').onclick=()=>openScore(null);
$('#puanGun').onclick=async()=>{const b=$('#puanGun');b.disabled=true;b.textContent='Yükleniyor…';
  try{const r=await fetch('puanlar.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;const J=await r.json(),P=J.puanlar||{};let n=0,yeni=0;
    const hedef=new Set(Object.values(S.puan).filter(p=>p.olcek!=='altin').map(p=>p.kod));
    items().filter(v=>v.tur==='Hisse'&&v.kod&&P[v.kod.toUpperCase()]).forEach(v=>hedef.add(v.kod.toUpperCase()));
    for(const kod of hedef){const q=P[kod];if(!q)continue;const old=S.puan[kod]||{};if(!old.kod)yeni++;
      if(old.kilit){apply('puan',kod,{...old,otoPuan:q.p,otoDonem:q.donem,otoNot:q.not,uyari:q.uyari||[],otoTarih:J.guncel});n++;continue}
      const o={...old,kod,olcek:'hisse',puan:q.p,donem:q.donem,detay:q.d,not:q.not,uyari:q.uyari||[],oto:true,tarih:J.guncel};
      if(!old.oto&&old.not){o.yorum=old.not;o.yorumTarih=old.tarih||null}
      if(old.puan!=null&&old.puan!==q.p){o.onceki=old.puan;o.oncekiDonem=old.donem??null}
      apply('puan',kod,o);n++}
    save();render();toast(n+' hissenin puanı güncellendi'+(yeni?' ('+yeni+' yeni)':''));
  }catch(_){toast('Otomatik puanlar henüz hazır değil, biraz sonra tekrar dene')}
  b.disabled=false;b.textContent='Puanları güncelle'};$('#pcCancel').onclick=()=>$('#dScore').close();
$('#fScore').addEventListener('submit',async e=>{e.preventDefault();const kod=(editScore||$('#pcKod').value.trim().toUpperCase()),n=Math.round(parse($('#pcPuan').value));
  if(!/^[A-Z0-9.]{2,12}$/.test(kod)){toast('Geçerli bir kod gir');return}if(!(n>=0&&n<=100)){toast('Puan 0 ile 100 arasında olmalı');return}
  const old=S.puan[kod]||{};const o={...old,kod,ad:$('#pcAd').value.trim()||null,puan:n,olcek:$('#pcOlcek').value,donem:$('#pcDonem').value.trim()||null,not:$('#pcNot').value.trim()||null,tarih:today(),kilit:$('#pcKilit').checked};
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
let planAcik=false;
/* Emeklilik hesabı */
const emekKalem=v=>inv(v)||/arsa|tarla|bağ|bahçe/i.test(v.ad||'');
function emekHesap(e){
  const usd=kur('USD');if(!usd)return null;
  const its=items().filter(emekKalem),W=its.reduce((s_,v)=>s_+val(v),0),arsa=its.filter(v=>v.tur==='Gayrimenkul'||/arsa|tarla/i.test(v.ad||'')).reduce((s_,v)=>s_+val(v),0);
  const yas=e.yas,ey=e.emekYas,g=e.giderUsd||1500,r=Math.pow(1+(e.getiri||0)/100,1/12)-1,r2=Math.pow(1+(e.getiri2??3)/100,1/12)-1,tas=(ayar().aylikTasarruf||0)/usd;
  if(!(yas>0)||!(ey>=yas))return {W,arsa,usd,eksik:true};
  const ayBas=Math.round((ey-yas)*12),HR=(e.harc||[]).filter(x=>x.tutar>0).map(x=>({k:Math.max(0,Math.round(((x.yas??ey)-yas)*12)),v:x.tutar/usd})),hk=k=>HR.filter(x=>x.k===k).reduce((s_,x)=>s_+x.v,0),hTop=HR.reduce((s_,x)=>s_+x.v,0);
  const sim=ekle=>{let w=W/usd;for(let m=0;m<ayBas;m++){w-=hk(m);w=w*(1+r)+(ekle?tas:0)}w-=hk(ayBas);const basta=w;let m=0;const sgk=(e.sgkMaas||0)/usd,sy=e.sgkYas??ey,lim=Math.max(0,Math.round(((e.sonYas||100)-ey)*12));while(w>0&&m<lim){if(m)w-=hk(ayBas+m);if(w<=0)break;w=w*(1+r2)-g+(ey+m/12>=sy?sgk:0);m++}return {basta,ay:m,son:m>=lim&&w>0,kalan:w}};
  return {W,arsa,usd,g,a:sim(false),b:tas>0?sim(true):null,tas,sgk:(e.sgkMaas||0)/usd,hTop};
}
function emekYaz(){const a=ayar(),e={giderUsd:1500,getiri:0,getiri2:3,sonYas:100,...(a.emek||{})},R=emekHesap(e),o=$('#emekOut');if(!o)return;
  if(!R){o.innerHTML='<p class="muted">Dolar kuru henüz yüklenmedi.</p>';return}
  if(R.eksik){o.innerHTML='<p style="font-weight:700">Şimdiki yaşını ve emekli olmak istediğin yaşı gir.</p>';return}
  const u=R.usd,S1=R.b||R.a,yil=e.emekYas-e.yas,tasTL=ayar().aylikTasarruf||0,birTL=R.b?tasTL*Math.round(yil*12):0,harTL=R.hTop*u,bastaTL=S1.basta*u,getTL=bastaTL-(R.W+birTL-harTL);
  const sure=ay=>{const yl=Math.floor(ay/12),m=ay%12;return [yl?yl+' yıl':'',m?m+' ay':''].filter(Boolean).join(' ')||'0 ay'};
  const satir=(l,v,isaret,kalin)=>`<div class="row" style="justify-content:space-between;padding:6px 0;${kalin?'border-top:2px solid var(--line);font-weight:700':''}"><span>${isaret?`<span style="display:inline-block;width:1.2em">${isaret}</span>`:''}${l}</span><span>${tl(v)}</span></div>`;
  let ana,alt;
  if(S1.basta<=0){const ay=Math.max(1,Math.round(yil*12)),ek=-bastaTL/ay;ana='Bu planla para emekliliğe yetmiyor';alt=`Emekli olduğunda ${tl(-bastaTL)} eksiğin oluyor. Bunu kapatmak için ayda yaklaşık <strong>${tl(ek)}</strong> daha biriktirmen gerekir.`}
  else if(S1.son){const sy_=e.sonYas||100;ana=`Paran ${sy_} yaşına kadar yetiyor`;alt=`Emeklilikte ayda ${num(R.g,0)} $ (≈ ${tl(R.g*u)}) harcasan da ${sy_} yaşında elinde <strong>${tl(S1.kalan*u)}</strong> (≈ ${num(S1.kalan,0)} $) kalıyor.`}
  else{ana=`Paran ${Math.floor(e.emekYas+S1.ay/12)} yaşına kadar yeter`;alt=`Emekli olduktan sonra ${sure(S1.ay)} boyunca ayda ${num(R.g,0)} $ (≈ ${tl(R.g*u)}) harcayabilirsin.`}
  let h=`<div class="big" style="font-size:26px">${ana}</div><p style="margin:6px 0 0">${alt}</p>
  <h4 style="font-size:16px;margin:16px 0 4px">Emekli olduğunda elinde ne olur <span class="muted" style="font-weight:400">(bugünkü parayla)</span></h4>
  ${satir('Bugünkü birikimin',R.W)}${R.b?satir(`${num(yil,0)} yıl boyunca ayda ${tl(tasTL)} birikim`,birTL,'+'):''}${Math.abs(getTL)>1?satir('Getiri',getTL,getTL>=0?'+':'−'):''}${harTL?satir('Büyük harcamalar',harTL,'−'):''}${satir('Emekli olduğunda',bastaTL,'=',true)}
  <h4 style="font-size:16px;margin:16px 0 4px">Emeklilikte her ay</h4>
  ${satir(`Harcama (${num(R.g,0)} $)`,R.g*u,'−')}${R.sgk?satir(`SGK maaşı (${num(e.sgkYas??e.emekYas,0)} yaşından itibaren)`,R.sgk*u,'+'):''}<p class="muted" style="margin:4px 0 0">Kalan para yılda %${num(e.getiri2??3,1)} büyümeye devam eder.</p>
  <details style="margin-top:12px"><summary class="muted" style="cursor:pointer">Varsayımlar</summary><ul class="muted" style="margin:6px 0 0;padding-inline-start:18px;font-size:14px">
   <li>Tüm tutarlar bugünkü dolar kuruyla (${num(u,2)} TL) çevrildi; paranın dolar karşılığını koruduğu kabul edildi.</li>
   <li>Hesaba giren birikim: ev ve araba hariç tüm yatırımlar${R.arsa?', arsa/gayrimenkul ('+tl(R.arsa)+') dahil':''}.</li>
   <li>Emekliliğe kadar yıllık getiri %${num(e.getiri||0,1)}, emeklilikten sonra %${num(e.getiri2??3,1)} (dolar bazında).</li>
   ${R.b?'':'<li>Plan\'da aylık birikim girilmediği için emekliliğe kadar birikim eklenmedi.</li>'}
   <li>Kira ve BES maaşı gibi gelirler hesaba katılmadı.</li></ul></details>`;
  o.innerHTML=h}
function renderEmek(){const c=$('#emekCard');if(!c)return;const a=ayar(),e={giderUsd:1500,getiri:0,getiri2:3,sonYas:100,...(a.emek||{})};
  if(!c.dataset.on){c.dataset.on=1;
    const ST='min-height:44px;border-radius:10px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px;width:100%';const inp=(id,l,v,ph)=>`<label style="display:grid;gap:4px" class="muted">${l}<input id="${id}" inputmode="decimal" value="${esc(show(v))}" placeholder="${ph||''}" style="${ST}"></label>`;
    c.innerHTML=`<h3 style="font-size:20px">Emeklilik</h3><div class="g2" style="margin-top:8px">${inp('eYas','Şimdiki yaşın',e.yas)}${inp('eEmek','Emekli olmak istediğin yaş',e.emekYas)}</div><div class="g2" style="margin-top:10px">${inp('eGid','Emeklilikte aylık gider ($)',e.giderUsd)}${inp('eSon','Kaç yaşına kadar hesaplansın',e.sonYas)}</div><div class="g2" style="margin-top:10px">${inp('eSgk','SGK emekli maaşı, aylık (TL)',e.sgkMaas,'Bugünkü değeriyle')}${inp('eSgkY','SGK maaşı kaç yaşında başlar',e.sgkYas)}</div>
    <h4 style="font-size:17px;margin:16px 0 4px">Emeklilikten önce yapılacak büyük harcamalar</h4><p class="muted" style="margin:0 0 6px;font-size:13px">Ev, araba gibi. Yaşı boş bırakırsan emekli olurken yapılmış sayılır.</p><div id="eHarc">${(e.harc||[]).map((x,i)=>`<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr) 52px 32px;gap:6px;margin-top:6px"><input data-ha="${i}" value="${esc(x.ad||'')}" placeholder="Villa" aria-label="Harcama adı" style="${ST}"><input data-ht="${i}" inputmode="decimal" value="${esc(show(x.tutar))}" placeholder="Tutar TL" aria-label="Tutar TL" style="${ST}"><input data-hy="${i}" inputmode="decimal" value="${esc(show(x.yas))}" placeholder="Yaş" aria-label="Yaş" style="${ST}"><button type="button" class="ghost" data-hx="${i}" aria-label="Sil" style="color:var(--red);padding:0">✕</button></div>`).join('')}</div><button type="button" class="sec" id="eHAdd" style="margin-top:8px">Harcama ekle</button><div class="g2" style="margin-top:10px">${inp('eGet','Emekliliğe kadar yıllık getiri, $ (%)',e.getiri)}${inp('eGet2','Emeklilikte yıllık getiri, $ (%)',e.getiri2)}</div><div id="emekOut" style="margin-top:14px"></div>`;
    const oku=()=>({yas:parse($('#eYas').value),emekYas:parse($('#eEmek').value),giderUsd:parse($('#eGid').value)??1500,getiri:parse($('#eGet').value)??0,getiri2:parse($('#eGet2').value)??3,sonYas:parse($('#eSon').value)??100,sgkMaas:parse($('#eSgk').value),sgkYas:parse($('#eSgkY').value),harc:[...c.querySelectorAll('[data-ha]')].map(i=>({ad:i.value.trim(),tutar:parse(c.querySelector(`[data-ht="${i.dataset.ha}"]`).value),yas:parse(c.querySelector(`[data-hy="${i.dataset.ha}"]`).value)}))});
    c.querySelectorAll('input').forEach(i=>{i.addEventListener('input',()=>{S.ayar={...ayar(),emek:oku()};emekYaz()});i.addEventListener('change',()=>saveAyar({emek:oku()}))});
    const yeniden=em=>{c.dataset.on='';S.ayar={...ayar(),emek:em};save();renderEmek()};
    $('#eHAdd').onclick=()=>{const em=oku();em.harc=[...em.harc,{ad:'',tutar:null,yas:null}];yeniden(em);const l=c.querySelectorAll('[data-ha]');l[l.length-1]?.focus()};
    c.querySelectorAll('[data-hx]').forEach(b=>b.onclick=()=>{const em=oku();em.harc.splice(+b.dataset.hx,1);yeniden(em)})}
  emekYaz()}
function renderPlan(){renderEmek();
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
  <details id="planDet"${planAcik?' open':''} style="margin-top:8px"><summary style="cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center">Dağılım ve ay ay tablo</summary>${ent.map(([k,v])=>`<div style="margin-top:10px"><div class="row" style="justify-content:space-between"><span>${esc(k)}</span><strong>${tl(v)}</strong></div><div class="sbar"><i style="width:${v/tot*100}%"></i></div></div>`).join('')}
  <div class="scroll" style="margin-top:14px"><table><thead><tr><th>Ay</th><th class="n">Tampona</th><th class="n">Yatırıma</th></tr></thead><tbody>${months.map(r=>`<tr><td>${r.m}</td><td class="n">${tl(r.t)}</td><td class="n">${tl(r.rest)}</td></tr>`).join('')}</tbody></table></div></details>`;
  $('#planDet').addEventListener('toggle',e=>planAcik=e.target.open);
}

/* ---------- Alerts ---------- */
function renderAlerts(){
  const a=ayar(),list=[];
  a.kurallar.forEach(r=>{const s=ruleState(r);if(s&&s.oran>r.limit)list.push(`<div class="al"><b>!</b><span>${esc(r.ad)}: ${pct(s.oran)}, sınır %${num(r.limit)}. <a href="#kurallar">Kurallar</a></span></div>`)});
  if(a.aylikGider){const tv=items().filter(isTamp).reduce((s,v)=>s+val(v),0),ay=tv/a.aylikGider;if(ay<a.tamponHedefAy)list.push(`<div class="al"><b>!</b><span>Tampon ${num(ay)} ay, hedef ${a.tamponHedefAy} ay.</span></div>`)}
  uyarilar().forEach(u=>list.push(`<div class="al"><b>!</b><span>${u}</span></div>`));
  const oz=!route||route==='ozet';$('#alerts').hidden=!list.length||!oz;$('#alertList').innerHTML=list.join('');
}

/* ---------- Router ---------- */
function render(){renderHero();$('#hero').hidden=!(!route||route==='ozet');renderAlerts();
  document.querySelectorAll('.view').forEach(v=>v.hidden=true);
  const r=route.startsWith('k-')?'kaynak':route.startsWith('i-')?'islem':route;($('#v-'+r)||$('#v-ozet')).hidden=false;
  document.querySelectorAll('#tabs a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+(r==='kaynak'||r==='islem'?'ozet':r))&&a.setAttribute('aria-current','page'));
  if(r==='kaynak'){curK=route.slice(2);renderKaynak()}else if(r==='islem'){curI=route.slice(2);renderIslem()}else if(r==='performans')renderPerf();else if(r==='puanlar')renderPuan();else if(r==='kurallar')renderKural();else if(r==='plan')renderPlan();else renderOzet();
}
function go(){route=location.hash.slice(1)||'ozet';render();}
addEventListener('hashchange',()=>{go();scrollTo(0,0)});
$('#kulDahil').onchange=e=>saveAyar({kullanimDahil:e.target.checked});
$('#byK').onclick=()=>{byT=false;$('#byK').setAttribute('aria-pressed','true');$('#byT').setAttribute('aria-pressed','false');renderHero()};
$('#byT').onclick=()=>{byT=true;$('#byT').setAttribute('aria-pressed','true');$('#byK').setAttribute('aria-pressed','false');renderHero()};


/* ---------- Ayarlar: dışa/içe aktar, çıkış ---------- */
$('#outBtn').onclick=async()=>{const all=[];Object.entries({kaynak:S.kaynak,varlik:S.varlik,puan:S.puan,islem:S.islem,gider:S.gider}).forEach(([k,m])=>Object.values(m).forEach(v=>all.push({koleksiyon:k,id:k==='puan'?v.kod:v.id,veri:v})));if(S.ayar)all.push({koleksiyon:'ayar',id:'genel',veri:S.ayar});
  const blob=new Blob([JSON.stringify(all,null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='varlik-yedek-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
function checkImport(txt,name){const note=$('#inNote');let rows;
  let t=String(txt).replace(/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB]/g,'"').replace(/[\u2018\u2019\u201A\u2032]/g,"'").replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').replace(/\u00A0/g,' ').trim();
  const i0=t.indexOf('['),i1=t.lastIndexOf(']');if(i0>=0&&i1>i0&&!t.startsWith('{'))t=t.slice(i0,i1+1);
  try{rows=JSON.parse(t)}catch(err){note.className='neg';note.textContent='Metin okunamadı ('+t.length+' karakter'+(t.length<9000?', eksik kopyalanmış olabilir':'')+'). '+(err.message||'');return}
  if(rows&&!Array.isArray(rows)&&rows.kaynak){const a=[];['kaynak','varlik','puan','islem','gider'].forEach(k=>Object.entries(rows[k]||{}).forEach(([id,v])=>a.push({koleksiyon:k,id,veri:v})));if(rows.ayar)a.push({koleksiyon:'ayar',id:'genel',veri:rows.ayar});rows=a}
  if(!Array.isArray(rows)||!rows.length||!rows.every(r=>r&&['kaynak','varlik','puan','islem','gider','ayar'].includes(r.koleksiyon)&&r.id!=null&&r.veri&&typeof r.veri==='object')){note.textContent='Bu dosya bir varlık yedeği değil.';note.className='neg';return}
  window._imp=rows;note.className='pos';note.textContent=(name?name+': ':'')+rows.length+' kayıt bulundu. Aynı kayıtların üzerine yazılır. Onaylamak için "İçeri al"a bas.';$('#inGo').hidden=false;$('#inGo').scrollIntoView({block:'center'})}
$('#inFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('#inNote').className='';$('#inNote').textContent='Okunuyor…';
  try{checkImport(await f.text(),f.name)}catch(_){try{const t=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsText(f)});checkImport(t,f.name)}catch(__){$('#inNote').className='neg';$('#inNote').textContent='Dosya okunamadı.'}}});
$('#inPaste').onclick=()=>checkImport($('#inText').value,'');
$('#inGo').onclick=async()=>{const rows=window._imp;if(!rows)return;
  rows.forEach(r=>apply(r.koleksiyon,String(r.id),r.veri));syncAll();save();
  window._imp=null;$('#inGo').hidden=true;$('#inText').value='';$('#inNote').className='pos';$('#inNote').textContent=rows.length+' kayıt içeri alındı.';render();toast(rows.length+' kayıt içeri alındı')};

/* ---------- İşlem defteri ---------- */
let curI=null,editTx=null,ENF=null,GEC=null;
const TIPLER={alis:'Alış',satis:'Satış',temettu:'Temettü',bedelsiz:'Bedelsiz',bedelli:'Bedelli'};
const txOf=id=>Object.values(S.islem).filter(t=>t.varlik===id).sort((a,b)=>a.tarih.localeCompare(b.tarih)||String(a.id).localeCompare(String(b.id)));
function kurT(b,t){if(!b||b==='TRY')return 1;const p=fiyatTarihte(GEC?.seri?.[b],t);return p||kur(b)}
function hesap(id){
  const v=S.varlik[id]||{},b=v.birim||'TRY';let adet=0,mal=0,malB=0,ger=0,tem=0,sonF=null,netB=0;const akis=[],list=txOf(id);
  for(const t of list){const a=+t.adet||0,f=+t.fiyat||0,k=+t.komisyon||0,q=kurT(b,t.tarih);
    if(t.tip==='alis'){netB+=a*f+k;adet+=a;malB+=a*f+k;mal+=(a*f+k)*q;akis.push({t:t.tarih,v:(a*f+k)*q});sonF=f}
    else if(t.tip==='bedelli'){const n=adet*a/100;netB+=n*f+k;adet+=n;malB+=n*f+k;mal+=(n*f+k)*q;akis.push({t:t.tarih,v:(n*f+k)*q})}
    else if(t.tip==='bedelsiz'){adet+=adet*a/100}
    else if(t.tip==='satis'){const oT=adet?mal/adet:0,oB=adet?malB/adet:0,n=Math.min(a,adet);netB-=n*f-k;ger+=(n*f-k)*q-oT*n;mal-=oT*n;malB-=oB*n;adet-=n;akis.push({t:t.tarih,v:-(n*f-k)*q});sonF=f}
    else if(t.tip==='temettu'){netB-=f;tem+=f*q;akis.push({t:t.tarih,v:-f*q})}}
  if(adet<1e-9){adet=0;mal=0;malB=0}
  const net=akis.reduce((s_,x)=>s_+x.v,0);
  return {adet,mal,ort:adet?malB/adet:0,ger,tem,akis,n:list.length,sonF,b,net,netOrt:adet?netB/adet:null};
}
function syncTx(id){const v=S.varlik[id];if(!v)return;const h=hesap(id);if(!h.n)return;
  const fiyat=v.fiyat??h.sonF;S.varlik[id]={...v,adet:+h.adet.toFixed(6),maliyet:+(h.adet?h.net:h.mal).toFixed(2),fiyat,deger:fiyat!=null?h.adet*fiyat:v.deger}}
function syncAll(){Object.keys(S.varlik).forEach(syncTx)}

/* Enflasyon ve karşılaştırma serileri */
function endeks(rates){if(!rates)return null;const ks=Object.keys(rates).sort(),idx={};let l=100;const prev=m=>{let[y,mo]=m.split('-').map(Number);mo--;if(!mo){mo=12;y--}return y+'-'+String(mo).padStart(2,'0')};
  idx[prev(ks[0])]=100;for(const k of ks){l*=1+rates[k]/100;idx[k]=l}return {idx,ilk:prev(ks[0]),son:ks[ks.length-1],prev}}
function seviye(E,tarih){if(!E)return null;const m=tarih.slice(0,7),p=E.prev(m);if(p<E.ilk)return null;if(p>E.son)return E.idx[E.son];return E.idx[p]}
function fiyatTarihte(sr,tarih){if(!sr)return null;const T=sr.t;let lo=0,hi=T.length-1,r=-1;while(lo<=hi){const mid=(lo+hi)>>1;if(T[mid]<=tarih){r=mid;lo=mid+1}else hi=mid-1}return r<0?null:sr.f[r]}
function simule(akis,fiyatFn,sonFiyat){if(!akis.length||!sonFiyat)return null;let u=0;for(const a of akis){const p=fiyatFn(a.t);if(!p)return null;u+=a.v/p}return u*sonFiyat}
function xirr(akis,son){const now=new Date(),fl=akis.map(a=>({d:new Date(a.t+'T12:00:00'),v:-a.v}));fl.push({d:now,v:son});
  const npv=r=>fl.reduce((s,f)=>s+f.v/Math.pow(1+r,(f.d-fl[0].d)/31557600000),0);let lo=-0.99,hi=20;if(npv(lo)*npv(hi)>0)return null;
  for(let i=0;i<100;i++){const m=(lo+hi)/2;if(npv(lo)*npv(m)<=0)hi=m;else lo=m}return (lo+hi)/2}
function karsilastir(akis,son){
  const E1=endeks(ENF?.tuik),E2=endeks(ENF?.enag),sr=GEC?.seri||{};
  const out=[{ad:'Senin yatırımın',v:son,sen:1}];
  const add=(ad,fn,sonF,not)=>{const v=simule(akis,fn,sonF);out.push({ad,v,not})};
  add('Enflasyon (TÜİK)',t=>seviye(E1,t),E1&&E1.idx[E1.son],'paranın değerini koruması için');
  add('Enflasyon (ENAG)',t=>seviye(E2,t),E2&&E2.idx[E2.son],E2?'':'');
  [['USD','Dolar'],['GRAM','Gram altın'],['XU100','BIST 100'],['TUPRS','TUPRS']].forEach(([k,ad])=>{const s_=sr[k];add(ad,t=>fiyatTarihte(s_,t),s_&&s_.f[s_.f.length-1])});
  return out;
}
function kartlar(akis,son,baslik){
  if(!akis.length)return '<p class="muted">Karşılaştırma için en az bir alış işlemi gerekli.</p>';
  if(!ENF||!GEC)return '<p class="muted">Enflasyon ve piyasa verileri yükleniyor…</p>';
  const rows=karsilastir(akis,son),max=Math.max(...rows.map(r=>r.v||0)),x=xirr(akis,son),tu=rows[1].v,en=rows[2].v;
  const yat=akis.filter(a=>a.v>0).reduce((s,a)=>s+a.v,0),cek=-akis.filter(a=>a.v<0).reduce((s,a)=>s+a.v,0);
  const ilk=akis[0].t,enagYok=ilk<'2020-09';
  return `<div class="g2" style="margin-top:8px"><div><div class="muted">Yatırılan</div><div class="big" style="font-size:22px">${tl(yat)}</div></div><div><div class="muted">Bugünkü değer</div><div class="big" style="font-size:22px">${tl(son)}</div>${cek?'<div class="muted">ayrıca satış ve temettüyle '+tl(cek)+' çekildi</div>':''}</div></div>
  <div class="g2" style="margin-top:10px"><div><div class="muted">Yıllık getiri</div><div class="big ${x>=0?'pos':'neg'}" style="font-size:22px">${x==null?'–':(x>=0?'+':'')+pct(x*100)}</div></div>
  <div><div class="muted">Enflasyona göre</div><div style="font-weight:800">TÜİK: <span class="${tu&&son>=tu?'pos':'neg'}">${tu?(son>=tu?'+':'')+pct((son/tu-1)*100):'–'}</span><br>ENAG: <span class="${en&&son>=en?'pos':'neg'}">${en&&!enagYok?(son>=en?'+':'')+pct((son/en-1)*100):'–'}</span></div></div></div>
  <h3 style="font-size:18px;margin-top:16px">${esc(baslik)}</h3>
  ${rows.map(r=>`<div style="margin-top:8px"><div class="row" style="justify-content:space-between"><span${r.sen?' style="font-weight:800"':''}>${esc(r.ad)}</span><strong>${r.v==null||(r.ad.includes('ENAG')&&enagYok)?'veri yok':tl(r.v)}</strong></div><div class="sbar"><i style="width:${r.v&&max?Math.max(1,r.v/max*100):0}%;background:${r.sen?'var(--em)':'var(--mute)'}"></i></div></div>`).join('')}
  <p class="muted" style="margin-top:10px">Aynı tarihlerde aynı paraları bunlara koysaydın ve satış, temettü tarihlerinde aynı tutarları çekseydin bugün ne ederdi. Enflasyon ${ENF.son.split('-').reverse().join('.')} verisine kadar${enagYok?'; ENAG serisi Eylül 2020\'de başlıyor':''}. Getiri vergisi ve kur farkı ayrıca hesaplanmadı.</p>`;
}

/* İşlem görünümü */
function renderIslem(){renderKart();
  const v=S.varlik[curI];if(!v){$('#iName').textContent='Kalem bulunamadı';$('#txList').innerHTML='';$('#txPerf').innerHTML='';return}
  const h=hesap(curI),d=val(v);
  $('#iBack').href='#k-'+v.kaynak;$('#iBack').textContent='‹ '+(S.kaynak[v.kaynak]?.ad||'Kaynak');
  $('#iName').textContent=v.ad;$('#iSub').textContent=(v.kod?v.kod+' · ':'')+(v.birim&&v.birim!=='TRY'?sym(v.birim)+' · ':'')+(v.fiyat!=null?'fiyat '+num(v.fiyat,4)+(v.birim&&v.birim!=='TRY'?' '+sym(v.birim):'')+(v.fiyatTarih?' ('+v.fiyatTarih.split('-').reverse().join('.')+')':''):(v.deger?'değer '+tl(val(v)):'fiyat yok'));
  const SB=v.birim&&v.birim!=='TRY'?' '+sym(v.birim):'',top=d-h.net,acikKZ=h.adet?d-h.mal:0,gecmis=top-acikKZ;
  $('#txSum').innerHTML=h.n?`<div class="g2"><div><div class="muted">Elde</div><div class="big" style="font-size:22px">${num(h.adet,4)} adet</div></div><div><div class="muted">Net maliyet (adet başı)</div><div class="big" style="font-size:22px">${h.adet?(h.netOrt>0?num(h.netOrt,4)+SB:'Maliyetini çıkardın'):'–'}</div><div class="muted" style="font-size:13px">Temettü ve satışlar düşülmüş</div></div></div>
   <div class="g2" style="margin-top:10px"><div><div class="muted">Toplam kâr/zarar</div><div class="big ${top>=0?'pos':'neg'}" style="font-size:22px">${(top>=0?'+':'')+tl(top)}</div></div><div><div class="muted">Ortalama alış fiyatı</div><div style="font-size:18px;font-weight:700">${h.adet?num(h.ort,4)+SB:'–'}</div></div></div>
   <p class="muted" style="margin:8px 0 0;font-size:14px">${h.adet?`Elindekinin fiyat farkı ${(acikKZ>=0?'+':'')+tl(acikKZ)}, `:''}satışlar ve temettülerden ${(gecmis>=0?'+':'')+tl(gecmis)}.</p>`
   :'<p class="muted">Henüz işlem yok. İlk alışını ekleyince adet ve maliyet işlemlerden hesaplanır.</p>';
  const list=txOf(curI);
  $('#txList').innerHTML=list.length?list.slice().reverse().map(t=>{const a=+t.adet||0,f=+t.fiyat||0,k=+t.komisyon||0;
    const B=v.birim||'TRY';const det=t.tip==='temettu'?fmtB(f,B):t.tip==='bedelsiz'?'%'+num(a):t.tip==='bedelli'?'%'+num(a)+' × '+num(f,4):num(a,4)+' × '+num(f,4)+(k?' + '+num(k,2)+' kom.':'');
    const tut=t.tip==='alis'?a*f+k:t.tip==='satis'?a*f-k:t.tip==='temettu'?f:null;
    return `<div class="row" data-t="${esc(t.id)}" style="justify-content:space-between;border-top:1px solid var(--line);padding:10px 0;cursor:pointer"><span><strong>${TIPLER[t.tip]||t.tip}</strong> <span class="muted">${t.tarih.split('-').reverse().join('.')}</span><br><span class="muted">${det}${t.not?' · '+esc(t.not):''}</span></span><strong>${tut==null?'':fmtB(tut,B)}</strong></div>`}).join(''):'';
  $('#txPerf').innerHTML=h.n?kartlar(h.akis,d,'Aynı parayla'):'';
}
$('#txList').addEventListener('click',e=>{const r=e.target.closest('[data-t]');if(r)openTx(r.dataset.t)});
function txLabels(){const t=$('#tTip').value;$('#tAdetL').firstChild.textContent=t==='bedelsiz'||t==='bedelli'?'Oran (%)':'Adet';const sb=sym(S.varlik[curI]?.birim);$('#tFiyatL').firstChild.textContent=(t==='temettu'?'Net tutar':t==='bedelli'?'Pay başı fiyat':'Birim fiyat')+' ('+sb+')';$('#tKomL').firstChild.textContent='Komisyon ('+sb+')';$('#tAdetL').hidden=t==='temettu';$('#tFiyatL').hidden=t==='bedelsiz';$('#tKomL').hidden=t==='temettu'||t==='bedelsiz'}
function openTx(id){editTx=id;const t=id?S.islem[id]:{tip:'alis',tarih:today()};$('#dTxT').textContent=id?'İşlemi düzenle':'İşlem ekle';
  $('#tTarih').value=t.tarih;$('#tTip').value=t.tip;$('#tAdet').value=show(t.adet);$('#tFiyat').value=show(t.fiyat??(t.tip==='bedelli'?1:null));$('#tKom').value=show(t.komisyon);$('#tNot').value=t.not||'';
  $('#tDel').hidden=!id;$('#tDel').textContent='Sil';txLabels();$('#dTx').showModal()}
$('#tTip').onchange=()=>{txLabels();if($('#tTip').value==='bedelli'&&!$('#tFiyat').value)$('#tFiyat').value='1'};
$('#addTx').onclick=()=>{const v=S.varlik[curI];if(v&&kartli(v)&&!txOf(curI).length)openGider(null);else openTx(null)};
$('#txAlt').onclick=e=>{e.preventDefault();openTx(null)};$('#tCancel').onclick=()=>$('#dTx').close();
$('#iTx').onclick=()=>{const id=editId;$('#dItem').close();location.hash='i-'+id};
$('#fTx').addEventListener('submit',e=>{e.preventDefault();const tip=$('#tTip').value,tarih=$('#tTarih').value,adet=parse($('#tAdet').value),fiyat=parse($('#tFiyat').value),kom=parse($('#tKom').value);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(tarih)){toast('Tarih gir');return}if(tarih>today()){toast('Tarih ileride olamaz');return}
  if(tip!=='temettu'&&!(adet>0)){toast(tip==='bedelsiz'||tip==='bedelli'?'Oran gir':'Adet gir');return}if(tip!=='bedelsiz'&&!(fiyat>0)){toast(tip==='temettu'?'Tutar gir':'Fiyat gir');return}
  if(tip==='satis'){const h=hesap(curI);const eski=editTx&&S.islem[editTx]?.tip==='satis'?+S.islem[editTx].adet:0;if(adet>h.adet+eski+1e-9){toast('Elindekinden ('+num(h.adet+eski,4)+') fazla satılamaz');return}}
  const id=editTx||uid();apply('islem',id,{id,varlik:curI,tip,tarih,adet:tip==='temettu'?null:adet,fiyat:tip==='bedelsiz'?null:fiyat,komisyon:kom,not:$('#tNot').value.trim()||null});
  syncTx(curI);save();render();$('#dTx').close()});
$('#tDel').onclick=()=>{const b=$('#tDel');if(b.textContent==='Sil'){b.textContent='Emin misin?';return}const old=S.islem[editTx];apply('islem',editTx,null);syncTx(curI);
  if(!txOf(curI).length){const v=S.varlik[curI];S.varlik[curI]={...v}}save();render();$('#dTx').close();toast('İşlem silindi','Geri al',()=>{apply('islem',old.id,old);syncTx(old.varlik);save();render()})};

/* Performans sekmesi */
function renderPerf(){
  const its=items().filter(v=>txOf(v.id).length);
  if(!its.length){$('#perfAll').innerHTML='<div class="empty">Henüz işlem girilmemiş. Bir kaleme dokun, "İşlemler"den alış ve satışlarını tarihleriyle ekle. Midas işlem geçmişinin ekran görüntülerini Claude\'a atarsan yapıştırılacak metni o hazırlar.</div>';$('#perfList').innerHTML='';return}
  const akis=its.flatMap(v=>hesap(v.id).akis).sort((a,b)=>a.t.localeCompare(b.t)),son=its.reduce((s,v)=>s+val(v),0);
  $('#perfAll').innerHTML=`<div class="card"><h3 style="font-size:20px">İşlem girilen ${its.length} kalemin toplamı</h3>${kartlar(akis,son,'Aynı parayla')}</div>`;
  const E1=endeks(ENF?.tuik);
  const sat=v=>{const h=hesap(v.id),d=val(v),yat=h.akis.filter(a=>a.v>0).reduce((s,a)=>s+a.v,0),net=d-h.mal+h.ger+h.tem,x=xirr(h.akis,d),tu=simule(h.akis,t=>seviye(E1,t),E1&&E1.idx[E1.son]);
    return `<tr data-i="${esc(v.id)}" style="cursor:pointer"><td><strong>${esc(v.ad)}</strong><br><span class="muted">${h.n} işlem · yatırılan ${tl(yat)}</span></td><td class="n ${net>=0?'pos':'neg'}">${(net>=0?'+':'')+tl(net)}</td><td class="n">${x==null?'–':(x>=0?'+':'')+pct(x*100)}</td><td class="n ${tu&&d>=tu?'pos':'neg'}">${tu?(d>=tu?'+':'')+pct((d/tu-1)*100):'–'}</td></tr>`};
  const acik=its.filter(v=>hesap(v.id).adet>0),kap=its.filter(v=>!(hesap(v.id).adet>0)).sort((a,b)=>String(a.ad).localeCompare(b.ad,'tr'));
  const kNet=kap.reduce((s_,v)=>{const h=hesap(v.id);return s_+h.ger+h.tem},0),kAc=acikG.has('perf|kap');
  const kRow=kap.length?`<tr class="grp" data-pk="1" style="cursor:pointer"><td><span style="display:inline-block;width:1.1em">${kAc?'▾':'▸'}</span><strong style="font-size:17px">Portföyde olmayanlar</strong> <span class="muted">${kap.length} kalem</span></td><td class="n ${kNet>=0?'pos':'neg'}"><strong>${(kNet>=0?'+':'')+tl(kNet)}</strong></td><td class="n"></td><td class="n"></td></tr>`:'';
  $('#perfList').innerHTML=`<h3 style="font-size:20px;margin-top:20px">Kalem kalem</h3><div class="scroll"><table class="stack"><thead><tr><th>Kalem</th><th class="n">Kâr/zarar</th><th class="n">Yıllık</th><th class="n">TÜİK'e göre</th></tr></thead><tbody>${acik.map(sat).join('')+kRow+(kAc?kap.map(sat).join(''):'')}</tbody></table></div>`;

}
$('#perfList').addEventListener('click',e=>{if(e.target.closest('tr[data-pk]')){acikG.has('perf|kap')?acikG.delete('perf|kap'):acikG.add('perf|kap');renderPerf();return}const r=e.target.closest('[data-i]');if(r)location.hash='i-'+r.dataset.i});
async function veriYukle(){try{const [a,b]=await Promise.all(['enflasyon.json','gecmis.json'].map(f=>fetch(f+'?t='+Math.floor(Date.now()/36e5)).then(r=>r.ok?r.json():null).catch(()=>null)));ENF=a;GEC=b;if(Object.values(S.varlik).some(v=>v.birim&&v.birim!=='TRY')){syncAll();save();render()}else if(route==='performans'||route.startsWith('i-'))render()}catch(_){}}

/* Kaynak sırası: uzun basıp sürükle */
(()=>{const L=$('#srcList');let tm=null,drag=null,sx=0,sy=0,engel=false;
  const bit=()=>{clearTimeout(tm);tm=null};
  const yer=y=>{const els=[...L.querySelectorAll('.src')].filter(e=>e!==drag.el);let i=els.length;for(let k=0;k<els.length;k++){const r=els[k].getBoundingClientRect();if(y<r.top+r.height/2){i=k;break}}return {els,i}};
  function bas(e){const el=e.target.closest('.src');if(!el)return;const p=e.touches?e.touches[0]:e;sx=p.clientX;sy=p.clientY;
    tm=setTimeout(()=>{tm=null;const r=el.getBoundingClientRect();drag={el,dy:sy-r.top,h:r.height,y0:r.top};el.classList.add('surukle');document.body.classList.add('suruk');try{navigator.vibrate?.(15)}catch(_){}},420)}
  function oynat(e){const p=e.touches?e.touches[0]:e;
    if(tm&&(Math.abs(p.clientX-sx)>8||Math.abs(p.clientY-sy)>8))bit();
    if(!drag)return;e.preventDefault();drag.el.style.transform=`translateY(${p.clientY-sy}px)`;
    const {els,i}=yer(p.clientY);els.forEach((x,k)=>x.style.boxShadow=k===i?'0 -3px 0 var(--emk)':(k===els.length-1&&i===els.length?'0 3px 0 var(--emk)':''));
    if(p.clientY<60)scrollBy(0,-8);else if(p.clientY>innerHeight-90)scrollBy(0,8)}
  function birak(e){bit();if(!drag)return;const p=e.changedTouches?e.changedTouches[0]:e;const {els,i}=yer(p.clientY);
    const sira=els.map(x=>x.dataset.s);sira.splice(i,0,drag.el.dataset.s);drag.el.classList.remove('surukle');drag.el.style.transform='';els.forEach(x=>x.style.boxShadow='');document.body.classList.remove('suruk');
    drag=null;engel=true;setTimeout(()=>engel=false,400);
    const eski=srcs().map(x=>x.id).join(),yeni=sira.join();if(eski!==yeni){sira.forEach((id,k)=>{if(S.kaynak[id])S.kaynak[id]={...S.kaynak[id],sira:k}});save();render();toast('Sıra değişti')}}
  L.addEventListener('touchstart',bas,{passive:true});L.addEventListener('touchmove',oynat,{passive:false});L.addEventListener('touchend',birak);L.addEventListener('touchcancel',birak);
  L.addEventListener('mousedown',bas);addEventListener('mousemove',e=>{if(drag||tm)oynat(e)});addEventListener('mouseup',e=>{if(drag||tm)birak(e)});
  L.addEventListener('click',e=>{if(engel){e.preventDefault();e.stopPropagation()}},true);
  L.addEventListener('dragstart',e=>e.preventDefault());
  L.addEventListener('contextmenu',e=>{if(e.target.closest('.src'))e.preventDefault()});
})();

/* ---------- Bilgi kartı ve giderler ---------- */
const KART={arac:{ad:'Araç',alan:[['plaka','Plaka'],['marka','Marka / model'],['yil','Model yılı','n'],['km','Güncel km','n'],['yakit','Yakıt / vites'],['sasi','Şasi no'],['muayene','Muayene bitiş','d'],['sigorta','Trafik sigortası bitiş','d'],['kasko','Kasko bitiş','d'],['alis','Alış tarihi','d'],['alisTutar','Alış fiyatı (TL)','n']]},
  ev:{ad:'Ev / daire',alan:[['adres','Adres / konum'],['m2','Brüt m²','n'],['oda','Oda sayısı'],['yil','Yapım yılı','n'],['adaParsel','Ada / parsel'],['dask','DASK bitiş','d'],['konut','Konut sigortası bitiş','d'],['aidat','Aylık aidat (TL)','n'],['alis','Alış tarihi','d'],['alisTutar','Alış fiyatı (TL)','n']]},
  arsa:{ad:'Arsa / tarla',alan:[['konum','İl / ilçe / mevki'],['adaParsel','Ada / parsel'],['m2','m²','n'],['imar','İmar durumu'],['hisse','Hisse oranı'],['alis','Alış tarihi','d'],['alisTutar','Alış fiyatı (TL)','n']]}};
function satSonuc(v){const alis=v.kart?.alisTutar??(v.maliyet>0?v.maliyet:null),gid=giderOf(v.id).reduce((s_,g)=>s_+(+g.tutar||0),0),sat=v.satis?.tutar||0;return {alis,gid,sat,fark:alis!=null?sat-alis:null,net:alis!=null?sat-alis-gid:null}}
const GTUR={bakim:'Bakım',onarim:'Onarım',lastik:'Lastik',muayene:'Muayene',sigorta:'Sigorta / kasko / DASK',vergi:'Vergi (MTV, emlak)',harc:'Harç / tapu',aidat:'Aidat',diger:'Diğer'};
$('#gTur').innerHTML=Object.entries(GTUR).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
const kartli=v=>!!(v&&(v.kart||v.tur==='Araç'||v.tur==='Gayrimenkul'||isKul(v)));
const kartTip=v=>v.kart?.tip||(v.tur==='Araç'?'arac':/arsa|tarla|bağ|bahçe/i.test(v.ad||'')?'arsa':'ev');
const giderOf=id=>Object.values(S.gider).filter(g=>g.varlik===id).sort((a,b)=>b.tarih.localeCompare(a.tarih)||String(b.id).localeCompare(String(a.id)));
const trTarih=t=>t?t.split('-').reverse().join('.'):'';
const gunFark=t=>Math.round((new Date(t+'T12:00')-new Date(today()+'T12:00'))/864e5);
function sonBakim(id){const g=giderOf(id).find(x=>x.tur==='bakim')||giderOf(id).find(x=>x.sonrakiKm||x.sonrakiTarih);return g&&(g.sonrakiKm||g.sonrakiTarih)?g:null}
const ALAN_TUR={muayene:'muayene',sigorta:'sigorta',kasko:'sigorta',dask:'sigorta',konut:'sigorta'};
const ONCE=7; // gün: uyarı bitişten 7 gün önce başlar
const gunEkle=(t,n)=>{const d=new Date(t+'T12:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
function odendiMi(id,alan,bitis){return giderOf(id).some(g=>(g.alan===alan||(!g.alan&&g.tur===ALAN_TUR[alan]))&&g.tarih>=gunEkle(bitis,-60))}
function sonGunler(){const y=+today().slice(0,4),L=[];for(const yy of [y-1,y,y+1]){L.push({tip:'arac',ad:'MTV 1. taksit',t:yy+'-01-31'},{tip:'arac',ad:'MTV 2. taksit',t:yy+'-07-31'},{tip:'tasinmaz',ad:'Emlak vergisi 1. taksit',t:yy+'-05-31'},{tip:'tasinmaz',ad:'Emlak vergisi 2. taksit',t:yy+'-11-30'})}return L}
function uyarilar(){const out=[];
  const yaz=(L,ne,t,g,ode)=>out.push(`${L}: ${ne} ${g<0?trTarih(t)+' tarihinde geçti':g===0?'bugün':g===1?'yarın ('+trTarih(t)+')':g+' gün sonra ('+trTarih(t)+')'}. ${ode}`);
  for(const v of Object.values(S.varlik)){const k=v.kart;if(!k||v.satis)continue;const L=`<a href="#i-${esc(v.id)}">${esc(v.ad)}</a>`,tip=k.tip;
    const odeL=(tur,alan)=>`<a href="#i-${esc(v.id)}" data-ode="${esc(v.id)}|${tur}|${alan||''}">Ödedim</a>`;
    for(const [a,l,t] of (KART[tip]?.alan||[]))if(t==='d'&&a!=='alis'&&k[a]){const g=gunFark(k[a]);if(g<=ONCE&&!odendiMi(v.id,a,k[a]))yaz(L,l.replace(' bitiş','').toLowerCase()+' bitişi',k[a],g,odeL(ALAN_TUR[a]||'diger',a))}
    const b=sonBakim(v.id);
    if(b){if(b.sonrakiTarih){const g=gunFark(b.sonrakiTarih);if(g<=ONCE)yaz(L,'bakım tarihi',b.sonrakiTarih,g,odeL('bakim',''))}
      if(b.sonrakiKm&&k.km){const kal=b.sonrakiKm-k.km;if(kal<=1000)out.push(`${L}: ${kal<0?'bakım km\'si '+num(-kal,0)+' km geçti':'bakıma '+num(kal,0)+' km kaldı'} (${num(b.sonrakiKm,0)} km). ${odeL('bakim','')}`)}}
    for(const s_ of sonGunler()){if(s_.tip==='arac'?tip!=='arac':tip==='arac')continue;const g=gunFark(s_.t);if(g>ONCE||g<-30)continue;
      const od=giderOf(v.id).some(x=>x.tur==='vergi'&&x.tarih>=gunEkle(s_.t,-75)&&x.tarih<=gunEkle(s_.t,30));if(!od)yaz(L,s_.ad+' son günü',s_.t,g,odeL('vergi',''))}}
  return out}
document.addEventListener('click',e=>{const a=e.target.closest('[data-ode]');if(!a)return;e.preventDefault();const [id,tur,alan]=a.dataset.ode.split('|');location.hash='i-'+id;setTimeout(()=>openGider(null,{tur,alan}),200)});
function renderKart(){const v=S.varlik[curI],kb=$('#kartBox'),gb=$('#giderBox');if(!v){kb.innerHTML='';gb.innerHTML='';return}
  const on=kartli(v),tx=txOf(curI).length>0;
  $('#txWrap').hidden=on&&!tx;$('#txAltLink').hidden=!(on&&!tx);$('#addTx').textContent=on&&!tx?'Gider ekle':'İşlem ekle';
  if(!on){kb.innerHTML='';gb.innerHTML='';return}
  const k=v.kart;
  if(!k)kb.innerHTML=`<div class="card"><h3 style="font-size:20px">Bilgi kartı</h3><p class="muted">Plaka, km, muayene ve sigorta tarihleri, ada/parsel gibi bilgileri burada tutabilirsin. Yaklaşan tarihler ana sayfada uyarı olarak çıkar.</p><button type="button" id="kAc">Bilgi kartı ekle</button></div>`;
  else{const al=KART[k.tip].alan.filter(([a])=>k[a]!=null&&k[a]!=='');
    kb.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between;align-items:baseline"><h3 style="font-size:20px">${KART[k.tip].ad} bilgileri</h3><button type="button" class="ghost" id="kAc" style="color:var(--emk);font-weight:700">Düzenle</button></div>
    <div style="display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin-top:8px">${al.map(([a,l,t])=>{let x=t==='d'?trTarih(k[a]):t==='n'?(a==='yil'?String(k[a]):num(k[a],0)):esc(k[a]);if(t==='d'&&a!=='alis'&&!v.satis){const g=gunFark(k[a]);if(g<=30)x+=` <span class="${g<0?'neg':''}" style="font-weight:700">${g<0?'(bitti)':'('+g+' gün)'}</span>`}return `<span class="muted">${l}</span><span>${x}</span>`}).join('')}</div>${k.not?`<p class="muted" style="margin:8px 0 0">${esc(k.not)}</p>`:''}</div>`}
  if(v.satis){const r=satSonuc(v);kb.insertAdjacentHTML('afterbegin',`<div class="card" style="margin-bottom:12px;border:2px solid var(--line)"><h3 style="font-size:20px">${trTarih(v.satis.tarih)} tarihinde ${tl(r.sat)}'ye satıldı</h3>
    <div style="display:grid;grid-template-columns:1fr auto;gap:6px 14px;margin-top:8px">${r.alis!=null?`<span class="muted">Alış fiyatı</span><span>${tl(r.alis)}</span><span class="muted">Alış-satış farkı</span><span class="${r.fark>=0?'pos':'neg'}">${(r.fark>=0?'+':'')+tl(r.fark)}</span>`:''}<span class="muted">Elindeyken yapılan giderler</span><span>${tl(r.gid)}</span>${r.net!=null?`<strong>Net sonuç</strong><strong class="${r.net>=0?'pos':'neg'}">${(r.net>=0?'+':'')+tl(r.net)}</strong>`:''}</div>
    ${r.alis==null?'<p class="muted" style="margin:8px 0 0">Kâr/zarar için bilgi kartına alış fiyatını gir.</p>':''}<button type="button" class="ghost" id="satGeri" style="color:var(--emk);font-weight:700;padding-inline:0">Satışı geri al</button></div>`);
    $('#satGeri').onclick=()=>{const x={...S.varlik[curI]};delete x.satis;put('varlik/'+curI,x);toast('Satış geri alındı')}}
  else if(k)kb.querySelector('.card').insertAdjacentHTML('beforeend','<button type="button" class="sec" id="satBtn" style="margin-top:12px">Sattım</button>');
  $('#satBtn')&&($('#satBtn').onclick=()=>{$('#satTarih').value=today();$('#satTutar').value='';$('#dSat').showModal()});
  $('#kAc').onclick=()=>openKart();
  const gl=giderOf(curI),top=gl.reduce((s_,g)=>s_+(+g.tutar||0),0),yil=today().slice(0,4),buYil=gl.filter(g=>g.tarih.startsWith(yil)).reduce((s_,g)=>s_+(+g.tutar||0),0),b=sonBakim(curI);
  gb.innerHTML=`<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:baseline"><h3 style="font-size:20px">Giderler</h3><button type="button" class="ghost" id="gEkle" style="color:var(--emk);font-weight:700">Gider ekle</button></div>
   ${gl.length?`<div class="g2" style="margin-top:6px"><div><div class="muted">Bu yıl</div><div class="big" style="font-size:22px">${tl(buYil)}</div></div><div><div class="muted">Toplam (${gl.length} kayıt)</div><div class="big" style="font-size:22px">${tl(top)}</div></div></div>`:'<p class="muted">Bakım, onarım, vergi, harç, sigorta gibi giderleri buraya ekle. Toplamlar kâr/zarara karışmaz, sadece kayıt olarak tutulur.</p>'}
   ${b?`<p style="margin:10px 0 0"><strong>Sonraki bakım:</strong> ${[b.sonrakiKm?num(b.sonrakiKm,0)+' km':'',b.sonrakiTarih?trTarih(b.sonrakiTarih):''].filter(Boolean).join(' ya da ')}${k?.km&&b.sonrakiKm?` <span class="muted">(${b.sonrakiKm-k.km>=0?num(b.sonrakiKm-k.km,0)+' km kaldı':num(k.km-b.sonrakiKm,0)+' km geçti'})</span>`:''}</p>`:''}</div>
   <div id="gList">${gl.map(g=>`<div class="tx" data-g="${esc(g.id)}" style="cursor:pointer;padding:12px 4px;border-bottom:1px solid var(--line)"><div class="row" style="justify-content:space-between;gap:10px"><div style="min-width:0"><strong>${esc(GTUR[g.tur]||g.tur)}</strong> <span class="muted">· ${trTarih(g.tarih)}${g.km?' · '+num(g.km,0)+' km':''}${g.servis?' · '+esc(g.servis):''}</span>${g.parcalar?`<div class="muted" style="font-size:14px;white-space:pre-line">${esc(g.parcalar)}</div>`:''}${g.not?`<div class="muted" style="font-size:14px">${esc(g.not)}</div>`:''}</div><strong style="white-space:nowrap">${tl(+g.tutar||0)}</strong></div></div>`).join('')}</div>`;
  $('#gEkle').onclick=()=>openGider(null);
  $('#gList').onclick=e=>{const r=e.target.closest('[data-g]');if(r)openGider(r.dataset.g)};
}
function kartAlanlari(tip,k){$('#kAlan').innerHTML=KART[tip].alan.map(([a,l,t])=>`<label>${l}<input data-k="${a}" ${t==='d'?'type="date"':t==='n'?'inputmode="numeric"':'autocomplete="off"'} value="${esc(k[a]==null?'':t==='n'?show(k[a]):k[a])}"></label>`).join('')}
function openKart(){const v=S.varlik[curI],k=v.kart||{tip:kartTip(v)};$('#kTip').value=k.tip;kartAlanlari(k.tip,k);$('#kNot').value=k.not||'';$('#kDel').hidden=!v.kart;$('#kDel').textContent='Kartı sil';$('#dKart').showModal()}
$('#kTip').onchange=()=>{const cur={};$('#kAlan').querySelectorAll('[data-k]').forEach(i=>cur[i.dataset.k]=i.value);kartAlanlari($('#kTip').value,cur)};
$('#kCancel').onclick=()=>$('#dKart').close();
$('#fKart').addEventListener('submit',e=>{e.preventDefault();const tip=$('#kTip').value,k={tip};
  KART[tip].alan.forEach(([a,l,t])=>{const x=$('#kAlan').querySelector(`[data-k="${a}"]`).value.trim();if(x)k[a]=t==='n'?parse(x):x});const n=$('#kNot').value.trim();if(n)k.not=n;
  put('varlik/'+curI,{...S.varlik[curI],kart:k});$('#dKart').close();toast('Bilgi kartı kaydedildi')});
$('#kDel').onclick=()=>{const b=$('#kDel');if(b.textContent==='Kartı sil'){b.textContent='Emin misin?';return}const v={...S.varlik[curI]};delete v.kart;put('varlik/'+curI,v);$('#dKart').close()};
$('#satCancel').onclick=()=>$('#dSat').close();
$('#fSat').addEventListener('submit',e=>{e.preventDefault();const t=parse($('#satTutar').value);if(t==null){toast('Satış tutarını gir');return}const v=S.varlik[curI];put('varlik/'+curI,{...v,satis:{tarih:$('#satTarih').value,tutar:t,eskiDeger:val(v)}});$('#dSat').close();toast(v.ad+' Satılanlar\'a taşındı')});
let editG=null;
function gAlanlar(){const v=S.varlik[curI],arac=kartTip(v)==='arac',t=$('#gTur').value,k=v.kart||{};
  const sec=t==='muayene'?[['muayene','Muayene']]:t==='sigorta'?(kartTip(v)==='arac'?[['sigorta','Trafik sigortası'],['kasko','Kasko']]:kartTip(v)==='ev'?[['dask','DASK'],['konut','Konut sigortası']]:[]):[];
  const onceki=$('#gAlan').value;$('#gAlan').innerHTML=sec.map(([a,l])=>`<option value="${a}">${l}</option>`).join('');if(sec.some(x=>x[0]===onceki))$('#gAlan').value=onceki;
  document.querySelectorAll('#dGider .yenileAlan').forEach(e=>e.hidden=!sec.length||!v.kart);yeniOner();document.querySelectorAll('#dGider .sadeceArac').forEach(e=>e.hidden=!arac);document.querySelectorAll('#dGider .bakimAlan').forEach(e=>e.hidden=!['bakim','onarim','lastik'].includes(t))}
function yeniOner(){const v=S.varlik[curI],a=$('#gAlan').value,k=v?.kart||{};if(!a||$('#gYeni').dataset.el==='1')return;const eski=k[a];if(!eski){$('#gYeni').value='';return}const d=new Date(eski+'T12:00');d.setFullYear(d.getFullYear()+(a==='muayene'?2:1));$('#gYeni').value=d.toISOString().slice(0,10)}
$('#gAlan').onchange=()=>{$('#gYeni').dataset.el='';yeniOner()};$('#gYeni').oninput=()=>$('#gYeni').dataset.el='1';
function openGider(id,on){editG=id;const g=id?S.gider[id]:{tarih:today(),tur:on?.tur||'bakim',alan:on?.alan||null};$('#gYeni').dataset.el=id?'1':'';$('#gYeni').value=id?(g.yeniBitis||''):'';$('#gT').textContent=id?'Gideri düzenle':'Gider ekle';
  $('#gTarih').value=g.tarih;$('#gTur').value=g.tur;$('#gTutar').value=show(g.tutar);$('#gKm').value=show(g.km);$('#gServis').value=g.servis||'';$('#gParca').value=g.parcalar||'';$('#gSKm').value=show(g.sonrakiKm);$('#gSTarih').value=g.sonrakiTarih||'';$('#gNot').value=g.not||'';
  $('#gDel').hidden=!id;$('#gDel').textContent='Sil';$('#gAlan').innerHTML='';gAlanlar();if(g.alan&&[...$('#gAlan').options].some(o=>o.value===g.alan)){$('#gAlan').value=g.alan;if(!id)yeniOner()}$('#dGider').showModal()}
$('#gTur').onchange=gAlanlar;$('#gCancel').onclick=()=>$('#dGider').close();
$('#fGider').addEventListener('submit',e=>{e.preventDefault();const id=editG||uid(),bk=['bakim','onarim','lastik'].includes($('#gTur').value);
  const g={id,varlik:curI,tarih:$('#gTarih').value,tur:$('#gTur').value,tutar:parse($('#gTutar').value),km:parse($('#gKm').value),servis:$('#gServis').value.trim()||null,parcalar:bk?$('#gParca').value.trim()||null:null,sonrakiKm:bk?parse($('#gSKm').value):null,sonrakiTarih:bk?$('#gSTarih').value||null:null,not:$('#gNot').value.trim()||null,alan:!$('.yenileAlan').hidden&&$('#gAlan').value||null,yeniBitis:!$('.yenileAlan').hidden&&$('#gYeni').value||null};
  if(g.tutar==null){toast('Tutarı gir');return}
  apply('gider',id,g);let v=S.varlik[curI];if(g.km&&v.kart&&!(v.kart.km>=g.km)){apply('varlik',curI,{...v,kart:{...v.kart,km:g.km}});v=S.varlik[curI]}
  if(g.alan&&g.yeniBitis&&v.kart)apply('varlik',curI,{...v,kart:{...v.kart,[g.alan]:g.yeniBitis}});
  save();render();$('#dGider').close();toast('Gider kaydedildi')});
$('#gDel').onclick=()=>{const b=$('#gDel');if(b.textContent==='Sil'){b.textContent='Emin misin?';return}const old=S.gider[editG];apply('gider',editG,null);save();render();$('#dGider').close();toast('Gider silindi','Geri al',()=>{apply('gider',old.id,old);save();render()})};

/* ---------- Başlat ---------- */
try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(d){S.kaynak=d.kaynak||{};S.varlik=d.varlik||{};S.puan=d.puan||{};S.islem=d.islem||{};S.gider=d.gider||{};S.ayar=d.ayar||null}}catch(_){toast('Kayıtlı veriler okunamadı')}
try{navigator.storage?.persist?.()}catch(_){}
if(!Object.keys(S.kaynak).length&&!Object.keys(S.varlik).length)$('#totalSub').textContent='Başlamak için kaynak ekle ya da Plan sekmesinden yedeği içeri al';
go();
async function fiyatYukle(){try{
  const r=await fetch('fiyatlar.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const F=(await r.json()).fiyatlar||{};FIY=F;let n=0;['USD','EUR','GBP'].forEach(b=>{if(F[b]&&F[b].f>0)KUR[b]=F[b].f});try{localStorage.setItem('varlik-kur',JSON.stringify(KUR))}catch(_){}
  const yab=Object.values(S.varlik).some(v=>v.birim&&v.birim!=='TRY');
  for(const v of Object.values(S.varlik)){if(!v.kod||v.adet==null||(v.birim&&v.birim!=='TRY'))continue;const p=F[String(v.kod).toUpperCase()];if(!p||!(p.f>0))continue;
    if(p.t===v.fiyatTarih&&p.f===v.fiyat)continue;if(v.fiyatTarih&&p.t<v.fiyatTarih)continue;
    S.varlik[v.id]={...v,fiyat:p.f,deger:v.adet*p.f,fiyatTarih:p.t,fiyatKaynak:p.k||null,guncel:p.t};n++}
  if(n){save();render();toast(n+' kalemin fiyatı güncellendi')}else if(yab)render();
}catch(_){}}
fiyatYukle();veriYukle();
/* Yeni sürüm varsa kendini yenile (telefon eski sayfayı önbellekte tutmasın) */
async function surumKontrol(){try{const cur=(document.querySelector('script[src*="app.js"]')?.getAttribute('src')||'').split('v=')[1];if(!cur)return;
  const t=await (await fetch('./?t='+Date.now(),{cache:'no-store'})).text(),m=t.match(/app\.js\?v=([0-9a-f]+)/);
  if(m&&m[1]!==cur&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,textarea,select'))location.replace(location.pathname+'?v='+m[1]+location.hash)}catch(_){}}
surumKontrol();document.addEventListener('visibilitychange',()=>{if(!document.hidden)surumKontrol()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')fiyatYukle()});
}
