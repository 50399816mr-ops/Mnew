# ما يخص ملف EXE فقط: الطباعة الحقيقية، ملفات الحفظ، الإغلاق وإعادة التشغيل، منع نسختين
closeAll(); relog()
def pdfs(): return set(glob.glob(os.path.join(tempfile.gettempdir(),'Master-Leader_*.pdf')))
for size,label in (('80','80mm'),('58','58mm'),('a4','طابعة عادية')):
    before=pdfs()
    try:
        closeAll(); J("r23Docs('sale')"); time.sleep(.8)
        for c in page.locator('#r23Screen .r23-table tbody tr input[type=checkbox]').all()[:(2 if size=='a4' else 40)]: c.check()
        J("r23DocSel()"); page.click('button[onclick="r23DocPrintSel(\'sale\')"]'); time.sleep(.8)
        page.click(f'#printChoiceModal button:has-text("{label}")', timeout=8000); time.sleep(6)
        new=pdfs()-before
        ck('print %s creates a PDF'%size, bool(new) and os.path.getsize(max(new))>3000, (len(new), toast()[:150]))
        for p in new:
            import shutil; shutil.copy(p, os.path.join(OUT,'print_%s.pdf'%size))
        if size!='a4' and new:
            import re; data=open(max(new),'rb').read()
            n=len(re.findall(rb'/Type\s*/Page(?![a-zA-Z])',data)); box=re.findall(rb'/MediaBox\s*\[([^\]]*)\]',data)
            ck('roll %s is one continuous strip'%size, n==1, (n,box[:2])); print('roll',size,'pages',n,box[:2])
    except Exception as e: ck('print %s creates a PDF'%size, False, str(e)[:200])
    subprocess.run('taskkill /F /IM msedge.exe /IM Acrobat.exe',shell=True,capture_output=True)
closeAll(); relog()
snap="JSON.stringify([savedInvoices.map(d=>d.invoiceNo).sort(),salesReturns.length,exchangeDocs.length,supplyInvoices.length,suppliers.length,unitRecords.map(r=>[r.itemNo,r.qty])])"
before=J(snap); info=J("electronExport && window.electronExcel ? null : null")
p2=subprocess.Popen([TARGET]); 
try: p2.wait(timeout=60); ck('second copy exits by itself', True)
except Exception: ck('second copy exits by itself', False); p2.kill()
stop()
dirs=[os.path.dirname(TARGET), os.path.join(os.path.expanduser('~'),'Documents','Master-Leader')]
files=[f for d in dirs for f in glob.glob(os.path.join(d,'*')) if f.lower().endswith(('.xlsx','.db'))]
print('data files:', files)
ck('Excel data file saved to disk', any(f.endswith('.xlsx') for f in files), dirs)
ck('database file saved to disk', any(f.endswith('.db') for f in files), dirs)
start(); login()
after=J(snap); ck('all data survives closing and reopening', before==after, (before,after))
stop()
start(); login(); doc_('sale'); F(0,'itemNo','1'); F(0,'qty','1'); save(); a=J(snap); stop(); start(); login()
ck('save then immediate close keeps the document', J(snap)==a, (a,J(snap)))
shot('after_restart')
# قتل مفاجئ بعد الحفظ مباشرة: لا إغلاق ولا مهلة
doc_('sale'); F(0,'itemNo','1'); F(0,'qty','1'); save(); a=J(snap)
subprocess.run('taskkill /F /T /IM Master-Leader*',shell=True,capture_output=True); time.sleep(3)
try: BR.close()
except Exception: pass
start(); login()
ck('forced kill right after save keeps the document', J(snap)==a, (a,J(snap)))
stop()
