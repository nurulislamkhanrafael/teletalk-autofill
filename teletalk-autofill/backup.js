const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const load = async () => (await chrome.storage.local.get('people')).people || {};

$('export').onclick = async () => {
  const people = await load();
  if (!Object.keys(people).length) return say('backup করার মতো কোনো তথ্য নেই।');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'teletalk-autofill', people }, null, 2)], { type: 'application/json' }));
  a.download = `teletalk-backup-${new Date().toLocaleDateString('en-CA')}.json`;
  a.click();
  say(`${Object.keys(people).length} জনের backup, ফাইলের নাম ${a.download} (Downloads ফোল্ডারে দেখুন)।`);
};

// ফাইল পুরোপুরি ঠিক না হলে কিছুই নেওয়া হয় না
function parse(text) {
  const bad = new Error('এটা সঠিক backup ফাইল নয়, কিছুই বদলানো হয়নি।');
  let b;
  try { b = JSON.parse(text); } catch { throw bad; }
  if (!isObj(b) || b.app !== 'teletalk-autofill' || !isObj(b.people)) throw bad;
  return Object.values(b.people).map(p => {
    const fine = isObj(p) && typeof p.name === 'string' && p.name.trim() && isObj(p.data) &&
      Object.values(p.data).every(v => isObj(v) && typeof (v.val ?? v.radio ?? v.check) === 'string');
    if (!fine) throw bad;
    return { name: p.name.trim(), data: p.data };
  });
}

const print = data => JSON.stringify(Object.keys(data).sort().map(k => [k, data[k].val ?? data[k].radio ?? data[k].check]));
const base = name => name.toLowerCase().replace(/ \(backup( \d+)?\)$/, '');

$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  try {
    const incoming = parse(await file.text());
    const people = await load();
    let added = 0;
    for (const p of incoming) {
      const all = Object.values(people);
      if (all.some(q => base(q.name) === base(p.name) && print(q.data) === print(p.data))) continue;
      let name = p.name;
      for (let n = 1; all.some(q => q.name.toLowerCase() === name.toLowerCase()); n++) name = `${p.name} (backup${n > 1 ? ' ' + n : ''})`;
      people['p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)] = { name, data: p.data };
      added++;
    }
    await chrome.storage.local.set({ people });
    say(`${added} জন যোগ হলো, ${incoming.length - added} জন আগে থেকেই ছিল।`);
  } catch (e) { say(e.message); }
  $('file').value = '';
};
