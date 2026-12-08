// Week overview from the bot's calendar file: focus sessions, swims, next-week toggle; sessions stay out of the day plan and overlaps.
const {chromium}=require('playwright-core');const fs=require('fs');
(async()=>{
const b=await chromium.launch({executablePath:require('./env').CHROMIUM});
const pg=await b.newPage({viewport:{width:390,height:844}});const errs=[];pg.on('pageerror',e=>errs.push(e.message));
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
await pg.goto(require('./env').URL);await pg.evaluate(()=>{if(!S.onboarded){S.onboarded=true;save();render()}});
await pg.click('[data-v="het"]');
ok((await pg.textContent('#app')).includes('„küldd a heti naptárt”'),'without a file: hint to ask the bot');
const d=await pg.evaluate(()=>{const w=weekDates(),f=x=>x.replace(/-/g,"");return{w,wf:w.map(f),next:f(ymd(addDays(parseD(w[0]),8))),nextD:ymd(addDays(parseD(w[0]),8)),today:today(),
  ti:w.indexOf(today())}});
const day=d.wf[d.ti];
const ics=['BEGIN:VCALENDAR','VERSION:2.0','X-WR-CALNAME:Naptár',
 'BEGIN:VEVENT','UID:s1@x','DTSTART:'+day+'T091000','DTEND:'+day+'T100000','SUMMARY:✓ 🏊 Úszás – Csillaghegy','CATEGORIES:Fókusz','END:VEVENT',
 'BEGIN:VEVENT','UID:f1@x','DTSTART:'+day+'T140000','DTEND:'+day+'T150000','SUMMARY:Ajánlat Rolandnak','CATEGORIES:Fókusz','END:VEVENT',
 'BEGIN:VEVENT','UID:m1@x','DTSTART:'+day+'T160000','DTEND:'+day+'T170000','SUMMARY:Megbeszélés','CATEGORIES:Nyugati','END:VEVENT',
 'BEGIN:VEVENT','UID:fokuszido-a@x','DTSTART:'+day+'T140200','DTEND:'+day+'T145000','SUMMARY:Ajánlat Rolandnak','CATEGORIES:Fókuszidő','X-HORARIUM-KIND:session','X-HORARIUM-OUTCOME:kész','END:VEVENT',
 'BEGIN:VEVENT','UID:fokuszido-b@x','DTSTART:'+day+'T161000','DTEND:'+day+'T163500','SUMMARY:Sajtóanyag','CATEGORIES:Fókuszidő','X-HORARIUM-KIND:session','X-HORARIUM-OUTCOME:nem kész','END:VEVENT',
 'BEGIN:VEVENT','UID:s2@x','DTSTART:'+d.next+'T090000','DTEND:'+d.next+'T110000','SUMMARY:🏊 Úszás – Csillaghegy','CATEGORIES:Fókusz','END:VEVENT',
 'BEGIN:VEVENT','UID:n1@x','DTSTART;VALUE=DATE:'+d.next,'DTEND;VALUE=DATE:'+d.next,'SUMMARY:Kiállítás','CATEGORIES:Család','END:VEVENT',
 'END:VCALENDAR'].join('\r\n');
const f=require('./env').out('week.ics');fs.writeFileSync(f,ics);
await pg.click('[data-v="beall"]');await pg.evaluate(()=>document.querySelectorAll('details.sec').forEach(x=>{x.open=true;openSecs.add(x.dataset.sec)}));
await pg.setInputFiles('#cal-file',f);await pg.waitForTimeout(300);
const ev=await pg.evaluate(()=>S.cal.events);
ok(await pg.evaluate(()=>view==="het"),'after loading, the Week tab opens');
let app=await pg.textContent('#app');
ok(app.includes('Betöltöttük a naptáradat: 5 esemény'),'message counts calendar events only, not sessions');
const s=ev.filter(e=>e.kind==='session');
ok(s.length===2&&s[0].outcome==='kész'&&s[0].plan===48&&s[1].outcome==='nem kész','sessions parsed with outcome and real length');
ok(app.includes('A heted a naptáradból'),'week overview heading');
ok(/🏊 Úszás\s*1 \/ 3/.test(app),'swims this week: 1 / 3 (✓ block)');
ok(/🎯 Fókusz\s*2 blokk\s*1,2 ó, ebből 1 kész/.test(app),'focus: 2 sessions, 73 min, 1 done');
ok(await pg.evaluate(()=>!!document.querySelector('.chart[aria-label="Fókuszidő naponta"]')),'per-day focus chart');
ok(app.includes('Megbeszélés')&&app.includes('· Nyugati')&&app.includes('🎯 2 fókusz, 73 p'),'day list with events and the day focus line');
ok(await pg.evaluate(()=>document.querySelectorAll('.calwk li.fk').length===2&&document.querySelectorAll('.calwk li.ok').length===1),'Fókusz blocks marked, done one dimmed');
ok(await pg.evaluate(()=>document.querySelectorAll('.calwk .cwd').length===7),'seven days listed');
// next week
await pg.click('[data-act="calweek"]');app=await pg.textContent('#app');
ok(app.includes('Jövő hét a naptáradból')&&/🏊 Úszás\s*0 \/ 3\s*1 betervezve/.test(app)&&app.includes('Kiállítás'),'next week: planned swim and all-day event');
await pg.click('[data-act="calweek"]');ok((await pg.textContent('#app')).includes('A heted a naptáradból'),'back to this week');
// sessions never enter the day plan or overlap checks
await pg.click('[data-v="nap"]');
const dayOff=d.ti>=0?0:0;
app=await pg.textContent('#app');
ok(!app.includes('Sajtóanyag'),'day plan does not show focus sessions ('+dayOff+')');
ok(await pg.evaluate(()=>!overlaps(today(),"16:20",10,"zz").some(x=>/Sajtóanyag/.test(x.title))),'sessions are not busy time');
ok(await pg.evaluate(()=>overlaps(today(),"16:20",10,"zz").some(x=>/Megbeszélés/.test(x.title))),'real events still are');
// settings count and stale note
await pg.click('[data-v="beall"]');await pg.evaluate(()=>document.querySelectorAll('details.sec').forEach(x=>{x.open=true;openSecs.add(x.dataset.sec)}));
ok(/5 eseményt látsz a naptáradból/.test(await pg.textContent('#app')),'settings count without sessions');
await pg.evaluate(()=>{S.cal.loadedAt=Date.now()-9*864e5;save();view="het";render()});
ok((await pg.textContent('#app')).includes('9 napja töltötted be'),'stale file note after a week');
// survives normalize (reload)
await pg.reload();await pg.waitForTimeout(300);
ok(await pg.evaluate(()=>S.cal.events.filter(e=>e.kind==='session').length===2),'sessions survive reload');
// the real file the bot builds
const real='/tmp/claude-1000/s/138074540949/scratchpad/minta2.ics';
if(fs.existsSync(real)){const n=await pg.evaluate(t=>{const r=parseIcs(t);return r&&r.length},fs.readFileSync(real,'utf8'));ok(n!==null,'the bot\'s own file parses ('+n+' rows in window)')}
await pg.screenshot({path:require('./env').out('t26.png'),fullPage:true});
ok(errs.length===0,'no page errors '+errs.join('; '));
await b.close()})();
