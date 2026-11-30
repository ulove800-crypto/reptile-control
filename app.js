'use strict';
const URL_BROKER='wss://j76eeff6.ala.asia-southeast1.emqxsl.com:8084/mqtt';
const BASE='reptile/01/', topics=['telemetry','status','alarm'].map(x=>BASE+x);
const $=id=>document.getElementById(id); const put=(id,v)=>{$(id).textContent=v};
let client=null, connected=false, subscribed=false, telemetry=null,status=null,alarm=null, received=0, message='尚未登入';
function reset(){telemetry=status=alarm=null;received=0;subscribed=false;}
function render(){
 const now=Date.now(); const stamp=Number(telemetry?.timestamp)*1000;
 const age=Number.isFinite(stamp)?(now-stamp)/1000:Infinity;
 const fresh=connected&&subscribed&&received>0&&now-received<=15000&&age>=-10&&age<=15;
 const online=fresh&&status?.online===true;
 const valid=online&&telemetry?.valid===true&&Number.isFinite(telemetry.temperature)&&Number.isFinite(telemetry.humidity);
 const alarmAge=(now-Number(alarm?.timestamp)*1000)/1000;
 const alarmFresh=online&&Number.isFinite(alarmAge)&&alarmAge>=-10&&alarmAge<=15;
 const active=online&&(telemetry?.alarm===true||(alarmFresh&&alarm?.active===true));
 put('cloud','● '+message);$('cloud').className=connected&&subscribed?'good':'';
 put('online',!connected?'未知':status?.online===false?'離線':online?'在線':fresh?'狀態未知':'資料逾時／等待');$('online').className='pill '+(online?'good':'bad');
 put('version',status?.version??'--');put('temp',valid?telemetry.temperature.toFixed(2):'--');put('hum',valid?telemetry.humidity.toFixed(2):'--');
 put('sensor',alarmFresh?(alarm.message??'--'):valid?'資料有效':'未知');put('alarm',active?'異常':valid&&alarmFresh&&alarm.active===false&&telemetry.alarm===false?'無':'未知');put('failures',alarmFresh?(alarm.failures??'--'):'--');
 put('rssi',online&&Number.isFinite(telemetry.rssi)?telemetry.rssi+' dBm':'--');
 put('age',Number.isFinite(age)?(age< -10?'時間異常':Math.max(0,Math.floor(age))+' 秒前'):'--');put('stamp',Number.isFinite(stamp)?new Date(stamp).toLocaleString('zh-TW'):'--');
 const u=Number(telemetry?.uptime);put('uptime',online&&Number.isFinite(u)?Math.floor(u/3600)+' 小時 '+Math.floor(u%3600/60)+' 分 '+Math.floor(u%60)+' 秒':'--');
 const warning=active?'感測器異常：'+(alarmFresh?alarm.message:'請檢查裝置'):connected&&subscribed&&!online?'裝置離線、資料逾時或尚未收到完整狀態':online&&!valid?'感測器資料無效':'';
 $('warning').hidden=!warning;put('warning',warning);
}
$('form').addEventListener('submit',e=>{e.preventDefault();if(client)return;if(!window.mqtt){message='MQTT 程式庫未載入，請確認網路後重整';render();return;}
 const password=$('password').value; const username=$('user').value.trim();if(!username||!password)return;
 reset();message='連線中';$('login').hidden=true;$('logout').hidden=false;$('password').value='';
 const c=mqtt.connect(URL_BROKER,{username,password,clientId:'reptile_web_'+crypto.randomUUID().replaceAll('-','').slice(0,12),protocolVersion:4,clean:true,keepalive:30,connectTimeout:10000,reconnectPeriod:4000,resubscribe:false});client=c;
 c.on('connect',()=>{if(client!==c)return;reset();connected=true;message='已連線，訂閱中';c.subscribe(topics,{qos:0},(err,granted)=>{if(client!==c)return;subscribed=!err&&granted?.length===3&&granted.every(x=>x.qos===0);message=subscribed?'雲端連線正常':'訂閱失敗，請檢查權限';render();});render();});
 c.on('message',(topic,payload)=>{if(client!==c)return;try{const d=JSON.parse(payload.toString());if(!d||typeof d!=='object')return;if(topic===BASE+'telemetry'&&d.device==='reptile_01'){telemetry=d;received=Date.now();}else if(topic===BASE+'status'&&typeof d.online==='boolean'){status=d;}else if(topic===BASE+'alarm'){alarm=d;}render();}catch{}});
 c.on('close',()=>{if(client!==c)return;connected=false;subscribed=false;message='連線中斷，重新連線中';render();});c.on('error',err=>{if(client!==c)return;message='連線錯誤：'+err.message;render();});render();});
 $('logout').addEventListener('click',()=>{const c=client;client=null;if(c)c.end(true);connected=false;reset();message='尚未登入';$('login').hidden=false;$('logout').hidden=true;render();});
 setInterval(render,1000);document.addEventListener('visibilitychange',render);render();
 if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(console.warn);
