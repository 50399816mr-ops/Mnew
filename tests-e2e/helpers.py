import time, json
def toast(): return page.evaluate("[...document.querySelectorAll('[id*=oast],[class*=toast]')].filter(e=>e.offsetParent||getComputedStyle(e).position=='fixed').map(e=>e.innerText.trim()).filter(x=>x).join(' // ')")
def click(s): page.locator(s).first.click(timeout=8000); time.sleep(0.4)
def closeAll(): page.evaluate("document.querySelectorAll('.modal-backdrop.open').forEach(m=>m.classList.remove('open'))")
def text(n=2000): return page.evaluate("document.body.innerText")[:n]
def shot(n='s'):
    try: page.screenshot(path=os.path.join(OUT, n+'.png'), timeout=10000)
    except Exception as e: print('shot failed', n, str(e)[:80])
def login():
    page.wait_for_selector('#loginUsername', state='attached', timeout=60000)
    page.evaluate("""()=>{users=[{username:'tester',role:'admin',master:true,password:'t1'}];loginUsername.value='tester';loginPassword.value='t1';handleLogin()}"""); time.sleep(1.5)
def relog(): page.reload(); time.sleep(5); login()
def save(): click('button[onclick="r23DocSave()"]'); time.sleep(1); return toast()
def ck(n,c,extra=''):
    R.append(('PASS ' if c else 'FAIL ')+n+('' if c else ' :: '+str(extra)[:300])); print(R[-1], flush=True)
J=lambda e: page.evaluate(e)
def F(i,f,v): x=page.locator(f'#dfBody input[data-field="{f}"][data-row="{i}"]'); x.fill(v,timeout=8000); x.press('Tab'); time.sleep(.4)
def doc_(k):
    page.evaluate(f"r23Docs('{k}')"); time.sleep(.5)
    b=page.locator(f"button[onclick=\"r23DocOpen('{k}','add')\"]")
    (b.first if b.count() else page.locator('#r23Screen button:has-text("إضافة")').first).click(); time.sleep(.7)
def pick(i,u):
    page.click(f'#entryUnit{i}'); time.sleep(.4)
    b=page.locator(f'#unitPickerList button[onclick="pickUnitFromPicker(\'{u}\')"]')
    if not b.count(): page.click('#unitPickerAllBtn'); time.sleep(.2)
    b.first.click(); time.sleep(.3)
def mksup(name):
    if not page.locator('#newSupplierName').is_visible(): page.click('#addNewSupplierOpenBtn'); time.sleep(.4)
    page.fill('#newSupplierName',name); page.click('#addSupplierSubmitBtn'); time.sleep(1); closeAll()
def mk(name,sc,sn,barcode,fac,cost,sell):
    page.fill('#entryName',name); page.press('#entryName','Tab'); page.fill('#entrySupplierCode',sc); page.fill('#entrySupplierName',sn); page.press('#entrySupplierName','Tab'); closeAll()
    pick(1,'packet'); page.fill('#entryBarcode1',barcode); page.fill('#entryFactor1',fac); page.press('#entryFactor1','Tab'); page.fill('#entryCost1',cost); page.fill('#entrySell1',sell); page.press('#entrySell1','Tab'); time.sleep(.3)
    page.click('button[onclick="saveNewItem()"]'); time.sleep(1.5); closeAll()
