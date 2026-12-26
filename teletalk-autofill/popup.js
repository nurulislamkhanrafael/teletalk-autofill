const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
const shown = s => String(s.label ?? s.val ?? s.radio ?? s.check).trim();
let armDel = false, forceSave = null;

// ---- এই তিনটা ফাংশন ফর্মের পেজে চলে (বাইরের কোনো ভেরিয়েবল ব্যবহার করে না) ----
// পেজে অন্য ব্যক্তির তথ্য থাকলে (data-tf-profile) আটকে দেয়, যাতে দুজনের তথ্য মিশে না যায়
function grab(me) {
  const owner = document.documentElement.dataset.tfProfile;
  if (owner && owner !== me) return { blocked: owner };
  const data = {}, unchecked = [];
  for (const el of document.querySelectorAll('input, select, textarea')) {
    const name = el.name || el.id;
    if (!name || /^(hidden|password|file|submit|button|reset|image)$/.test(el.type)) continue;
    if (/captcha|vcode|verif|validation|declar|agree/i.test(name + ' ' + el.id)) continue;
    // একই নামের একাধিক checkbox বা ঘর থাকলে প্রতিটার আলাদা চাবি
    const i = [...document.getElementsByName(name)].indexOf(el);
    const key = el.type === 'checkbox' ? `${name}::${el.value}` : el.type !== 'radio' && i > 0 ? `${name}::${i}` : name;
    if (el.type === 'radio') { if (el.checked) data[key] = { radio: el.value }; }
    else if (el.type === 'checkbox') { if (el.checked) data[key] = { check: el.value }; else unchecked.push(key, name); }
    else if (el.value.trim()) {
      data[key] = { val: el.value };
      if (el.tagName === 'SELECT') data[key].label = el.selectedOptions[0]?.text.trim();
    }
  }
  return { data, unchecked };
}

function mark(me) { document.documentElement.dataset.tfProfile = me; }

async function fill(data, me) {
  const owner = document.documentElement.dataset.tfProfile;
  if (owner && owner !== me) return { blocked: owner };
  document.documentElement.dataset.tfProfile = me;
  const done = new Set();
  const total = Object.keys(data).length;
  const fire = el => ['input', 'change', 'blur'].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    // Chrome তথ্য বর্ণানুক্রমে ফেরত দেয়, তাই পেজে যে ক্রমে ঘর আছে সেই ক্রমে পূরণ করা হয়
    const order = [...document.querySelectorAll('input, select, textarea')].map(e => e.name || e.id);
    const at = key => order.indexOf(key.split('::')[0]);
    for (const [name, saved] of Object.entries(data).sort((a, b) => at(a[0]) - at(b[0]))) {
      const [field, n] = name.split('::');
      let els = [...document.getElementsByName(field)];
      if (!els.length && document.getElementById(field)) els = [document.getElementById(field)];
      const toggle = 'radio' in saved || 'check' in saved;
      const el = toggle ? els.find(e => e.value === (saved.radio ?? saved.check)) : els[n || 0];
      let ok = false;
      if (el && toggle) {
        if (!el.checked && !el.disabled) { el.click(); changed = true; }
        ok = el.checked;
      } else if (el) {
        let value = saved.val;
        if (el.tagName === 'SELECT') {
          const options = [...el.options];
          value = (options.find(o => o.text.trim() === saved.label) || options.find(o => o.value === saved.val))?.value;
        }
        if (value !== undefined) {
          const same = () => el.value.toLowerCase() === value.toLowerCase();
          if (!same() && !el.disabled) { el.value = value; fire(el); changed = true; }
          ok = same();
        }
      }
      if (ok) { done.add(name); el.style.outline = '2px solid #16a34a'; }
      else done.delete(name);
    }
    if (!changed && done.size === total) break;
    await new Promise(resolve => setTimeout(resolve, 700));
  }
  return { count: done.size, missed: Object.keys(data).filter(n => !done.has(n)) };
}

// ---- এখান থেকে পপআপের কাজ ----
async function runOnForm(func, args) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const host = new URL(tab.url || 'about:blank').hostname;
  if (!/(^|\.)teletalk\.com\.bd$/.test(host)) throw new Error('আগে টেলিটকের আবেদন ফর্মটা খুলুন।');
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
  return result;
}

async function read() {
  const s = await chrome.storage.local.get(['people', 'active']);
  return { people: s.people || {}, active: s.active || null };
}
const write = s => chrome.storage.local.set({ people: s.people, active: s.active || null });
const guard = fn => async () => { try { await fn(); } catch (e) { say(e.message); } };

// প্রতিবার ড্রপডাউনে এখন যার নাম বাছা, তাকেই (নতুন করে স্টোরেজ থেকে পড়ে) ব্যবহার করা হয়
async function current() {
  const s = await read();
  const id = $('who').value;
  if (!s.people[id]) throw new Error('আগে একজনের নাম যোগ করুন।');
  return { s, id, person: s.people[id] };
}

function cleanName(s, exceptId) {
  const name = $('newName').value.trim().slice(0, 40);
  if (!name) throw new Error('নামের ঘরে নাম লিখুন।');
  if (Object.entries(s.people).some(([id, p]) => id !== exceptId && p.name.toLowerCase() === name.toLowerCase()))
    throw new Error('এই নামে আগেই একজন আছেন।');
  return name;
}

async function render(keep) {
  const { people, active } = await read();
  const ids = Object.keys(people);
  $('who').textContent = '';
  for (const id of ids) $('who').add(new Option(people[id].name, id));
  $('who').value = people[keep] ? keep : people[active] ? active : ids[0] || '';
  const p = people[$('who').value];
  $('fill').textContent = p ? `"${p.name}" দিয়ে ফর্ম পূরণ করুন` : 'ফর্ম পূরণ করুন';
  $('save').textContent = p ? `"${p.name}"-এর তথ্য Save করুন` : 'তথ্য Save করুন';
  $('view').textContent = !p ? 'আগে একজনের নাম যোগ করুন।'
    : Object.entries(p.data).map(([k, v]) => `${k}: ${shown(v)}`).join('\n') || 'এখনো কিছু save করা হয়নি।';
  armDel = false; forceSave = null;
  $('del').textContent = 'এই ব্যক্তিকে মুছুন';
}

$('who').onchange = guard(async () => {
  const s = await read(); s.active = $('who').value; await write(s); await render(s.active);
});

$('add').onclick = guard(async () => {
  const s = await read();
  const name = cleanName(s);
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  s.people[id] = { name, data: {} }; s.active = id;
  await write(s); $('newName').value = ''; await render(id);
  say(`"${name}" যোগ হয়েছে। এবার তার ফর্ম পূরণ করে Save করুন।`);
});

$('rename').onclick = guard(async () => {
  const { s, id, person } = await current();
  person.name = cleanName(s, id);
  await write(s); $('newName').value = ''; await render(id); say('নাম বদলানো হয়েছে।');
});

$('del').onclick = guard(async () => {
  const { s, id, person } = await current();
  if (!armDel) { armDel = true; $('del').textContent = `"${person.name}"-কে মুছবেন? আবার চাপুন`; return; }
  delete s.people[id]; s.active = Object.keys(s.people)[0] || null;
  await write(s); await render(); say('মুছে ফেলা হয়েছে।');
});

$('backup').onclick = () => chrome.tabs.create({ url: 'backup.html' });

$('save').onclick = guard(async () => {
  const { s, id, person } = await current();
  const r = await runOnForm(grab, [id]);
  if (r.blocked) return say(`এই পেজ আগে "${s.people[r.blocked]?.name || 'অন্য একজন'}"-এর তথ্যে ভরা হয়েছে, তাই Save আটকানো হলো। পেজ রিলোড (F5) করে নতুন করে শুরু করুন।`);
  const keys = Object.keys(r.data);
  if (!keys.length) return say('এই পেজে পূরণ করা কোনো ঘর পাওয়া যায়নি।');
  // ভুল ব্যক্তি বাছা হলে আগের তথ্যের সাথে অনেক ঘর মিলবে না, তখন সতর্ক করা হয়
  const both = keys.filter(k => k in person.data);
  const diff = both.filter(k => shown(r.data[k]).toLowerCase() !== shown(person.data[k]).toLowerCase());
  if (both.length >= 5 && diff.length / both.length >= 0.3 && forceSave !== id) {
    forceSave = id;
    return say(`⚠️ ফর্মের ${diff.length}টা তথ্য "${person.name}"-এর আগের তথ্যের সাথে মেলে না। ভুল ব্যক্তির নাম বাছা হয়নি তো? ঠিক থাকলে আবার Save চাপুন।`);
  }
  person.data = { ...person.data, ...r.data };
  for (const k of r.unchecked) if (person.data[k] && 'check' in person.data[k]) delete person.data[k];
  await write(s);
  await runOnForm(mark, [id]);
  await render(id);
  say(`"${person.name}"-এর ${keys.length}টা ঘর save হয়েছে।`);
});

$('fill').onclick = guard(async () => {
  const { s, id, person } = await current();
  if (!Object.keys(person.data).length) return say(`"${person.name}"-এর কোনো তথ্য এখনো save করা নেই।`);
  say(`"${person.name}" দিয়ে পূরণ হচ্ছে…`);
  const r = await runOnForm(fill, [person.data, id]);
  if (r.blocked) return say(`এই পেজ আগে "${s.people[r.blocked]?.name || 'অন্য একজন'}"-এর তথ্যে ভরা হয়েছে। দুজনের তথ্য মিশে যাওয়া ঠেকাতে আটকানো হলো। পেজ রিলোড (F5) করে আবার চাপুন।`);
  say(`"${person.name}": ${r.count}টা ঘর পূরণ হয়েছে।` + (r.missed.length ? `\nমেলেনি: ${r.missed.join(', ')}` : ''));
});

// আগের সংস্করণের একক প্রোফাইল থাকলে সেটা "আগের প্রোফাইল" নামে রেখে দেওয়া হয়
(async () => {
  const s = await chrome.storage.local.get(['people', 'profile']);
  if (!s.people) {
    const old = s.profile && Object.keys(s.profile).length;
    await chrome.storage.local.set({ people: old ? { legacy: { name: 'আগের প্রোফাইল', data: s.profile } } : {}, active: old ? 'legacy' : null });
    await chrome.storage.local.remove('profile');
  }
  await render();
})();
