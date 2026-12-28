/* Sudeska: pengganti server dokumen ONLYOFFICE. Pesan pembuka, unduhan, dan gambar dijawab di browser oleh halaman induk (mulai.js). */
(function(){const P=parent,H={};const kirim=(t,d)=>setTimeout(()=>(H[t]||[]).forEach(f=>f(d)),0);
const io=()=>{const S={id:'sudeska',connected:true,on:(t,f)=>{(H[t]=H[t]||[]).push(f);return S},off:()=>S,once:(t,f)=>S.on(t,f),disconnect(){},connect(){},close(){},io:{on(){},off(){},opts:{query:{}},reconnectionAttempts(){},reconnectionDelay(){},reconnectionDelayMax(){}},
 emit:(t,m)=>{if(m)switch(m.type){
  case'auth':P.BERKAS_.then(B=>{kirim('message',{type:'auth',result:1,sessionId:'sudeska',sessionTimeConnect:Date.now(),participants:[{id:m.user.id+'1',idOriginal:m.user.id,username:m.user.username,indexUser:1,view:false,connectionId:'sudeska',isCloseCoAuthoring:false}],messages:[],locks:{},changes:[],changesIndex:0,indexUser:1,buildVersion:'10.0.0',buildNumber:1,licenseType:3,settings:{}});kirim('message',{type:'documentOpen',data:{type:'open',status:'ok',data:B}})});break;
  case'isSaveLock':kirim('message',{type:'saveLock',saveLock:false});break;
  case'saveChanges':kirim('message',{type:'unSaveLock',index:-1,time:Date.now(),syncChangesIndex:1});if(m.endSaveChanges!==false)P.TERSIMPAN_();break;
  case'getLock':{const o={};(m.block||[]).forEach(b=>{o[b.guid||b]={time:Date.now(),user:'sudeska1',block:b}});kirim('message',{type:'getLock',locks:o})}}return S}};
 AscCommon.getFile=u=>P.UNDUH_(u);kirim('connect');kirim('message',{type:'license',license:{type:3,buildNumber:1,buildVersion:'10.0.0',light:false,mode:0,rights:1,protectionSupport:true,isAnonymousSupport:true,liveViewerSupport:true,branding:false,customization:false,advancedApi:false}});return S};
window.io=io;
const X=XMLHttpRequest.prototype,buka=X.open,kir=X.send;
X.open=function(m,u,...r){const k=/\/(downloadas|upload|fonts)\/([^?]*)/.exec(u);this.sd_=k&&{k:k[1],n:decodeURIComponent(k[2]),q:new URL(u,location.href).searchParams};return buka.call(this,m,u,...r)};
X.send=function(d){const s=this.sd_;if(!s)return kir.call(this,d);const jawab=(st,v)=>{const def=(k,x)=>Object.defineProperty(this,k,{configurable:true,get:()=>x});def('readyState',4);def('status',st);def('statusText','OK');def('response',v);def('responseText',typeof v==='string'?v:'');for(const n of['onreadystatechange','onload'])try{this[n]&&this[n](new ProgressEvent('load'))}catch(e){console.error(e)}};
 P.LAYANI_(s,d).then(v=>v===undefined?kir.call(this,d):(jawab(200,v),s.k==='downloadas'&&/"filetype"/.test(v)&&kirim('message',{type:'documentOpen',data:JSON.parse(v)}))).catch(e=>{console.error(e);P.GAGAL_(e);jawab(500,'')})}})();
