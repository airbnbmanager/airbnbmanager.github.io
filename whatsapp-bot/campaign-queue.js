'use strict';
/** New Year poster campaign queue — owner approved 2027-01-01.
 * All 428 past guests, recent-first, deduped. Day1 cap 10, then 20/day.
 * 3-5 min random gap, window 11:00-20:00 IST (owner override for first
 * batch start), STOP opt-out permanent, strict circuit breaker: ANY send
 * failure / halt pauses until owner resumes. Sent keys persisted before
 * send so crash/restart can never double-send. Log keeps last4 only. */
const fs = require('fs'); const path = require('path');
function istParts(ts){const d=new Date(ts+5.5*3600*1000);return{dateStr:d.toISOString().slice(0,10),minutes:d.getUTCHours()*60+d.getUTCMinutes()};}
function phone10Of(v){const d=String(v||'').replace(/\D/g,'');return d.length>=10?d.slice(-10):'';}
class CampaignQueue{
 constructor(opts={}){this.now=opts.now||(()=>Date.now());this.random=opts.random||Math.random;this.logger=opts.logger||console;
  this.stateFile=opts.stateFile||null;this.setTimeoutFn=opts.setTimeoutFn||setTimeout;this.onStatus=opts.onStatus||(()=>{});
  this.minGapMs=3*60*1000;this.maxGapMs=5*60*1000;this.queue=[];this.sentKeys=new Set();this.optOuts=new Set();
  this.daily={date:istParts(this.now()).dateStr,count:0};this.lastSentAt=0;this.paused=null;this.sending=false;
  this._timer=null;this._sendFn=null;this._canSend=null;this.startDate=null;this.ownerTestSent=false;this.overrideUntil=0;
  this.log=[];this.stats={seeded:0,sent:0,failed:0,optOutBlocked:0,pauses:0};this._load();}
 _load(){if(!this.stateFile)return;try{const d=JSON.parse(fs.readFileSync(this.stateFile,'utf8'));
  this.queue=(d.queue||[]).filter(i=>i&&i.status==='queued');this.sentKeys=new Set(d.sentKeys||[]);
  this.optOuts=new Set(d.optOuts||[]);if(d.daily)this.daily=d.daily;this.lastSentAt=d.lastSentAt||0;
  this.paused=d.paused||null;this.startDate=d.startDate||null;this.ownerTestSent=!!d.ownerTestSent;
  this.overrideUntil=d.overrideUntil||0;this.log=d.log||[];this.stats=d.stats||this.stats;}catch(e){}}
 _save(){if(!this.stateFile)return;try{fs.mkdirSync(path.dirname(this.stateFile),{recursive:true});
  const tmp=this.stateFile+'.tmp';fs.writeFileSync(tmp,JSON.stringify({queue:this.queue,sentKeys:[...this.sentKeys],
  optOuts:[...this.optOuts],daily:this.daily,lastSentAt:this.lastSentAt,paused:this.paused,startDate:this.startDate,
  ownerTestSent:this.ownerTestSent,overrideUntil:this.overrideUntil,log:this.log.slice(-500),stats:this.stats}));
  fs.renameSync(tmp,this.stateFile);}catch(e){this.logger.warn('[CAMPAIGN] save failed',e.message);}}
 dailyCap(){return istParts(this.now()).dateStr===this.startDate?10:20;}
 seed(recipients){let added=0;const seen=new Set([...this.sentKeys,...this.queue.map(q=>q.phone10)]);
  for(const r of recipients){const p=phone10Of(r.phone);if(!p||seen.has(p)||this.optOuts.has(p))continue;seen.add(p);
   this.queue.push({phone10:p,name:String(r.name||'Guest'),lastCheckout:r.lastCheckout||'',status:'queued',queuedAt:new Date(this.now()).toISOString()});added++;}
  this.stats.seeded+=added;this._save();return added;}
 begin(ownerOverrideHours=2){if(!this.startDate)this.startDate=istParts(this.now()).dateStr;
  if(ownerOverrideHours)this.overrideUntil=this.now()+ownerOverrideHours*3600*1000;this.paused=null;this._save();this._pump();}
 markOptOut(phone){const p=phone10Of(phone);if(!p)return;this.optOuts.add(p);
  this.queue=this.queue.filter(q=>q.phone10!==p);this._save();}
 pause(reason){if(!this.paused){this.paused={reason:String(reason),at:new Date(this.now()).toISOString()};
  this.stats.pauses++;this.logger.error(`[CAMPAIGN] PAUSED: ${reason}. Owner resume required.`);this._save();}}
 resumeByOwner(){this.paused=null;this._save();this._pump();}
 start(sendFn,canSend){this._sendFn=sendFn;this._canSend=canSend||(()=>({ok:true}));this._pump();}
 isActiveWindow(){if(!this.queue.length||this.paused)return false;const m=istParts(this.now()).minutes;
  return this.now()<this.overrideUntil||(m>=660&&m<1200);}
 _windowWait(){if(this.now()<this.overrideUntil)return 0;const m=istParts(this.now()).minutes;
  if(m<660)return(660-m)*60000;if(m>=1200)return(1440-m+660)*60000;return 0;}
 _schedule(ms){if(this._timer)return;this._timer=this.setTimeoutFn(()=>{this._timer=null;this._pump();},ms);
  if(this._timer&&this._timer.unref)this._timer.unref();}
 _rollDay(){const t=istParts(this.now()).dateStr;if(this.daily.date!==t){this.daily={date:t,count:0};this._save();}}
 _pump(){if(!this._sendFn||this.sending||this._timer||this.paused)return;const item=this.queue[0];if(!item)return;
  const gate=this._canSend();if(!gate.ok){if(gate.halt){this.pause(gate.reason||'halt');return;}this._schedule(60000);return;}
  const ww=this._windowWait();if(ww>0){this._schedule(Math.min(ww,15*60000));return;}
  this._rollDay();if(this.daily.count>=this.dailyCap()){this._schedule(15*60000);return;}
  if(this.lastSentAt){const gap=this.minGapMs+this.random()*(this.maxGapMs-this.minGapMs);
   const wait=this.lastSentAt+gap-this.now();if(wait>0){this._schedule(wait);return;}}
  if(this.optOuts.has(item.phone10)){this.queue.shift();this.stats.optOutBlocked++;this._save();this._pump();return;}
  this.queue.shift();item.status='sending';this.sentKeys.add(item.phone10);this.sending=true;this._save();
  Promise.resolve().then(()=>this._sendFn(item)).then(()=>{
   this.daily.count++;this.lastSentAt=this.now();this.stats.sent++;item.status='sent';
   this.log.push({at:new Date(this.now()).toISOString(),last4:item.phone10.slice(-4),status:'sent',countToday:this.daily.count});
   this._save();try{this.onStatus(item,'sent');}catch(e){}
  }).catch(err=>{this.stats.failed++;item.status='failed';
   this.log.push({at:new Date(this.now()).toISOString(),last4:item.phone10.slice(-4),status:'failed',error:String(err&&err.message||err).slice(0,120)});
   this.pause('send_failure_'+String(err&&err.code||'error'));this._save();try{this.onStatus(item,'failed',err);}catch(e){}
  }).finally(()=>{this.sending=false;this._pump();});}
 snapshot(){this._rollDay();return{queued:this.queue.length,sentTotal:this.sentKeys.size,sentToday:this.daily.count,
  dailyCap:this.dailyCap(),startDate:this.startDate,paused:this.paused,optOuts:this.optOuts.size,
  ownerTestSent:this.ownerTestSent,activeWindow:this.isActiveWindow(),stats:{...this.stats},logTail:this.log.slice(-15)};}
}
module.exports={CampaignQueue,istParts,phone10Of};
