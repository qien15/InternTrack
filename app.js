const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateString=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur'}).format(d);
const today=()=>dateString(new Date());
function monday(value=today()){const d=new Date(value+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return dateString(d)}
function endWeek(start){const d=new Date(start+'T12:00:00');d.setDate(d.getDate()+6);return dateString(d)}
const blank=()=>({profile:{},logs:[],weeks:{},applications:[],tasks:[],experience:[],report:{Introduction:'',Activities:'',Challenges:'','Learning outcomes':'',Conclusion:''}});
let data;try{data=JSON.parse(localStorage.getItem('interntrack-v1'))||blank()}catch{data=blank()}
data.attendance ||= []; data.feedback ||= [];
let page='dashboard',week=monday(),search='';
const pages={dashboard:'Your internship, in focus.',attendance:'Every workday, accounted for.',progress:'See how far you have come.',feedback:'Turn feedback into progress.',tasks:'One task at a time.',profile:'Your internship details.',logs:'Capture today’s progress.',weekly:'Turn days into a story.',report:'Build your final report.',experience:'Keep what you accomplished.'};
const labels={dashboard:'Dashboard',attendance:'Attendance',progress:'Internship progress',feedback:'Supervisor feedback',tasks:'Tasks & deadlines',profile:'Internship profile',logs:'Daily log',weekly:'Weekly logbook',report:'Final report',experience:'Experience bank'};
function save(){localStorage.setItem('interntrack-v1',JSON.stringify(data))}
function notify(message){$('notice').textContent=message}
function field(name,label,value='',type='text',required=false){return '<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+(required?'required':'')+'></label>'}
function text(name,label,value='',required=false){return '<label>'+label+'<textarea name="'+name+'" '+(required?'required':'')+'>'+esc(value)+'</textarea></label>'}
function select(name,label,values,value){return '<label>'+label+'<select name="'+name+'">'+values.map(v=>'<option '+(value===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'}
function openForm(title,html,submit){
 $('dialogTitle').textContent=title;$('fields').innerHTML=html;$('error').textContent='';
 $('form').onsubmit=async e=>{e.preventDefault();const button=e.submitter;try{if(button)button.disabled=true;await submit(Object.fromEntries(new FormData(e.target)));save();$('dialog').close();render()}catch(err){$('error').textContent=err.message}finally{if(button)button.disabled=false}};
 $('dialog').showModal();
}
function render(){
 $('title').textContent=pages[page];
 $('subtitle').textContent=data.profile.company?data.profile.company+' · '+(data.profile.position||'Internship'):'Your work journal, attendance and internship achievements in one place.';
 $('nav').innerHTML=Object.entries(labels).map(([id,label])=>'<button data-page="'+id+'" class="'+(page===id?'active':'')+'">'+label+'</button>').join('');
 ({dashboard:dashboard,attendance:attendance,progress:progress,feedback:feedback,tasks:tasks,profile:profile,logs:logs,weekly:weekly,report:report,experience:experience})[page]();
 document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page=b.dataset.page;notify('');render()});
}
function dashboard(){
 const entries=data.logs.filter(l=>l.date>=monday()&&l.date<=today()),pending=data.tasks.filter(t=>!t.done).sort((a,b)=>a.date.localeCompare(b.date));
 $('view').innerHTML='<div class="stats">'+[[data.attendance.filter(a=>a.status==='Present').length,'Days attended'],[pending.length,'Open tasks'],[entries.length,'Entries this week']].map(([n,label])=>'<div class="stat">'+label+'<strong>'+n+'</strong></div>').join('')+'</div>'+progressSummary()+'<div class="grid"><section class="panel"><div class="row"><h2>Next on your list</h2><button data-page="tasks">View all</button></div>'+pending.slice(0,4).map(t=>'<div class="task"><div><strong>'+esc(t.title)+'</strong><br><small class="'+(t.date<today()?'danger':'')+'">'+esc(t.date)+(t.time?' · '+t.time:'')+' · '+esc(t.type)+'</small></div></div>').join('')+(pending.length?'':'<p class="muted">No pending tasks. Add your next meeting or submission deadline.</p>')+'</section><section class="panel"><h2>Make a note of today</h2><p class="muted">Save what you worked on while the details are fresh.</p><button class="primary" id="quick">＋ Add daily entry</button><p>This week · '+monday()+' to '+endWeek(monday())+'</p><button data-page="weekly">'+(data.weeks[monday()]?'Edit weekly draft':'Prepare weekly draft')+'</button></section></div>';
 $('quick').onclick=()=>editLog();
}
function profile(){
 const p=data.profile;
 $('view').innerHTML='<section class="panel"><h2>Internship profile</h2><form id="profileForm"><div class="grid">'+field('studentName','Student name (for PDF)',p.studentName)+field('studentId','Student ID (for PDF)',p.studentId)+field('school','School (for PDF)',p.school)+field('company','Company',p.company,'text',true)+field('position','Position',p.position,'text',true)+field('department','Department',p.department)+field('supervisor','Supervisor',p.supervisor)+field('start','Start date',p.start,'date')+field('end','End date',p.end,'date')+'</div><button class="primary">Save profile</button></form></section>';
 $('profileForm').onsubmit=e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.target));if(p.start&&p.end&&p.end<p.start){notify('End date must be on or after start date.');return}data.profile=p;save();render();notify('Internship profile saved.')};
}
function editLog(log){
 openForm(log?'Edit daily entry':'Add daily entry',field('date','Date',log?.date||today(),'date',true)+text('work','What did you work on?',log?.work,true)+text('learned','What did you learn?',log?.learned)+text('challenge','Challenges',log?.challenge)+text('solution','How did you address them?',log?.solution)+text('next','Next steps',log?.next)+'<h3>Photos & files</h3><p class="muted">Stored on this browser only. Up to 5 files per entry, 10 MB each.</p><div>'+ (log?.attachments||[]).map(a=>'<label class="check"><input type="checkbox" name="remove_'+a.id+'"> Remove '+esc(a.name)+'</label>').join('')+'</div><label>Add photos or files<input id="attachments" type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.xlsx,.csv"></label>',async v=>{
  if(!v.work.trim())throw Error('Describe your work for the day.');
  const existing=(log?.attachments||[]).filter(a=>!v['remove_'+a.id]);
  const files=[...$('attachments').files];
  if(existing.length+files.length>5)throw Error('Keep at most 5 attachments per entry.');
  if(files.some(f=>f.size>10*1024*1024))throw Error('Each file must be 10 MB or smaller.');
  const added=files.map(f=>({id:crypto.randomUUID(),name:f.name,type:f.type,size:f.size}));
  await fileTransaction(added.map((a,i)=>({id:a.id,blob:files[i]})),(log?.attachments||[]).filter(a=>v['remove_'+a.id]).map(a=>a.id));
  for(const k of Object.keys(v))if(k.startsWith('remove_')||k==='attachments')delete v[k];
  v.attachments=[...existing,...added];
  if(log)Object.assign(log,v);else data.logs.push({id:crypto.randomUUID(),...v});
 });
}
function logs(){
 const list=[...data.logs].sort((a,b)=>b.date.localeCompare(a.date));
 $('view').innerHTML='<div class="row"><h2>Your work journal</h2><button class="primary" id="addLog">＋ Add entry</button></div><label>Find a date<input type="date" id="logDate"></label><div id="logList"></div>';
 function draw(date=''){
  $('logList').innerHTML=list.filter(l=>!date||l.date===date).map(l=>'<article class="card"><div class="row"><span class="pill">'+l.date+'</span><button data-editlog="'+l.id+'">Edit entry</button></div><p>'+esc(l.work)+'</p>'+(l.learned?'<h3>Learning</h3><p>'+esc(l.learned)+'</p>':'')+(l.challenge?'<h3>Challenge</h3><p>'+esc(l.challenge)+'</p>':'')+(l.solution?'<h3>Solution</h3><p>'+esc(l.solution)+'</p>':'')+(l.next?'<h3>Next steps</h3><p>'+esc(l.next)+'</p>':'')+attachmentHTML(l)+'<button data-achievement="'+l.id+'">Save an achievement</button></article>').join('')||'<div class="panel empty">No entries yet. Start with one thing you worked on today.</div>';
  document.querySelectorAll('[data-download-file]').forEach(b=>b.onclick=()=>downloadAttachment(b.dataset.downloadFile));
  document.querySelectorAll('[data-preview-file]').forEach(b=>b.onclick=()=>downloadAttachment(b.dataset.previewFile,true));
  document.querySelectorAll('[data-editlog]').forEach(b=>b.onclick=()=>editLog(data.logs.find(l=>l.id===b.dataset.editlog)));
  document.querySelectorAll('[data-achievement]').forEach(b=>b.onclick=()=>editExperience(null,data.logs.find(l=>l.id===b.dataset.achievement)));
 }
 document.querySelectorAll('[data-download-file]').forEach(b=>b.onclick=()=>downloadAttachment(b.dataset.downloadFile));
 draw();$('logDate').onchange=e=>draw(e.target.value);$('addLog').onclick=()=>editLog();
}
function draft(start){
 const entries=data.logs.filter(l=>l.date>=start&&l.date<=endWeek(start)).sort((a,b)=>a.date.localeCompare(b.date));
 return entries.length?'Weekly internship log · '+start+' to '+endWeek(start)+'\n\n'+entries.map(l=>l.date+'\nWork completed\n'+l.work+(l.learned?'\nLearning\n'+l.learned:'')+(l.challenge?'\nChallenges\n'+l.challenge:'')+(l.solution?'\nSolutions\n'+l.solution:'')+(l.next?'\nNext steps\n'+l.next:'')).join('\n\n'):'';
}
function printWeeklyLogbook(){
 const content = $('draft').value.trim();
 if (!content) {
  notify('Add some text to your weekly draft before exporting.');
  $('draft').focus();
  return;
 }
 const p = data.profile;
 const details = [
  ['Student', p.studentName], ['Student ID', p.studentId], ['School', p.school],
  ['Company', p.company], ['Position', p.position], ['Department', p.department],
  ['Supervisor', p.supervisor]
 ].filter(([, value]) => value && value.trim());
 $('weekly-print').innerHTML = '<h1>Weekly internship logbook</h1>'+
  '<p class="print-period">'+esc(week)+' to '+esc(endWeek(week))+'</p>'+
  (details.length ? '<dl>'+details.map(([label, value]) =>
    '<div><dt>'+label+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>' : '')+
  '<div class="print-draft">'+esc(content)+'</div>';
 document.body.classList.add('printing-week');
 const originalTitle = document.title;
 document.title = 'InternTrack-Weekly-Logbook-'+week;
 try {
  window.print();
 } finally {
  document.title = originalTitle;
  document.body.classList.remove('printing-week');
  $('weekly-print').textContent = '';
 }
}
function weekly(){
 const entries=data.logs.filter(l=>l.date>=week&&l.date<=endWeek(week));
 $('view').innerHTML='<section class="panel"><div class="row"><h2>Weekly logbook</h2><span class="pill">'+entries.length+' source entries</span></div><label>Choose a date in the week<input id="week" type="date" value="'+week+'"></label><p class="muted">'+week+' to '+endWeek(week)+'. Build a draft from daily entries, then edit the wording for your school logbook.</p><div class="actions"><button id="generate">Build from daily logs</button></div><label>Editable weekly draft<textarea class="draft" id="draft">'+esc(data.weeks[week]||'')+'</textarea></label><div class="actions"><button class="primary" id="saveWeek">Save draft</button><button id="copyWeek">Copy draft</button><button id="printWeek">Print / Save as PDF</button></div><small>Export the current text and the details saved in Internship profile.</small></section>';
 $('week').onchange=e=>{if(e.target.value){week=monday(e.target.value);render()}};
 $('generate').onclick=()=>{if(!entries.length){notify('Add daily entries for this week first.');return}if($('draft').value.trim()&&!confirm('Replace the current text with a fresh draft from daily logs?'))return;$('draft').value=draft(week);notify('Draft assembled. Edit it before saving or copying.')};
 $('saveWeek').onclick=()=>{data.weeks[week]=$('draft').value;save();notify('Weekly draft saved.')};
 $('copyWeek').onclick=()=>copy($('draft').value);
 $('printWeek').onclick=printWeeklyLogbook;
}
async function copy(value){if(!value.trim()){notify('Add some text first.');return}try{await navigator.clipboard.writeText(value);notify('Copied to clipboard.')}catch{openForm('Copy this text',text('copy','Select and copy',value),()=>{});document.querySelector('#fields textarea').select();notify('Press Ctrl+C or Command+C to copy.')}}
function editTask(t,app=''){
 const options='';
 openForm(t?'Edit task':'Add task',field('title','Task',t?.title,'text',true)+select('type','Type',['Report deadline','Supervisor meeting','School submission','Other'],t?.type||'Report deadline')+field('date','Due date',t?.date||today(),'date',true)+field('time','Time (optional)',t?.time,'time')+options+field('location','Meeting link or location',t?.location)+text('notes','Preparation / notes',t?.notes),v=>{if(!v.title.trim())throw Error('Enter a task title.');if(t)Object.assign(t,v);else data.tasks.push({id:crypto.randomUUID(),done:false,...v})});
}
function tasks(){
 const groups={'Overdue':t=>!t.done&&t.date<today(),'Today':t=>!t.done&&t.date===today(),'Upcoming':t=>!t.done&&t.date>today(),'Completed':t=>t.done};
 $('view').innerHTML='<div class="row"><h2>Tasks & deadlines</h2><button class="primary" id="addTask">＋ Add task</button></div><div class="grid">'+Object.entries(groups).map(([name,filter])=>'<section class="panel"><h3>'+name+'</h3>'+[...data.tasks].filter(filter).sort((a,b)=>a.date.localeCompare(b.date)).map(t=>'<div class="task"><input aria-label="Complete '+esc(t.title)+'" type="checkbox" data-done="'+t.id+'" '+(t.done?'checked':'')+'><div><strong>'+esc(t.title)+'</strong><br><small>'+t.date+' '+esc(t.time)+' · '+esc(t.type)+'</small><br><small>'+esc(t.location)+'</small><p>'+esc(t.notes)+'</p></div><button data-task="'+t.id+'">Edit</button></div>').join('')+'</section>').join('')+'</div>';
 $('addTask').onclick=()=>editTask();
 document.querySelectorAll('[data-done]').forEach(b=>b.onchange=()=>{data.tasks.find(t=>t.id===b.dataset.done).done=b.checked;save();render()});
 document.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>editTask(data.tasks.find(t=>t.id===b.dataset.task)));
}
function report(){
 $('view').innerHTML='<div class="grid"><section class="panel"><h2>Report draft</h2><form id="reportForm">'+Object.entries(data.report).map(([name,value])=>text(name,name,value)).join('')+'<div class="actions"><button class="primary">Save report</button><button type="button" id="copyReport">Copy report</button></div></form></section><section class="panel"><h2>Bring in your work</h2><p class="muted">Select a saved weekly draft and choose where to add it. Edit the imported text to suit your report.</p><label>Saved week<select id="sourceWeek">'+Object.keys(data.weeks).filter(k=>data.weeks[k].trim()).sort().map(k=>'<option>'+k+'</option>').join('')+'</select></label><label>Report section<select id="targetSection">'+Object.keys(data.report).map(k=>'<option>'+k+'</option>').join('')+'</select></label><button id="importWeek">Add weekly draft</button></section></div>';
 function readReport(){data.report=Object.fromEntries(new FormData($('reportForm')))}
 $('reportForm').onsubmit=e=>{e.preventDefault();readReport();save();notify('Report saved.')};
 $('copyReport').onclick=()=>{readReport();save();copy(Object.entries(data.report).map(([name,v])=>name+'\n'+v).join('\n\n'))};
 $('importWeek').onclick=()=>{const source=$('sourceWeek').value;if(!source){notify('Save a weekly draft first.');return}const area=$('reportForm').elements[$('targetSection').value];area.value+=(area.value?'\n\n':'')+data.weeks[source];notify('Weekly draft added. Edit the report text and save.')};
}
function editExperience(item,log){
 openForm(item?'Edit achievement':'Save an achievement',field('title','Achievement title',item?.title||'','text',true)+text('contribution','What did you personally do?',item?.contribution||log?.work,true)+field('tools','Tools / technologies',item?.tools)+text('outcome','What was completed or improved?',item?.outcome||log?.learned),v=>{if(!v.title.trim()||!v.contribution.trim())throw Error('Enter a title and personal contribution.');if(item)Object.assign(item,v);else data.experience.push({id:crypto.randomUUID(),...v})});
}
function experience(){
 $('view').innerHTML='<div class="row"><h2>Experience bank</h2><button class="primary" id="addExperience">＋ Add achievement</button></div><div class="grid">'+(data.experience.map(item=>'<article class="card"><h3>'+esc(item.title)+'</h3><p>'+esc(item.contribution)+'</p><p class="muted">'+esc(item.tools)+'</p><p>'+esc(item.outcome)+'</p><div class="actions"><button data-exp="'+item.id+'">Edit</button><button data-copyexp="'+item.id+'">Copy for resume</button></div></article>').join('')||'<div class="panel empty">Save work you are proud of here, or create an achievement from a daily entry.</div>')+'</div>';
 $('addExperience').onclick=()=>editExperience();
 document.querySelectorAll('[data-exp]').forEach(b=>b.onclick=()=>editExperience(data.experience.find(x=>x.id===b.dataset.exp)));
 document.querySelectorAll('[data-copyexp]').forEach(b=>b.onclick=()=>{const x=data.experience.find(x=>x.id===b.dataset.copyexp);copy([x.contribution,x.tools?'Tools: '+x.tools:'',x.outcome].filter(Boolean).join('\n'))});
}
function calendarDays(start,end){const list=[];if(!start||!end||end<start)return list;for(let d=new Date(start+'T12:00:00');dateString(d)<=end;d.setDate(d.getDate()+1)){list.push(dateString(d));if(list.length>3660)break}return list}
function progressSummary(){
 const p=data.profile;if(!p.start||!p.end)return '<section class="panel progress-panel"><h2>Internship progress</h2><p>Add your start and end dates in Internship profile to see your progress.</p><button data-page="profile">Set internship dates</button></section>';
 const days=calendarDays(p.start,p.end),work=days.filter(d=>![0,6].includes(new Date(d+'T12:00:00').getDay())&&!data.attendance.some(a=>a.date===d&&a.status==='Public holiday'));
 const elapsed=days.filter(d=>d<=today()).length,percent=Math.round(elapsed/days.length*100)||0,passed=work.filter(d=>d<=today()).length,remaining=days.filter(d=>d>today()).length,attended=data.attendance.filter(a=>a.status==='Present'&&a.date>=p.start&&a.date<=p.end&&a.date<=today()).length;
 const current=today()<p.start?'Not started':today()>p.end?'Internship completed':'Week '+(Math.floor((Date.parse(today())-Date.parse(p.start))/604800000)+1)+' of '+Math.ceil(days.length/7);
 return '<section class="panel progress-panel"><div class="row"><h2>'+current+'</h2><strong>'+percent+'% of dates elapsed</strong></div><progress max="100" value="'+percent+'">'+percent+'%</progress><p>'+p.start+' to '+p.end+'</p><div class="stats"><div>'+passed+' / '+work.length+'<br>Scheduled workdays elapsed</div><div>'+attended+'<br>Recorded days attended</div><div>'+remaining+'<br>Calendar days remaining</div></div><small>Scheduled workdays use Monday–Friday, excluding public holidays you record. Leave and sick leave are not counted as attendance. Today is included in elapsed days.</small></section>';
}
function progress(){$('view').innerHTML=progressSummary()+'<section class="panel"><h2>Your attendance breakdown</h2><div class="stats">'+['Present','Leave','Sick leave','Public holiday'].map(status=>'<div>'+esc(status)+'<strong>'+data.attendance.filter(a=>a.status===status&&(!data.profile.start||a.date>=data.profile.start)&&(!data.profile.end||a.date<=data.profile.end)).length+'</strong></div>').join('')+'</div><button data-page="attendance">Manage attendance</button></section>'}
function hours(a){if(a.status!=='Present'||!a.start||!a.end)return '—';let minutes=(Date.parse('2000-01-01T'+a.end)-Date.parse('2000-01-01T'+a.start))/60000;if(minutes<=0)minutes+=1440;return Math.max(0,(minutes-Number(a.breakMinutes||0))/60).toFixed(1)+' h'}
function editAttendance(a){openForm(a?'Edit attendance':'Record attendance',field('date','Date',a?.date||today(),'date',true)+select('status','Status',['Present','Leave','Sick leave','Public holiday'],a?.status||'Present')+'<p class="muted">Work times are optional and only apply to Present. An end time earlier than the start means an overnight shift.</p><div class="grid">'+field('start','Start time',a?.start,'time')+field('end','End time',a?.end,'time')+'</div>'+field('breakMinutes','Unpaid break (minutes)',a?.breakMinutes||'0','number')+text('notes','Notes',a?.notes),v=>{
 if(data.attendance.some(x=>x!==a&&x.date===v.date))throw Error('This date already has a record. Edit that record instead.');
 if(Number(v.breakMinutes)<0||!Number.isFinite(Number(v.breakMinutes)))throw Error('Enter a valid break duration.');
 if(v.status==='Present'&&!!v.start!==!!v.end)throw Error('Enter both start and end times, or leave both blank.');
 if(v.status==='Present'&&v.start&&v.end){let m=(Date.parse('2000-01-01T'+v.end)-Date.parse('2000-01-01T'+v.start))/60000;if(m<=0)m+=1440;if(Number(v.breakMinutes)>=m)throw Error('Break must be shorter than the shift.');}
 if(v.status!=='Present'){v.start='';v.end='';v.breakMinutes='0'}if(a)Object.assign(a,v);else data.attendance.push(v);
 })}
function attendance(){
 $('view').innerHTML='<div class="row"><h2>Attendance record</h2><button class="primary" id="addAttendance">Record day</button></div><p class="muted">One record per date. Mark public holidays to exclude them from your scheduled workday total.</p><label>Filter by month<input type="month" id="attendanceMonth"></label><div id="attendanceList"></div>';
 function draw(month=''){$('attendanceList').innerHTML=[...data.attendance].filter(a=>!month||a.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date)).map(a=>'<article class="card"><div class="row"><h3>'+a.date+'</h3><span class="pill">'+esc(a.status)+'</span></div><p>'+(a.status==='Present'?(a.start?esc(a.start)+'–'+esc(a.end)+' · '+hours(a)+' net':'Times not recorded'):'No work hours')+'</p><p>'+esc(a.notes)+'</p><div class="actions"><button data-attendance="'+a.date+'">Edit</button><button data-delete-attendance="'+a.date+'">Delete</button></div></article>').join('')||'<section class="panel empty">No attendance records for this period.</section>';document.querySelectorAll('[data-attendance]').forEach(b=>b.onclick=()=>editAttendance(data.attendance.find(a=>a.date===b.dataset.attendance)));document.querySelectorAll('[data-delete-attendance]').forEach(b=>b.onclick=()=>{if(confirm('Delete this attendance record?')){data.attendance=data.attendance.filter(a=>a.date!==b.dataset.deleteAttendance);save();draw($('attendanceMonth').value)}})}draw();$('attendanceMonth').onchange=e=>draw(e.target.value);$('addAttendance').onclick=()=>editAttendance();
}
function editFeedback(f){openForm(f?'Edit feedback':'Record supervisor feedback',field('date','Feedback date',f?.date||today(),'date',true)+field('supervisor','Supervisor name',f?.supervisor||data.profile.supervisor)+text('comments','Feedback received',f?.comments,true)+text('action','Improvement / follow-up action',f?.action)+field('due','Follow-up date (optional)',f?.due,'date'),v=>{if(!v.comments.trim())throw Error('Enter the feedback received.');if(f)Object.assign(f,v);else data.feedback.push({id:crypto.randomUUID(),done:false,...v})})}
function feedback(){
 $('view').innerHTML='<div class="row"><h2>Supervisor feedback</h2><button class="primary" id="addFeedback">Record feedback</button></div><p class="muted">Your own record of comments and follow-up actions. This does not send anything to your supervisor.</p>'+([...data.feedback].sort((a,b)=>b.date.localeCompare(a.date)).map(f=>'<article class="card"><div class="row"><h3>'+esc(f.supervisor||'Supervisor')+' · '+f.date+'</h3><span class="pill">'+(f.done?'Completed':'To follow up')+'</span></div><p>'+esc(f.comments)+'</p>'+(f.action?'<h3>Next action</h3><p>'+esc(f.action)+'</p>':'')+(f.due?'<p class="'+(!f.done&&f.due<today()?'danger':'')+'">Follow-up: '+f.due+'</p>':'')+'<div class="actions"><button data-feedback="'+f.id+'">Edit</button><button data-feedback-done="'+f.id+'">'+(f.done?'Reopen':'Mark completed')+'</button><button data-feedback-delete="'+f.id+'">Delete</button></div></article>').join('')||'<section class="panel empty">Record comments from your next supervisor meeting.</section>');
 $('addFeedback').onclick=()=>editFeedback();document.querySelectorAll('[data-feedback]').forEach(b=>b.onclick=()=>editFeedback(data.feedback.find(f=>f.id===b.dataset.feedback)));document.querySelectorAll('[data-feedback-done]').forEach(b=>b.onclick=()=>{const f=data.feedback.find(f=>f.id===b.dataset.feedbackDone);f.done=!f.done;save();render()});document.querySelectorAll('[data-feedback-delete]').forEach(b=>b.onclick=()=>{if(confirm('Delete this feedback?')){data.feedback=data.feedback.filter(f=>f.id!==b.dataset.feedbackDelete);save();render()}});
}
function fileDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('interntrack-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Attachment storage is unavailable in this browser.'))})}
async function fileTransaction(add,remove){if(!add.length&&!remove.length)return;const db=await fileDB();try{await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite'),store=tx.objectStore('files');for(const f of add)store.put(f);for(const id of remove)store.delete(id);tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(Error('Could not save attachments. Check your browser storage space.'))})}finally{db.close()}}
async function downloadAttachment(id,preview=false){try{const db=await fileDB();const record=await new Promise((resolve,reject)=>{const r=db.transaction('files').objectStore('files').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=reject});db.close();if(!record)throw Error('File not found in this browser.');const meta=data.logs.flatMap(l=>l.attachments||[]).find(a=>a.id===id),url=URL.createObjectURL(record.blob);if(preview&&meta.type.startsWith('image/')){openForm(meta.name,'<img class="attachment-preview" src="'+url+'" alt="'+esc(meta.name)+'">',()=>{});$('dialog').addEventListener('close',()=>URL.revokeObjectURL(url),{once:true})}else{const link=document.createElement('a');link.href=url;link.download=meta.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}catch(e){notify(e.message||'Could not open file.')}}
function attachmentHTML(l){return (l.attachments||[]).length?'<h3>Photos & files</h3><div class="attachments">'+l.attachments.map(a=>'<div><strong>'+esc(a.name)+'</strong> <small>'+Math.ceil(a.size/1024)+' KB</small><div class="actions">'+(a.type.startsWith('image/')?'<button data-preview-file="'+a.id+'">View photo</button>':'')+'<button data-download-file="'+a.id+'">Download</button></div></div>').join('')+'</div>':''}

$('close').onclick=()=>$('dialog').close();
$('demo').onclick=()=>{
 if(!confirm('Load example records alongside your existing work?'))return;
 if(data.logs.some(l=>l.id==='example-log')){notify('Example records are already loaded.');return}
 if(!data.profile.company){const end=new Date(today()+'T12:00:00');end.setDate(end.getDate()+84);data.profile={company:'Example Studio',position:'Web Development Intern',department:'IT',supervisor:'Alex',start:today(),end:dateString(end)};}
 data.logs.push({id:'example-log',date:today(),work:'Created a responsive contact form for the company website.',learned:'Practised form validation and responsive CSS layouts.',challenge:'The form overflowed on narrow screens.',solution:'Adjusted the grid layout and verified the fields at mobile widths.',next:'Review the form with my supervisor.'});
 data.tasks.push({id:crypto.randomUUID(),title:'Review contact form with supervisor',type:'Follow-up',date:today(),time:'15:00',location:'',notes:'Bring the latest screenshots.',application:'',done:false});
 if(!data.attendance.some(a=>a.date===today()))data.attendance.push({date:today(),status:'Present',start:'08:00',end:'17:00',breakMinutes:'60',notes:'Example attendance'});
 data.feedback.push({id:crypto.randomUUID(),date:today(),supervisor:'Alex',comments:'Check form validation on mobile devices.',action:'Test narrow screens before the next review.',due:today(),done:false});
 save();render();notify('Example daily entry and task loaded. Open Weekly logbook to build your draft.');
};
render();
