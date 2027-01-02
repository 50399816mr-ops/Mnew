closeAll(); page.reload(); time.sleep(3); relog()
J("r23Reports()"); time.sleep(.6)
t=page.locator('#r23Screen .r23-bar .ml-date input.ml-date-text')
t.first.fill(''); t.first.type('01012027'); t.first.press('Tab'); time.sleep(.5)
ck('report from-date formats', t.first.input_value()=='01/01/2027', t.first.input_value())
rows=lambda: page.locator('#r23Screen .r23-table tbody tr:visible').count()
a=rows(); t.first.fill(''); t.first.type(time.strftime('%d%m%Y',time.localtime(time.time()+86400*2))); t.first.press('Tab'); time.sleep(.5); b=rows(); ck('report from-date filters', a>0 and b<a, (a,b))
J("r23Payments()"); time.sleep(.5); J("r23PayNewBtn()" ) if J("!!document.querySelector('[onclick=\"r23PayNewBtn()\"]')") else J("r23PayNew()"); time.sleep(.5); shot('t_pay')
d=page.locator('#r23Screen input.ml-date-text:visible')
print('pay date fields', d.count(), [d.nth(i).input_value() for i in range(d.count())])
if d.count():
    d.first.fill(''); d.first.type('28122026'); d.first.press('Tab'); ck('payment date', d.first.input_value()=='28/12/2026', d.first.input_value())
    shot('t_pay')
    x=page.locator('#r23Screen .ml-date .r23-xwrap button').first
    if x.count():
        x.click(); time.sleep(.3); ck('clear date', J("document.getElementById('payFormDate').value")=='', J("document.getElementById('payFormDate').value"))
