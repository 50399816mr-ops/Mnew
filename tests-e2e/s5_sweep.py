# فتح كل الشاشات من القائمة وكل شاشات r23 والتأكد من عدم وجود أخطاء
closeAll(); relog()
ids=J("[...document.querySelectorAll('[id^=nav][id$=Btn]')].map(e=>e.id).filter(i=>!/Login|Exit/.test(i))")
for i in ids:
    n=len(ERRORS)
    try:
        closeAll(); login(); page.locator('#'+i).evaluate("e=>e.click()"); time.sleep(.8)
        ck('screen '+i, len(ERRORS)==n and J("!!document.querySelector('.screen-card.active:not(#loginScreen),.modal-backdrop.open')&&!document.querySelector('#loginScreen.active')"), ERRORS[n:])
    except Exception as e: ck('screen '+i, False, e)
    shot('screen_'+i)
for f in ['r23Inventory','r23Inquiry','r23Storage','r23InventoryReport','r23Undel','r23Payments','r23Reports']:
    n=len(ERRORS)
    try:
        closeAll(); login(); J("typeof window.%s==='function'&&window.%s()"%(f,f)); time.sleep(.8); ck('screen '+f, len(ERRORS)==n and not J("!!document.querySelector('#loginScreen.active')"), ERRORS[n:])
    except Exception as e: ck('screen '+f, False, e)
    shot('screen_'+f)
for k in ['sale','supply','saleRet','supRet','exchange','disposal']:
    closeAll(); relog(); doc_(k)
    ck('new %s form with number cell above table'%k, J("!!document.querySelector('.r33-docno + .r23-scroll #dfBody tr')"))
    shot('form_'+k)
