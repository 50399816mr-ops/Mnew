closeAll(); page.reload(); time.sleep(3); relog()
J("unitRecords.filter(r=>r.itemNo===1).forEach(r=>{r.supCosts=(r.supCosts||[]).concat([{code:'2',name:'محمود',cost:1,date:'2026-01-01'}])})")
J("r23Docs('sale')"); time.sleep(.4); doc_('sale'); F(0,'itemNo','1')
side=lambda: J("[...document.querySelectorAll('#dfLinkMsg tbody tr')].map(t=>t.innerText.replace(/\\s+/g,' '))")
ck('two suppliers shown', len(side())==2, side())
page.click('button:has-text("إضافة")') if False else page.locator('#r23Screen button:has-text("إضافة")').first.click(); time.sleep(.3)
F(1,'itemNo','2'); ck('moving to one-supplier item', len(side())==1, side())
page.click('#dfBody tr:nth-child(1) input[data-field="qty"]'); time.sleep(.2); ck('back to first row', len(side())==2, side()); shot('t_sale')
b=J("[document.querySelector('.r33-side').getBoundingClientRect().x, document.querySelector('.r33-col').getBoundingClientRect().x]"); ck('side table position', J("innerWidth<700") or b[0]<b[1], b)
for k in ['disposal','saleRet','supRet','exchange']:
    closeAll(); page.reload(); time.sleep(3); relog()
    J(f"r23Docs('{k}')"); time.sleep(.4); doc_(k)
    if k in ('supRet',):
        page.fill('#dfSupNo','1'); page.press('#dfSupNo','Tab')
    try:
        F(0,'itemNo','1'); F(0,'qty','12345'); time.sleep(.5)
    except Exception as e: print(k,'err',str(e)[:150])
    shot('t_'+k)
J("r23Reports()"); time.sleep(.6); shot('t_rep')
