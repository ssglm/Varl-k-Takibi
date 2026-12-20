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
const PAL=['#ffffff','#ffd6e0','#f5c542','#7cc4ff','#ff9a6b','#c6b3ff','#9ff0cf','#d9d9d9','#ffb3c7','#b6e36b'];
const PALC=['#00a86b','#ff6b8a','#e0a800','#3b7dd8','#e8743b','#8a5cf6','#14b8a6','#8a8a8a','#d94f7a','#6fa320'];
const TURLER=['Hisse','Fon','Altın','Nakit','Mevduat','Döviz','BES','Gayrimenkul','Araç','Kripto','Diğer'];
$('#iTur').innerHTML=TURLER.map(t=>`<option>${t}</option>`).join('');

let sb=null,user=null,byT=false,route='ozet',curK=null,editId=null,editSrc=null,editRule=null,undo=null;
const S={kaynak:{},varlik:{},puan:{},ayar:null};
const got={kaynak:0,varlik:0,puan:0,ayar:0};

const val=v=>(v.adet!=null&&v.fiyat!=null)?v.adet*v.fiyat:(+v.deger||0);
const items=k=>Object.values(S.varlik).filter(v=>!k||v.kaynak===k);
const total=()=>items().reduce((a,v)=>a+val(v),0);
const srcs=()=>Object.values(S.kaynak).sort((a,b)=>(a.sira??99)-(b.sira??99)||a.ad.localeCompare(b.ad,'tr'));
const srcColor=id=>{const i=srcs().findIndex(s=>s.id===id);return i<0?0:i%PAL.length};
const ayar=()=>Object.assign({aylikGider:null,tamponHedefAy:6,aylikTasarruf:null,dagilim:[],kurallar:[],puanEsik:70},S.ayar||{});
const tags=v=>(v.etiketler||[]).map(t=>t.toLocaleLowerCase('tr'));
const hisseTop=()=>items().filter(v=>v.tur==='Hisse').reduce((a,v)=>a+val(v),0);

function toast(msg,act,fn){const t=$('#toast');t.innerHTML='';const s=document.createElement('span');s.textContent=msg;t.append(s);if(act){const b=document.createElement('button');b.textContent=act;b.onclick=()=>{t.hidden=true;fn()};t.append(b)}t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,act?8000:4000)}
function info(title,html){$('#infoT').textContent=title;$('#infoB').innerHTML=html;$('#dInfo').showModal()}

function apply(k,id,data){if(k==='ayar'){if(id==='genel')S.ayar=data;return}if(!S[k])return;if(data==null)delete S[k][id];else S[k][id]={...data,id:data.id||id,...(k==='puan'?{kod:data.kod||id}:{})}}
async function put(path,data){const [k,id]=path.split('/');if(!sb||!user){toast('Kayıt yapılamıyor: giriş yok');return false}
  const prev=k==='ayar'?S.ayar:S[k]?.[id];apply(k,id,data);render();
  const {error}=await sb.from('kayit').upsert({koleksiyon:k,id,veri:data});
  if(error){apply(k,id,prev??null);render();toast('Kaydedilemedi: '+error.message);return false}return true}
async function del(path){const [k,id]=path.split('/');if(!sb)return;const prev=S[k]?.[id];apply(k,id,null);render();
  const {error}=await sb.from('kayit').delete().eq('koleksiyon',k).eq('id',id);if(error){apply(k,id,prev);render();toast('Silinemedi: '+error.message)}}
async function ai(body){const {data:{session}}=await sb.auth.getSession();if(!session)throw new Error('Giriş gerekli');
  const r=await fetch(CFG.url+'/functions/v1/ai',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:CFG.anon},body:JSON.stringify(body)});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||('Hata '+r.status));return d}
function shrink(file){return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const m=1800,sc=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res({tip:'image/jpeg',veri:c.toDataURL('image/jpeg',0.85).split(',')[1]})};img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Görsel açılamadı'))};img.src=u})}

/* ---------- Hero ---------- */
function renderHero(){
  const T=total();$('#total').textContent=tl(T);
  const ks=srcs();
  const st=items().map(v=>v.guncel).filter(Boolean).sort().pop();
  $('#stamp').textContent=st?'Son güncelleme '+st.split('-').reverse().join('.'):'';
  $('#totalSub').textContent=ks.length?ks.length+' kaynak, '+items().length+' kalem':'Henüz kaynak yok';
  let parts;
  if(!byT)parts=ks.map(s=>({ad:s.ad,v:items(s.id).reduce((a,x)=>a+val(x),0),c:PAL[srcColor(s.id)]}));
  else{const m={};items().forEach(v=>m[v.tur||'Diğer']=(m[v.tur||'Diğer']||0)+val(v));parts=Object.entries(m).map(([ad,v],i)=>({ad,v,c:PAL[i%PAL.length]}))}
  parts=parts.filter(p=>p.v>0).sort((a,b)=>b.v-a.v);
  $('#bar').innerHTML=T>0?parts.map(p=>{const w=p.v/T*100;return `<div style="width:${w}%;background:${p.c}" title="${esc(p.ad)} ${pct(w)}">${w>=12?esc(p.ad)+' '+pct(w):''}</div>`}).join(''):'';
  $('#bar').setAttribute('aria-label','Dağılım: '+parts.map(p=>p.ad+' '+pct(p.v/T*100)).join(', '));
}

/* ---------- Özet ---------- */
function renderOzet(){
  const T=total(),ks=srcs();
  $('#srcList').innerHTML=ks.length?ks.map(s=>{const v=items(s.id).reduce((a,x)=>a+val(x),0),w=T?v/T*100:0,n=items(s.id).length,c=PALC[srcColor(s.id)];
    return `<a class="src" href="#k-${esc(s.id)}"><span class="dot" style="background:${c}"></span><span><strong>${esc(s.ad)}</strong><br><span class="muted">${n?n+' kalem':'Boş, değer ekle'}${s.not?' · '+esc(s.not):''}</span></span><span class="v">${tl(v)}<br><span class="muted">${pct(w)}</span></span><span class="pb"><i style="width:${w}%;background:${c}"></i></span></a>`}).join('')
    :`<div class="empty">Henüz kaynak yok. Midas, BES, banka hesabı, fiziki altın, arsa veya araba gibi her varlık yerini bir kaynak olarak ekle.</div>`;
  const a=ayar(),tv=items().filter(v=>v.tampon).reduce((s,v)=>s+val(v),0);
  if(a.aylikGider){const ay=tv/a.aylikGider,need=Math.max(0,a.tamponHedefAy*a.aylikGider-tv);
    $('#bufCard').innerHTML=`<h3 style="font-size:20px">Acil durum tamponu</h3><div class="big" style="margin-top:6px">${num(ay)} ay</div><div class="meter"><i style="width:${Math.min(100,ay/a.tamponHedefAy*100)}%"></i></div><div class="muted">${tl(tv)} · hedef ${a.tamponHedefAy} ay${need>0?', eksik '+tl(need):', hedef tamam'} · aylık gider ${tl(a.aylikGider)} (Plan'dan değiştir)</div>`}
  else $('#bufCard').innerHTML=`<h3 style="font-size:20px">Acil durum tamponu</h3><p class="muted">Aylık giderini Plan sekmesine girersen kaç aylık tamponun olduğunu burada görürsün.</p>`;
}

/* ---------- Kaynak ---------- */
function renderKaynak(){
  const s=S.kaynak[curK];if(!s){$('#kName').textContent='Kaynak bulunamadı';$('#itemTable').innerHTML='';return}
  const list=items(curK).sort((a,b)=>val(b)-val(a)),kt=list.reduce((a,v)=>a+val(v),0),T=total();
  $('#kName').textContent=s.ad;$('#kSub').textContent=(s.not?s.not+' · ':'')+'Toplamın '+pct(T?kt/T*100:0)+'\'i';$('#kTotal').textContent=tl(kt);
  if(!list.length){$('#itemTable').innerHTML=`<tbody><tr><td class="muted" style="padding:20px 0">Bu kaynakta henüz kalem yok. "Varlık ekle" ile değerini gir, ya da ekran görüntüsü yükle.</td></tr></tbody>`;return}
  $('#itemTable').innerHTML=`<thead><tr><th>Varlık</th><th class="n">Değer</th><th class="n">Pay</th><th class="n">Kâr/zarar</th></tr></thead><tbody>`+list.map(v=>{const d=val(v),kz=v.maliyet!=null?d-v.maliyet:null,kp=kz!=null&&v.maliyet?kz/v.maliyet*100:null,p=S.puan[(v.kod||'').toUpperCase()];
    const back=kz!=null&&kz<0?` · başabaş için %${num(-kz/d*100)}`:'';
    return `<tr data-id="${esc(v.id)}" style="cursor:pointer"><td><strong>${esc(v.ad)}</strong><br><span class="muted">${esc(v.tur||'')}${v.adet!=null&&v.fiyat!=null?' · '+num(v.adet,4)+' × '+num(v.fiyat,4):''}${p?' · puan '+p.puan:''}${v.tampon?' · tampon':''}${(v.etiketler||[]).length?' · '+esc(v.etiketler.join(', ')):''}</span></td><td class="n">${tl(d)}</td><td class="n">${pct(kt?d/kt*100:0)}</td><td class="n ${kz==null?'':kz>=0?'pos':'neg'}">${kz==null?'<span class="muted">maliyet yok</span>':(kz>=0?'+':'')+tl(kz)+'<br><span class="muted">'+(kp!=null?(kp>=0?'+':'')+pct(kp):'')+back+'</span>'}</td></tr>`}).join('')+'</tbody>';
}
$('#itemTable').addEventListener('click',e=>{const tr=e.target.closest('tr[data-id]');if(tr)openItem(tr.dataset.id)});

function openItem(id){
  editId=id;const v=id?S.varlik[id]:{tur:'Hisse'};
  $('#dItemT').textContent=id?'Varlığı düzenle':'Varlık ekle';
  $('#iAd').value=v.ad||'';$('#iTur').value=v.tur||'Diğer';$('#iKod').value=v.kod||'';$('#iAdet').value=show(v.adet);$('#iFiyat').value=show(v.fiyat);$('#iDeger').value=v.adet!=null&&v.fiyat!=null?'':show(v.deger);$('#iMal').value=show(v.maliyet);$('#iEt').value=(v.etiketler||[]).join(', ');$('#iTampon').checked=!!v.tampon;$('#iNot').value=v.not||'';
  $('#iDel').hidden=!id;$('#iDel').textContent='Sil';$('#dItem').showModal();
}
$('#addItem').onclick=()=>openItem(null);
$('#iCancel').onclick=()=>$('#dItem').close();
$('#fItem').addEventListener('submit',async e=>{e.preventDefault();
  const old=editId?S.varlik[editId]:{};const id=editId||uid();
  const o={id,kaynak:old.kaynak||curK,ad:$('#iAd').value.trim(),tur:$('#iTur').value,kod:$('#iKod').value.trim().toUpperCase()||null,adet:parse($('#iAdet').value),fiyat:parse($('#iFiyat').value),deger:parse($('#iDeger').value),maliyet:parse($('#iMal').value),etiketler:$('#iEt').value.split(',').map(s=>s.trim()).filter(Boolean),tampon:$('#iTampon').checked,not:$('#iNot').value.trim()||null,guncel:today(),fiyatKaynak:old.fiyatKaynak||null};
  if(o.adet!=null&&o.fiyat!=null)o.deger=o.adet*o.fiyat;
  if(o.deger==null){toast('Değer gir, ya da adet ve birim fiyatı birlikte gir');return}
  if(await put('varlik/'+id,o))$('#dItem').close();
});
$('#iDel').onclick=async()=>{const b=$('#iDel');if(b.textContent==='Sil'){b.textContent='Silmek için tekrar dokun';return}
  const old=S.varlik[editId];await del('varlik/'+editId);$('#dItem').close();toast(old.ad+' silindi','Geri al',()=>put('varlik/'+old.id,old))};

/* kaynak dialog */
function openSrc(id){editSrc=id;const s=id?S.kaynak[id]:{};$('#dSrcT').textContent=id?'Kaynağı düzenle':'Kaynak ekle';$('#sAd').value=s.ad||'';$('#sNot').value=s.not||'';$('#sDel').hidden=!id;$('#sDel').textContent='Sil';$('#dSrc').showModal()}
$('#addSrc').onclick=()=>openSrc(null);$('#editSrc').onclick=()=>openSrc(curK);$('#sCancel').onclick=()=>$('#dSrc').close();
$('#fSrc').addEventListener('submit',async e=>{e.preventDefault();const id=editSrc||uid(),old=S.kaynak[id]||{};
  if(await put('kaynak/'+id,{id,ad:$('#sAd').value.trim(),not:$('#sNot').value.trim()||null,sira:old.sira??srcs().length}))$('#dSrc').close()});
$('#sDel').onclick=async()=>{const b=$('#sDel'),n=items(editSrc).length;if(b.textContent==='Sil'){b.textContent=n?n+' kalemiyle birlikte silinsin mi? Tekrar dokun':'Silmek için tekrar dokun';return}
  const s=S.kaynak[editSrc],its=items(editSrc);for(const v of its)await del('varlik/'+v.id);await del('kaynak/'+editSrc);$('#dSrc').close();location.hash='ozet';
  toast(s.ad+' silindi','Geri al',async()=>{await put('kaynak/'+s.id,s);for(const v of its)await put('varlik/'+v.id,v)})};

/* ---------- Ekran görüntüsünden içe aktarma ---------- */
let imp=null;
$('#shot').addEventListener('change',async e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;
  const box=$('#importBox');
  box.innerHTML='<div class="empty">Görüntüler okunuyor…</div>';
  try{
    const gorseller=await Promise.all(files.slice(0,6).map(shrink));
    const r=(await ai({islem:'oku',gorseller})).value;
    const rows=(r&&r.satirlar)||[];if(!rows.length){box.innerHTML='<div class="empty">Görüntüde satır bulunamadı.</div>';return}
    const mine=items(curK),key=s=>String(s||'').toLocaleUpperCase('tr').replace(/\s+/g,'');
    imp={rows:rows.map(x=>{const m=mine.find(v=>key(v.kod)===key(x.ad)||key(v.ad)===key(x.ad));return {x,m,on:true}}),missing:mine.filter(v=>!rows.some(x=>key(x.ad)===key(v.kod)||key(x.ad)===key(v.ad))),toplam:r.toplam};
    renderImport();
  }catch(err){box.innerHTML='<div class="empty">Okunamadı: '+esc(err.message||err.code||err)+'</div>'}
});
function renderImport(){
  const box=$('#importBox');if(!imp){box.innerHTML='';return}
  const sum=imp.rows.reduce((a,r)=>a+(+r.x.deger||0),0);
  box.innerHTML=`<div class="card"><h3 style="font-size:20px">Görüntüden okunanlar</h3><p class="muted">Kaydetmeden önce kontrol et. Okunan toplam ${tl(sum)}${imp.toplam?', ekrandaki toplam '+tl(imp.toplam):''}.</p><div class="scroll"><table><thead><tr><th></th><th>Varlık</th><th class="n">Şimdiki</th><th class="n">Yeni</th></tr></thead><tbody>${imp.rows.map((r,i)=>`<tr><td><input type="checkbox" data-i="${i}" ${r.on?'checked':''} aria-label="Uygula" style="width:22px;height:22px"></td><td>${esc(r.x.ad)}<br><span class="muted">${r.m?'güncellenecek':'yeni eklenecek'}${r.x.kz!=null?' · K/Z '+tl(r.x.kz)+(r.x.kzTuru==='G'?' (günlük, maliyet değişmez)':''):''}</span></td><td class="n">${r.m?tl(val(r.m)):'–'}</td><td class="n">${tl(r.x.deger)}</td></tr>`).join('')}</tbody></table></div>${imp.missing.length?`<p class="muted">Görüntüde görünmeyenler (değişmeyecek): ${imp.missing.map(v=>esc(v.ad)).join(', ')}</p>`:''}<div class="row"><button id="impGo">Seçilenleri kaydet</button><button class="sec" id="impNo">Vazgeç</button></div></div>`;
  box.querySelectorAll('input[data-i]').forEach(c=>c.onchange=()=>imp.rows[c.dataset.i].on=c.checked);
  $('#impNo').onclick=()=>{imp=null;renderImport()};
  $('#impGo').onclick=async()=>{const before=[],t=today();
    for(const r of imp.rows.filter(r=>r.on)){const x=r.x,d=+x.deger;if(!isFinite(d))continue;
      if(r.m){before.push({...r.m});const o={...r.m,deger:d,guncel:t};
        if(x.fiyat&&o.kod){o.fiyat=+x.fiyat;o.adet=d/o.fiyat}else{o.adet=null;o.fiyat=null}
        if(x.kz!=null&&x.kzTuru==='T')o.maliyet=d-x.kz;
        await put('varlik/'+o.id,o)}
      else{const id=uid(),isH=/hisse/i.test(x.bolum||''),isF=/fon/i.test(x.bolum||'');const o={id,kaynak:curK,ad:x.ad,tur:isH?'Hisse':isF?'Fon':'Diğer',kod:isH?String(x.ad).toUpperCase():null,deger:d,fiyat:isH&&x.fiyat?+x.fiyat:null,adet:isH&&x.fiyat?d/x.fiyat:null,maliyet:x.kz!=null&&x.kzTuru==='T'?d-x.kz:null,etiketler:[],tampon:false,guncel:t};before.push({id,_new:1});await put('varlik/'+id,o)}}
    imp=null;renderImport();toast('Görüntüden güncellendi','Geri al',async()=>{for(const b of before)b._new?await del('varlik/'+b.id):await put('varlik/'+b.id,b)})};
}

/* ---------- Fiyat güncelleme ---------- */
$('#priceBtn').onclick=async()=>{
  const list=items().filter(v=>v.kod&&v.adet!=null);
  if(!list.length){toast('Fiyatı güncellenecek kalem yok: kod ve adet girilmiş kalem gerekir');return}
  const codes=[...new Set(list.map(v=>v.kod))];const b=$('#priceBtn');b.disabled=true;b.textContent='Fiyatlar aranıyor…';
  try{const r=(await ai({islem:'fiyat',kodlar:codes})).value;
    const fs=(r&&r.fiyatlar)||[],before=[],ch=[],t=today();
    for(const f of fs){const k=String(f.kod||'').toUpperCase(),p=+f.fiyat;if(!(p>0))continue;
      for(const v of list.filter(v=>v.kod===k)){before.push({...v});ch.push([v.ad,v.fiyat,p,f.tarih,f.kaynak]);await put('varlik/'+v.id,{...v,fiyat:p,deger:v.adet*p,guncel:t,fiyatKaynak:/^https:\/\//.test(f.kaynak||'')?f.kaynak:null})}}
    const miss=codes.filter(c=>!fs.some(f=>String(f.kod).toUpperCase()===c));
    info('Fiyatlar güncellendi',`<div class="scroll"><table><thead><tr><th>Varlık</th><th class="n">Eski</th><th class="n">Yeni</th></tr></thead><tbody>${ch.map(c=>`<tr><td>${esc(c[0])}<br><span class="muted">${esc(c[3]||'')} ${/^https:\/\//.test(c[4]||'')?`<a href="${esc(c[4])}" target="_blank" rel="noopener">kaynak</a>`:''}</span></td><td class="n">${c[1]==null?'–':num(c[1],4)}</td><td class="n">${num(c[2],4)}</td></tr>`).join('')}</tbody></table></div>${miss.length?`<p class="muted">Bulunamayanlar (değişmedi): ${esc(miss.join(', '))}</p>`:''}<p class="muted">Fiyatlar internetten bulundu, alım satımdan önce kontrol et.</p>`);
    if(before.length)toast(ch.length+' fiyat güncellendi','Geri al',async()=>{for(const v of before)await put('varlik/'+v.id,v)});
  }catch(err){toast('Fiyatlar alınamadı: '+(err.message||err.code||err))}
  b.disabled=false;b.textContent='Fiyatları güncelle';
};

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
    <div class="row" style="margin-top:6px"><button class="ghost" data-r="${esc(p.kod)}">Yenile</button><button class="ghost" data-x="${esc(p.kod)}" style="color:var(--mute)">Listeden çıkar</button></div></div>`};
  const hl=ps.filter(p=>p.olcek!=='altin').sort((a,b)=>b.puan-a.puan),al=ps.filter(p=>p.olcek==='altin');
  $('#scoreList').innerHTML=(hl.length?hl.map(row).join(''):'<div class="empty">Puan listesi boş.</div>')+(al.length?`<h3 style="font-size:22px;margin-top:22px">Altın (ayrı ölçek)</h3><p class="muted">Bilançosu olmadığı için hisselerle birebir kıyaslanmaz.</p>`+al.map(row).join(''):'');
}
$('#scoreList').addEventListener('click',async e=>{const r=e.target.closest('[data-r]'),x=e.target.closest('[data-x]');
  if(r)refreshScore(r.dataset.r,r);
  if(x){if(x.textContent!=='Emin misin?'){x.textContent='Emin misin?';return}const old=S.puan[x.dataset.x];await del('puan/'+old.kod);toast(old.kod+' çıkarıldı','Geri al',()=>put('puan/'+old.kod,old))}});
async function refreshScore(kod,btn){
  const old=S.puan[kod]||{kod,olcek:'hisse'};if(btn){btn.disabled=true;btn.textContent='Aranıyor…'}
  const ref=Object.values(S.puan).filter(p=>p.olcek!=='altin'&&p.kod!==kod).map(p=>p.kod+' '+p.puan).join(', ');
  try{const res=await ai({islem:'puan',kod,olcek:old.olcek==='altin'?'altin':'hisse',referans:ref}),r=res.value;if(!(r.kaynaklar||[]).length)r.kaynaklar=res.kaynaklar;
    const p=Math.round(+r.puan);if(!(p>=0&&p<=100))throw new Error('Geçersiz puan');
    const o={...old,kod,ad:r.ad||old.ad||null,puan:p,onceki:old.puan??null,oncekiDonem:old.donem??null,donem:r.donem||null,tarih:today(),detay:{karlilik:r.karlilik,buyume:r.buyume,borc:r.borc,degerleme:r.degerleme},fk:r.fk??null,pddd:r.pddd??null,netKarDegisim:r.netKarDegisim??null,not:r.not||null,kaynaklar:(r.kaynaklar||[]).filter(u=>/^https:\/\//.test(u))};
    await put('puan/'+kod,o);if(btn)toast(kod+': '+p+(old.puan!=null?' (önceki '+old.puan+')':''));return true;
  }catch(err){toast(kod+' yenilenemedi: '+(err.message||err.code||err));return false}
  finally{if(btn&&btn.isConnected){btn.disabled=false;btn.textContent='Yenile'}}
}
$('#refreshAll').onclick=async()=>{const b=$('#refreshAll'),ks=Object.keys(S.puan);if(!ks.length)return;b.disabled=true;let ok=0;
  for(let i=0;i<ks.length;i++){b.textContent=`Yenileniyor ${i+1}/${ks.length}`;if(await refreshScore(ks[i]))ok++}
  b.disabled=false;b.textContent='Hepsini yenile';toast(ok+'/'+ks.length+' puan yenilendi')};
$('#addScore').onclick=()=>{info('Hisse ekle',`<label style="display:grid;gap:4px" class="muted">Hisse kodu<input id="newKod" autocapitalize="characters" style="min-height:44px;border-radius:10px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px" placeholder="GARAN"></label><p class="muted">Tamam'a basınca puan internetten hesaplanır.</p>`);
  $('#dInfo').addEventListener('close',async()=>{const k=($('#newKod')?.value||'').trim().toUpperCase();if(/^[A-Z0-9.]{3,8}$/.test(k)){toast(k+' puanlanıyor…');await refreshScore(k)}},{once:true})};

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
  const tv=items().filter(v=>v.tampon).reduce((s,v)=>s+val(v),0);let need=a.aylikGider?Math.max(0,a.tamponHedefAy*a.aylikGider-tv):0;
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
  if(a.aylikGider){const tv=items().filter(v=>v.tampon).reduce((s,v)=>s+val(v),0),ay=tv/a.aylikGider;if(ay<a.tamponHedefAy)list.push(`<div class="al"><b>!</b><span>Tampon ${num(ay)} ay, hedef ${a.tamponHedefAy} ay.</span></div>`)}
  $('#alerts').hidden=!list.length;$('#alertList').innerHTML=list.join('');
}

/* ---------- Router ---------- */
function render(){renderHero();renderAlerts();
  document.querySelectorAll('.view').forEach(v=>v.hidden=true);
  const r=route.startsWith('k-')?'kaynak':route;($('#v-'+r)||$('#v-ozet')).hidden=false;
  document.querySelectorAll('#tabs a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+(r==='kaynak'?'ozet':r))&&a.setAttribute('aria-current','page'));
  if(r==='kaynak'){curK=route.slice(2);renderKaynak()}else if(r==='puanlar')renderPuan();else if(r==='kurallar')renderKural();else if(r==='plan')renderPlan();else renderOzet();
}
function go(){const h=location.hash.slice(1);if(h!==route){imp=null;$('#importBox').innerHTML=''}route=h||'ozet';render();}
addEventListener('hashchange',()=>{go();scrollTo(0,0)});
$('#byK').onclick=()=>{byT=false;$('#byK').setAttribute('aria-pressed','true');$('#byT').setAttribute('aria-pressed','false');renderHero()};
$('#byT').onclick=()=>{byT=true;$('#byT').setAttribute('aria-pressed','true');$('#byK').setAttribute('aria-pressed','false');renderHero()};


/* ---------- Ayarlar: dışa/içe aktar, çıkış ---------- */
$('#outBtn').onclick=async()=>{const all=[];Object.entries({kaynak:S.kaynak,varlik:S.varlik,puan:S.puan}).forEach(([k,m])=>Object.values(m).forEach(v=>all.push({koleksiyon:k,id:k==='puan'?v.kod:v.id,veri:v})));if(S.ayar)all.push({koleksiyon:'ayar',id:'genel',veri:S.ayar});
  const blob=new Blob([JSON.stringify(all,null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='varlik-yedek-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
$('#inFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  let rows;try{rows=JSON.parse(await f.text())}catch(_){toast('Dosya okunamadı');return}
  if(!Array.isArray(rows)||!rows.every(r=>r&&['kaynak','varlik','puan','ayar'].includes(r.koleksiyon)&&r.id&&r.veri&&typeof r.veri==='object')){toast('Bu dosya bir varlık yedeği değil');return}
  const b=$('#inLbl');if(b.dataset.ok!==f.name){b.dataset.ok=f.name;b.dataset.n=rows.length;window._imp=rows;$('#inNote').textContent=rows.length+' kayıt bulundu. Aynı kimlikteki kayıtların üzerine yazılır. Onaylamak için "İçeri al"a bas.';$('#inGo').hidden=false;return}});
$('#inGo').onclick=async()=>{const rows=window._imp;if(!rows)return;$('#inGo').disabled=true;
  for(let i=0;i<rows.length;i+=200){const {error}=await sb.from('kayit').upsert(rows.slice(i,i+200).map(r=>({koleksiyon:r.koleksiyon,id:String(r.id),veri:r.veri})));if(error){toast('İçeri alınamadı: '+error.message);$('#inGo').disabled=false;return}}
  window._imp=null;$('#inGo').hidden=true;$('#inGo').disabled=false;$('#inNote').textContent='';$('#inLbl').dataset.ok='';await loadAll();toast(rows.length+' kayıt içeri alındı')};
$('#signOut').onclick=async()=>{await sb.auth.signOut();location.reload()};

/* ---------- Giriş ve veri ---------- */
async function loadAll(){
  const {data,error}=await sb.from('kayit').select('koleksiyon,id,veri');
  if(error){$('#totalSub').textContent='Veriler okunamadı: '+error.message;return}
  S.kaynak={};S.varlik={};S.puan={};S.ayar=null;data.forEach(r=>apply(r.koleksiyon,r.id,r.veri));render();
}
function live(){
  sb.channel('kayit').on('postgres_changes',{event:'*',schema:'public',table:'kayit'},p=>{
    if(p.eventType==='DELETE'){const o=p.old||{};if(o.koleksiyon)apply(o.koleksiyon,o.id,null)}else{const n=p.new;apply(n.koleksiyon,n.id,n.veri)}
    if(!document.activeElement?.closest('#planForm'))$('#planForm').dataset.on='';render()}).subscribe();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')loadAll()});
}
async function start(){
  $('#login').hidden=true;document.body.classList.remove('out');
  $('#who').textContent=user.email;go();await loadAll();live();
}
let loginMail='';
$('#fMail').addEventListener('submit',async e=>{e.preventDefault();const em=$('#lMail').value.trim().toLowerCase();if(!em)return;const b=$('#lSend');b.disabled=true;
  const {error}=await sb.auth.signInWithOtp({email:em,options:{shouldCreateUser:false}});b.disabled=false;
  if(error){$('#lMsg').textContent=/signup|not allowed|not found/i.test(error.message)?'Bu e-posta uygulamaya tanımlı değil.':'Kod gönderilemedi: '+error.message;return}
  loginMail=em;$('#fMail').hidden=true;$('#fCode').hidden=false;$('#lMsg').textContent=em+' adresine bir kod gönderdik. Gelmezse spam klasörüne bak.';$('#lCode').focus()});
$('#fCode').addEventListener('submit',async e=>{e.preventDefault();const t=$('#lCode').value.replace(/\D/g,'');const b=$('#lGo');b.disabled=true;
  const {data,error}=await sb.auth.verifyOtp({email:loginMail,token:t,type:'email'});b.disabled=false;
  if(error){$('#lMsg').textContent='Kod geçersiz ya da süresi dolmuş.';return}user=data.user;start()});
$('#lBack').onclick=()=>{$('#fCode').hidden=true;$('#fMail').hidden=false;$('#lMsg').textContent=''};

(async()=>{
  if(!window.CFG||!window.supabase){$('#lMsg').textContent='Uygulama henüz kurulmadı.';return}
  sb=supabase.createClient(CFG.url,CFG.anon,{auth:{persistSession:true,autoRefreshToken:true}});
  const {data:{session}}=await sb.auth.getSession();
  if(session){user=session.user;start()}else{$('#login').hidden=false;document.body.classList.add('out')}
})();
}
