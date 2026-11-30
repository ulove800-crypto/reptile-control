'use strict';
(()=>{
const $=id=>document.getElementById(id), API='https://reptile-api.ulove800.workers.dev', STORE='reptile.push.admin.v1';
const types=[['HH','高高溫 HH'],['H','高溫 H'],['L','低溫 L'],['LL','低低溫 LL'],['RH_H','高濕度'],['RH_L','低濕度'],['SENSOR','感測器異常']];
for(const [value,label] of types){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.value=value;i.checked=true;i.name='pushType';l.append(i,document.createTextNode(label));$('pushTypes').append(l);}
try{$('pushAdmin').value=localStorage.getItem(STORE)||'';$('pushRemember').checked=!!$('pushAdmin').value;}catch{}
const supported=()=>window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function message(s){$('pushMessage').textContent=s;}
function permission(){const names={default:'尚未授權',granted:'已授權',denied:'已拒絕'};$('pushPermission').textContent=supported()?names[Notification.permission]:'目前環境不支援';$('pushInstall').textContent=installed()?'已從主畫面開啟':'iPhone 請先加入主畫面，再由主畫面開啟';}
function admin(){const k=$('pushAdmin').value.trim();if(k.length<32)throw Error('請輸入完整 PUSH_ADMIN_KEY');return k;}
function remember(k){try{if($('pushRemember').checked)localStorage.setItem(STORE,k);else localStorage.removeItem(STORE);}catch{}}
async function api(path,key,body){const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);try{const r=await fetch(API+'/api/push/'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+key,...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',redirect:'error',signal:c.signal});const j=await r.json();if(!r.ok||j.ok!==true)throw Error(r.status===401?'金鑰驗證失敗（401），請確認金鑰種類及內容':`API ${r.status}：${j.message||'請求失敗'}`);return j;}finally{clearTimeout(timer);}}
function bytes(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));}
async function registration(){if(!supported())throw Error('此瀏覽器不支援 Web Push，iPhone 請從主畫面開啟 PWA');let r=await navigator.serviceWorker.getRegistration();if(!r?.active)throw Error('背景服務尚未啟動，請重新開啟 APP');return r;}
function prefs(){return {types:[...document.querySelectorAll('input[name=pushType]:checked')].map(x=>x.value),clear:$('pushClear').checked};}
function showPrefs(p){if(!p)return;for(const x of document.querySelectorAll('input[name=pushType]'))x.checked=p.types?.includes(x.value)===true;$('pushClear').checked=p.clear===true;}
async function save(r,sub,k){const data=sub.toJSON();await api('subscribe',k,{endpoint:data.endpoint,keys:data.keys,preferences:prefs()});remember(k);$('pushSubscription').textContent='雲端已註冊';message('推播設定儲存成功，尚需實際通知驗收。');}
let busy=false;function action(id,fn){$(id).onclick=async()=>{if(busy)return;busy=true;for(const b of $('pushCard').querySelectorAll('button'))b.disabled=true;try{await fn();}catch(e){message(e.message||'操作失敗');}finally{busy=false;permission();for(const b of $('pushCard').querySelectorAll('button'))b.disabled=false;}};}
action('pushEnable',async()=>{const k=admin(),read=$('trendKey').value.trim();if(read.length<32)throw Error('請先設定 READ_KEY');if(!supported())throw Error('請在支援 Web Push 的環境操作');if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')throw Error('未取得通知權限');const r=await registration();const j=await api('key',read),key=bytes(j.public_key);if(key.length!==65||key[0]!==4)throw Error('公鑰格式不正確');let sub=await r.pushManager.getSubscription();if(sub){const old=sub.options.applicationServerKey;if(old&& (old.byteLength!==key.length||new Uint8Array(old).some((v,i)=>v!==key[i])))throw Error('公鑰已變更，請先取消原訂閱再啟用');}else sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});await save(r,sub,k);});
action('pushStatus',async()=>{const k=admin(),r=await registration(),s=await r.pushManager.getSubscription();if(!s){$('pushSubscription').textContent='未訂閱';message('此裝置尚未建立訂閱');return;}const j=await api('status',k,{endpoint:s.endpoint});$('pushSubscription').textContent=j.enabled?'雲端已註冊':'本機有訂閱，雲端未啟用';showPrefs(j.preferences);remember(k);message('訂閱狀態查詢完成');});
action('pushSave',async()=>{const k=admin(),r=await registration(),s=await r.pushManager.getSubscription();if(!s)throw Error('請先啟用推播');await save(r,s,k);});
action('pushRemove',async()=>{const k=admin(),r=await registration(),s=await r.pushManager.getSubscription();if(s){await api('unsubscribe',k,{endpoint:s.endpoint});await s.unsubscribe();}$('pushSubscription').textContent='未訂閱';message('已取消此裝置推播');});
action('pushForget',async()=>{try{localStorage.removeItem(STORE)}catch{}$('pushAdmin').value='';$('pushRemember').checked=false;message('已清除本機管理金鑰；既有推播訂閱不受影響。');});
permission();if(supported())navigator.serviceWorker.getRegistration().then(r=>r?.pushManager.getSubscription()).then(s=>{$('pushSubscription').textContent=s?'本機已訂閱，請查詢雲端狀態':'未訂閱';}).catch(()=>{});
})();
