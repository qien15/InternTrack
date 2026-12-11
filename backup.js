// Length-prefixed UTF-8 manifest followed by original attachment bytes.
const backupMagic = 'InternTrack/1\n';
const encoder = new TextEncoder();
const dayKey = /^\d{4}-\d{2}-\d{2}$/;
const validId = /^[\w-]+$/;
function check(ok) { if (!ok) throw Error('This file is incomplete or is not a supported InternTrack backup.'); }
function object(value) { return value && typeof value === 'object' && !Array.isArray(value); }
function validateJournal(j) {
  check(object(j) && object(j.profile) && object(j.weeks) && object(j.report));
  for (const [k,v] of Object.entries(j.weeks)) check(dayKey.test(k) && typeof v === 'string');
  for (const [k,v] of Object.entries(j.report)) check(Object.hasOwn(blank().report,k) && typeof v === 'string');
  for (const key of ['start','end']) check(!j.profile[key] || dayKey.test(j.profile[key]));
  for (const key of ['logs','tasks','attendance','experience','feedback']) {
    check(Array.isArray(j[key]));
    for (const row of j[key]) {
      check(object(row));
      if (key !== 'attendance') check(typeof row.id === 'string' && validId.test(row.id));
      if (key !== 'experience') check(typeof row.date === 'string' && dayKey.test(row.date));
      if (row.due) check(dayKey.test(row.due));
      for (const [field,v] of Object.entries(row)) {
        if (field !== 'attachments') check(['string','boolean','number'].includes(typeof v));
      }
    }
  }
  for (const v of Object.values(j.profile)) check(typeof v === 'string');
}
function attachmentList(j) {
  return j.logs.flatMap(row => {
    check(row.attachments === undefined || Array.isArray(row.attachments));
    return row.attachments || [];
  });
}
async function buildBackup() {
  const journal = structuredClone(data);
  const parts = [];
  const refs = attachmentList(journal);
  if (refs.length) {
    const db = await fileDB();
    try {
      for (const meta of refs) {
        const record = await new Promise((resolve,reject) => {
          const req = db.transaction('files').objectStore('files').get(meta.id);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        if (!record || record.blob.size !== meta.size) throw Error('Missing attachment: '+meta.name);
        parts.push(record.blob);
      }
    } finally { db.close(); }
  }
  const manifest = encoder.encode(JSON.stringify(journal));
  return new Blob([backupMagic,String(manifest.length).padStart(12,'0'),'\n',manifest,...parts]);
}
async function readBackup(file) {
  const prefix = backupMagic.length + 13;
  const header = await file.slice(0,prefix).text();
  check(header.startsWith(backupMagic) && /^\d{12}\n$/.test(header.slice(backupMagic.length)));
  const length = Number(header.slice(backupMagic.length));
  let offset = prefix + length;
  check(offset <= file.size);
  const journal = JSON.parse(await file.slice(prefix,offset).text());
  validateJournal(journal);
  const files = [];
  for (const meta of attachmentList(journal)) {
    check(object(meta) && typeof meta.name === 'string' && typeof meta.type === 'string' &&
      Number.isSafeInteger(meta.size) && meta.size >= 0 && offset + meta.size <= file.size);
    meta.id = crypto.randomUUID();
    files.push({id:meta.id,blob:file.slice(offset,offset+meta.size,meta.type)});
    offset += meta.size;
  }
  check(offset === file.size);
  return {journal,files};
}
$('exportBackup').onclick = async () => {
  try {
    const url = URL.createObjectURL(await buildBackup());
    const a = document.createElement('a');
    a.href=url; a.download='InternTrack-'+today()+'.itbackup'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    notify('Backup download started.');
  } catch (error) { notify(error.message); }
};
$('chooseBackup').onclick = () => $('backupFile').click();
$('backupFile').onchange = async event => {
  const file = event.target.files[0];
  event.target.value='';
  if (!file) return;
  try {
    const {journal,files} = await readBackup(file);
    if (!confirm('Replace this browser’s journal with '+journal.logs.length+' daily entries and '+files.length+' attachments? Download a backup first to keep your current records.')) return;
    const oldIds = attachmentList(data).map(meta=>meta.id);
    await fileTransaction(files,[]);
    try { localStorage.setItem('interntrack-v1',JSON.stringify(journal)); }
    catch (error) { await fileTransaction([],files.map(f=>f.id)); throw error; }
    data=journal; page='dashboard'; render(); notify('Journal and attachments restored.');
    await fileTransaction([],oldIds);
  } catch(error) { notify(error.message); }
};
