const $ = id => document.getElementById(id);
const say = text => { $('msg').textContent = text; };

// এই ফাংশন ফর্মের পেজে চলে: পূরণ করা ঘরগুলো পড়ে
function grab() {
  const out = {};
  for (const el of document.querySelectorAll('input, select, textarea')) {
    const name = el.name || el.id;
    if (!name || /^(hidden|password|file|submit|button|reset|image)$/.test(el.type)) continue;
    // captcha আর ঘোষণার টিক প্রতিবার নিজে দিতে হবে
    if (/captcha|vcode|verif|validation|declar|agree/i.test(name + ' ' + el.id)) continue;
    if (el.type === 'radio') { if (el.checked) out[name] = { radio: el.value }; }
    else if (el.type === 'checkbox') { if (el.checked) out[name] = { check: el.value }; }
    else if (el.value.trim()) {
      out[name] = { val: el.value };
      if (el.tagName === 'SELECT') out[name].label = el.selectedOptions[0]?.text.trim();
    }
  }
  return out;
}

// এই ফাংশনও ফর্মের পেজে চলে: কয়েক দফায় পূরণ করে, যাতে জেলা বাছার পর উপজেলার তালিকা আসতে পারে
async function fill(data) {
  const done = new Set();
  const fire = el => ['input', 'change', 'blur'].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));
  for (let pass = 0; pass < 6; pass++) {
    for (const [name, saved] of Object.entries(data)) {
      let els = [...document.getElementsByName(name)];
      if (!els.length && document.getElementById(name)) els = [document.getElementById(name)];
      const toggle = 'radio' in saved || 'check' in saved;
      const el = toggle ? els.find(e => e.value === (saved.radio ?? saved.check)) : els[0];
      let ok = false;
      if (el && toggle) {
        if (!el.checked && !el.disabled) el.click();
        ok = el.checked;
      } else if (el) {
        let value = saved.val;
        if (el.tagName === 'SELECT') {
          const options = [...el.options];
          value = (options.find(o => o.text.trim() === saved.label) || options.find(o => o.value === saved.val))?.value;
        }
        if (value !== undefined) {
          const same = () => el.value.toLowerCase() === value.toLowerCase();
          if (!same() && !el.disabled) { el.value = value; fire(el); }
          ok = same();
        }
      }
      if (ok) { done.add(name); el.style.outline = '2px solid #16a34a'; }
      else done.delete(name);
    }
    await new Promise(resolve => setTimeout(resolve, 700));
  }
  return { count: done.size, missed: Object.keys(data).filter(n => !done.has(n)) };
}

async function runOnForm(func, args = []) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const host = new URL(tab.url || 'about:blank').hostname;
  if (!/(^|\.)teletalk\.com\.bd$/.test(host)) throw new Error('আগে টেলিটকের আবেদন ফর্মটা খুলুন।');
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
  return result;
}

const load = async () => (await chrome.storage.local.get('profile')).profile || {};

async function show() {
  const lines = Object.entries(await load()).map(([k, s]) => `${k}: ${s.label || s.val || s.radio || s.check}`);
  $('view').textContent = lines.join('\n') || 'এখনো কিছু save করা হয়নি।';
}

$('save').onclick = async () => {
  try {
    const found = await runOnForm(grab);
    const count = Object.keys(found).length;
    if (!count) return say('এই পেজে পূরণ করা কোনো ঘর পাওয়া যায়নি।');
    await chrome.storage.local.set({ profile: { ...await load(), ...found } });
    say(`${count}টা ঘর save হয়েছে।`);
    show();
  } catch (e) { say(e.message); }
};

$('fill').onclick = async () => {
  try {
    const profile = await load();
    if (!Object.keys(profile).length) return say('আগে একবার ফর্ম পূরণ করে Save করুন।');
    say('পূরণ হচ্ছে, কয়েক সেকেন্ড অপেক্ষা করুন…');
    const { count, missed } = await runOnForm(fill, [profile]);
    say(`${count}টা ঘর পূরণ হয়েছে।` + (missed.length ? `\nমেলেনি: ${missed.join(', ')}` : ''));
  } catch (e) { say(e.message); }
};

// ভুল করে মুছে যাওয়া ঠেকাতে দুইবার চাপতে হয়
let armed = false;
$('clear').onclick = async () => {
  if (!armed) { armed = true; $('clear').textContent = 'নিশ্চিত? আবার চাপুন'; return; }
  await chrome.storage.local.remove('profile');
  armed = false;
  $('clear').textContent = 'সব তথ্য মুছুন';
  say('সব তথ্য মুছে ফেলা হয়েছে।');
  show();
};

show();
