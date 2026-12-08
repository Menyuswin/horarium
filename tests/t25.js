// Calendar layer: .ics import (timed, all-day, UTC, multi-day, cancelled, out of window), day plan rows, overlap warning, free windows, clearing.
const {chromium}=require('playwright-core');const fs=require('fs');
(async()=>{
const b=await chromium.launch({executablePath:require('./env').CHROMIUM});
const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
await pg.goto(require('./env').URL);await pg.evaluate(()=>{if(!S.onboarded){S.onboarded=true;save();render()}});
const d=await pg.evaluate(()=>{const f=x=>ymd(x).replace(/-/g,"");const t=new Date();
  return{t:f(t),t1:f(addDays(t,1)),t3:f(addDays(t,3)),t20:f(addDays(t,20)),y:f(addDays(t,-1)),yday:ymd(addDays(t,-1)),today:today(),tom:ymd(addDays(t,1)),
    utcH:String(new Date(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate(),14,0)).getHours()).padStart(2,"0")}});
const ics=['BEGIN:VCALENDAR','VERSION:2.0','X-WR-CALNAME:Otthon',
 'BEGIN:VEVENT','UID:a1','DTSTART;TZID=Europe/Budapest:'+d.t+'T100000','DTEND;TZID=Europe/Budapest:'+d.t+'T104500','SUMMARY:Fogorvos\\, Dr. Kiss','CATEGORIES:Család','END:VEVENT',
 'BEGIN:VEVENT','UID:a2','DTSTART:'+d.t+'T140000Z','DURATION:PT30M','SUMMARY:UTC-s hívás','END:VEVENT',
 'BEGIN:VEVENT','UID:a3','DTSTART;VALUE=DATE:'+d.y,'DTEND;VALUE=DATE:'+d.t1,'SUMMARY:Konferencia','END:VEVENT',
 'BEGIN:VEVENT','UID:a4','DTSTART:'+d.t3+'T090000','DTEND:'+d.t3+'T100000','SUMMARY:Lemondott','STATUS:CANCELLED','END:VEVENT',
 'BEGIN:VEVENT','UID:a5','DTSTART:'+d.t20+'T090000','DTEND:'+d.t20+'T100000','SUMMARY:Messze','END:VEVENT',
 'BEGIN:VEVENT','UID:a6','DTSTART:'+d.t1+'T080000','DTEND:'+d.t1+'T083000','SUMMARY:Hosszú cím, amely','  folytatódik','END:VEVENT',
 'END:VCALENDAR'].join('\r\n');
const f=require('./env').out('cal.ics');fs.writeFileSync(f,ics);
await pg.click('[data-v="beall"]');await pg.evaluate(()=>document.querySelectorAll('details.sec').forEach(x=>{x.open=true;openSecs.add(x.dataset.sec)}));
await pg.setInputFiles('#cal-file',f);await pg.waitForTimeout(300);
const ev=await pg.evaluate(()=>S.cal.events);
ok((await pg.textContent('#app')).includes('Betöltöttük a naptáradat: 5 esemény'),'import message, 5 events in window, yesterday included ('+ev.length+')');
const den=ev.find(e=>e.title==='Fogorvos, Dr. Kiss');
ok(den&&den.date===d.today&&den.start==='10:00'&&den.plan===45&&den.cal==='Család','timed event with TZID, escaped comma, category');
const u=ev.find(e=>e.title==='UTC-s hívás');ok(u&&u.start===d.utcH+':00'&&u.plan===30&&u.cal==='Otthon','UTC time and DURATION, calendar name fallback');
ok(ev.filter(e=>e.title==='Konferencia').map(e=>e.date).join()===[d.yday,d.today].join(),'multi-day all-day event: both days, the past week is in the window');
ok(!ev.some(e=>/Lemondott|Messze/.test(e.title)),'cancelled and far events skipped');
ok(ev.some(e=>e.title==='Hosszú cím, amely folytatódik'&&e.date===d.tom),'folded line joined');
// day plan
await pg.click('[data-v="nap"]');
const app=await pg.textContent('#app');
ok(app.includes('Konferencia')&&app.includes('Fogorvos, Dr. Kiss')&&app.includes('10:00–10:45')&&app.includes('a naptáradból · Család'),'day plan shows calendar rows');
ok(await pg.evaluate(()=>document.querySelectorAll('.task.cal [data-act]').length===0),'calendar rows have no actions');
// overlap warning when a task lands on an event
await pg.evaluate(()=>{S.tasks.push({id:"x1",title:"Ütköző munka",mode:"munka",date:today(),start:"10:30",plan:30,done:0,completed:false});save();render()});
ok((await pg.textContent('#app')).includes('ütközik'),'task overlapping an event is marked');
ok(await pg.evaluate(()=>overlapFlash(overlaps(today(),"10:30",30,"x1")).includes('a naptáradban „Fogorvos, Dr. Kiss”')),'overlap message names the calendar event');
ok(await pg.evaluate(()=>!freeWindows(today(),7*60).some(([s,e])=>s<10*60+45&&e>10*60)),'free windows skip the event');
// carry over never touches events, reload keeps them
await pg.reload();ok(await pg.evaluate(()=>S.cal.events.length===5),'events persist after reload');
// a non-ics file is refused and keeps the old events
fs.writeFileSync(require('./env').out('nem.ics'),'hello');
await pg.click('[data-v="beall"]');await pg.evaluate(()=>document.querySelectorAll('details.sec').forEach(x=>{x.open=true;openSecs.add(x.dataset.sec)}));
await pg.setInputFiles('#cal-file',require('./env').out('nem.ics'));await pg.waitForTimeout(300);
ok((await pg.textContent('#app')).includes('nem naptárfájl')&&await pg.evaluate(()=>S.cal.events.length===5),'bad file refused');
await pg.click('[data-act="calclear"]');
ok(await pg.evaluate(()=>S.cal.events.length===0&&S.cal.loadedAt===0),'clear removes the calendar');
// old saved state without cal still loads
ok(await pg.evaluate(()=>{const n=normalize({tasks:[],settings:{}});return Array.isArray(n.cal.events)&&n.cal.loadedAt===0}),'normalize adds cal to old states');
ok(errs.length===0,'no page errors '+errs.join('|'));
await b.close()})();
