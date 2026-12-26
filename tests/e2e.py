import json
from playwright.sync_api import sync_playwright
import os, tempfile
TMP = tempfile.gettempdir()
TXT = ['applicant_name','father_name','nid','mobile','present_postcode','present_village']
FORM = '<meta charset=utf-8><form>' + ''.join(f'<input name="{k}">' for k in TXT) + '''
<input type=checkbox name=address_same value=1><input name=permanent_village>
<input type=radio name=gender value=M><input type=radio name=gender value=F>
<select name=religion><option value="">-</option><option value=1>Islam</option><option value=2>Hindu</option></select>
<select name=district id=district><option value="">-</option><option value=10>Dhaka</option><option value=20>Gazipur</option></select>
<select name=upazila id=upazila><option value="">-</option></select>
<input type=checkbox name=skill value=word><input type=checkbox name=skill value=excel><input name=exp><input name=exp>
<input name=captcha_code><input type=hidden name=csrf value=t><input type=checkbox name=declaration value=1></form>
<script>
const $ = n => document.getElementsByName(n)[0];
$('address_same').onchange = e => { const p = $('permanent_village'); p.value = e.target.checked ? $('present_village').value : ''; p.disabled = e.target.checked; };
$('district').onchange = e => { const u = $('upazila'); u.length = 1; setTimeout(() => ({10:[['101','Savar']],20:[['201','Sreepur']]}[e.target.value]||[]).forEach(([v,t]) => u.add(new Option(t,v))), 300); };
</script>'''
def person(name, father, nid, mob, pc, village, g, rel, dist, up, skill, exp):
    return dict(applicant_name=name, father_name=father, nid=nid, mobile=mob, present_postcode=pc, present_village=village, permanent_village=village, gender=g, religion=rel, district=dist, upazila=up, skill=skill, exp=exp)
A = person('Rafael Alam','Abdul Alam','1111111111','01711111111','1700','Mawna','M','1','20','201',['word','excel'],['Alpha','Beta'])
B = person('Karim Uddin','Jamal Uddin','9999999999','01899999999','1340','Ashulia','F','2','10','101',['excel'],['Gamma',''])
VALS = '''() => { const g = n => [...document.getElementsByName(n)], o = {};
for (const k of ['applicant_name','father_name','nid','mobile','present_postcode','present_village','permanent_village','religion','district','upazila']) o[k] = g(k)[0].value;
o.gender = document.querySelector('[name=gender]:checked')?.value; o.skill = g('skill').filter(e => e.checked).map(e => e.value); o.exp = g('exp').map(e => e.value); return o; }'''
n = 0; errors = []
def ok(cond, name):
    global n
    assert cond, name
    n += 1; print('PASS', name)
import pathlib
disk, opened = {}, []
srt = lambda o: {k: srt(o[k]) for k in sorted(o)} if isinstance(o, dict) else o   # real chrome.storage returns keys sorted
def py_store(op, arg):
    keys = list(disk) if arg is None else [arg] if isinstance(arg, str) else arg
    if op == 'set': disk.update(arg)
    elif op == 'remove': [disk.pop(k, None) for k in keys]
    elif op == 'clear': disk.clear()
    else: return srt({k: disk[k] for k in keys if k in disk})
MOCK = """window.chrome = { storage: { local: { get: k => pyStore('get', k ?? null), set: o => pyStore('set', o), remove: k => pyStore('remove', k), clear: () => pyStore('clear', null) } },
 tabs: { query: async () => [{ id: 1, url: await pyUrl() }], create: o => pyOpen(o.url) },
 scripting: { executeScript: ({ func, args }) => new Promise(res => { window.req = { src: func.toString(), args, res }; }) } };"""
with sync_playwright() as p:
    ctx = p.chromium.launch(channel='chromium').new_context()
    ctx.route('https://*.teletalk.com.bd/**', lambda r: r.fulfill(content_type='text/html', body=FORM))
    ctx.route('https://fake-teletalk.com.bd/**', lambda r: r.fulfill(content_type='text/html', body=FORM))
    def serve(r):
        name = r.request.url.split('/')[-1]; f = pathlib.Path('teletalk-autofill', name)
        r.fulfill(content_type='text/html; charset=utf-8' if name.endswith('html') else 'text/javascript; charset=utf-8', body=f.read_bytes())
    ctx.route('https://ext.test/**', serve)
    form = ctx.new_page(); form.goto('https://x.teletalk.com.bd/apply')
    def ext_page():
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.expose_function('pyStore', py_store); pg.expose_function('pyUrl', lambda: form.url); pg.expose_function('pyOpen', lambda u: opened.append(u))
        pg.add_init_script(MOCK); return pg
    pop = ext_page()
    def open_pop(): pop.goto('https://ext.test/popup.html'); pop.wait_for_timeout(300)
    def click(sel):
        pop.evaluate("msg.textContent = ''"); pop.click(sel)
        for _ in range(200):
            req = pop.evaluate("() => window.req ? [window.req.src, window.req.args] : null")
            if req:
                out = form.evaluate('([s, a]) => eval("(" + s + ")")(...a)', req)
                pop.evaluate("r => { const q = window.req; window.req = null; q.res([{ result: r }]); }", out)
                continue
            t = pop.inner_text('#msg')
            if t and not t.endswith('…'): return t
            pop.wait_for_timeout(50)
        raise AssertionError('no answer after ' + sel)
    def add(name): pop.fill('#newName', name); return click('#add')
    def pick(name): pop.select_option('#who', label=name); pop.wait_for_timeout(250)
    store = lambda: pop.evaluate("async () => (await chrome.storage.local.get('people')).people")
    byname = lambda: {v['name']: v['data'] for v in store().values()}
    def hand(q):
        form.reload()
        for k in TXT: form.fill(f'[name={k}]', q[k])
        form.check(f'[name=gender][value={q["gender"]}]'); form.select_option('[name=religion]', q['religion'])
        form.select_option('[name=district]', q['district']); form.wait_for_function("document.querySelector('#upazila').length > 1")
        form.select_option('[name=upazila]', q['upazila']); form.check('[name=address_same]')
        for s in q['skill']: form.check(f'[name=skill][value={s}]')
        for i, v in enumerate(q['exp']): form.locator('[name=exp]').nth(i).fill(v)
        form.fill('[name=captcha_code]', 'ZZ12'); form.check('[name=declaration]')
    def same(q):
        v = form.evaluate(VALS); return [k for k in q if v.get(k) != q[k]]
    open_pop()
    add('Rafael'); hand(A); click('#save'); a0 = byname()['Rafael']
    ok(not any(x in k for k in a0 for x in ('captcha', 'csrf', 'declaration')), 'captcha/hidden/declaration not saved')
    add('Karim'); hand(B); click('#save')
    ok(byname()['Rafael'] == a0, 'saving Karim leaves Rafael untouched')
    ok('9999999999' not in json.dumps(a0) and '1111111111' not in json.dumps(byname()['Karim']), 'no cross values')
    for who, q in (('Rafael', A), ('Karim', B)):
        pick(who); form.reload(); click('#fill'); d = same(q)
        ok(not d, f'fill {who}: every field correct (wrong: {d})')
    pick('Rafael'); form.reload(); click('#fill'); pick('Karim')
    ok('F5' in click('#fill') and not same(A), 'same page: second person blocked, no mixing')
    k0 = byname()['Karim']; click('#save'); ok(byname()['Karim'] == k0, 'same page: save under other name blocked')
    pick('Rafael'); hand(B); ok('⚠️' in click('#save') and byname()['Rafael'] == a0, 'wrong name selected: warned, nothing changed')
    add('rafael'); ok(len(store()) == 2, 'duplicate name refused')
    pick('Karim'); pop.fill('#newName', 'Karim Uddin'); click('#rename'); ok(byname()['Karim Uddin'] == k0, 'rename keeps data')
    form.goto('https://fake-teletalk.com.bd/apply')
    s0 = store(); click('#save'); click('#fill'); ok(store() == s0 and form.evaluate(VALS)['nid'] == '', 'look-alike site refused')
    form.goto('https://x.teletalk.com.bd/apply')
    pick('Rafael'); form.reload(); click('#fill'); form.uncheck('[name=skill][value=word]'); click('#save')
    ok('skill::word' not in byname()['Rafael'] and 'skill::excel' in byname()['Rafael'], 'unticked box is forgotten on re-save')
    # ---- backup ----
    pop.click('#backup'); pop.wait_for_timeout(200); ok(opened == ['backup.html'], 'Backup button opens the backup page')
    bk = ext_page(); bk.goto('https://ext.test/backup.html')
    with bk.expect_download() as dl: bk.click('#export')
    fname = dl.value.suggested_filename; dl.value.save_as(os.path.join(TMP, 'backup.json')); saved = json.load(open(os.path.join(TMP, 'backup.json'), encoding='utf-8'))
    ok(fname.startswith('teletalk-backup-') and fname.endswith('.json') and saved['people'] == store(), f'export downloads all profiles ({fname})')
    def restore(path):
        bk.evaluate("msg.textContent = ''"); bk.set_input_files('#file', path)
        bk.wait_for_function("msg.textContent !== ''"); return bk.inner_text('#msg')
    full = byname()
    bk.evaluate("() => chrome.storage.local.set({people: {}})"); restore(os.path.join(TMP, 'backup.json'))
    ok(byname() == full, 'restore into empty extension gives identical data')
    restore(os.path.join(TMP, 'backup.json')); ok(len(store()) == 2, 'restoring twice makes no duplicates')
    bk.evaluate("async () => { const {people} = await chrome.storage.local.get('people'); Object.values(people).find(x => x.name === 'Rafael').data.nid.val = '555'; await chrome.storage.local.set({people}); }")
    restore(os.path.join(TMP, 'backup.json')); now = byname()
    ok(now['Rafael']['nid']['val'] == '555' and now['Rafael (backup)'] == full['Rafael'] and now['Karim Uddin'] == full['Karim Uddin'], 'restore never overwrites; adds a separate copy')
    before = store()
    for bad in ('not json', '{"app":"other","people":{}}', '{"app":"teletalk-autofill","people":{"x":{"name":"Z","data":{"nid":5}}}}'):
        open(os.path.join(TMP, 'bad.json'), 'w').write(bad); restore(os.path.join(TMP, 'bad.json'))
    ok(store() == before, 'broken or foreign files change nothing')
    open_pop(); pick('Karim Uddin'); form.reload(); click('#fill'); d = same(B); ok(not d, f'restored data fills correctly (wrong: {d})')
    pick('Rafael (backup)'); c = len(store()); pop.click('#del'); pop.wait_for_timeout(200); ok(len(store()) == c, 'one click does not delete')
    click('#del'); ok(len(store()) == c - 1 and byname()['Karim Uddin'] == full['Karim Uddin'], 'second click deletes only that person')
    pop.evaluate("() => chrome.storage.local.clear().then(() => chrome.storage.local.set({profile: {nid: {val: '7'}}}))"); open_pop()
    ok(byname() == {'আগের প্রোফাইল': {'nid': {'val': '7'}}}, 'old single profile is carried over')
    ok(not errors, f'no JavaScript errors {errors}')
    ctx.close()
print(f'ALL {n} CHECKS PASSED')
