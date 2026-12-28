const {test,expect}=require('@playwright/test');
const chrome=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if(require('node:fs').existsSync(chrome))test.use({launchOptions:{executablePath:chrome}});
const base=process.env.PUBLIC_TEST_URL||'http://localhost:3000';
test('public pages allow only CuthTech framing and retain the referral credit',async({request})=>{
 const response=await request.get(base+'/');
 expect(response.status()).toBe(200);
 expect(response.headers()['x-frame-options']).toBeUndefined();
 expect(response.headers()['content-security-policy']).toContain('frame-ancestors https://cuthtech.online');
 expect(await response.text()).toContain('https://cuthtech.online/r/dancetheorist');
 const api=await request.get(base+'/api/nonexistent/');
 expect(api.headers()['x-frame-options']).toBe('DENY');
});
for(const [host,allowed] of [['cuthtech.online',true],['unrelated.example',false]]){
 test('public embedding '+(allowed?'works in CuthTech':'is blocked elsewhere'),async({page,request})=>{
  const headers=(await request.get(base+'/')).headers();
  await page.route('https://preview-test.example/**',route=>route.fulfill({status:200,headers:{'Content-Type':'text/html','Content-Security-Policy':headers['content-security-policy']},body:'<p id="public-marker">Public preview</p>'}));
  await page.route('https://'+host+'/__preview-check',route=>route.fulfill({status:200,contentType:'text/html',body:'<iframe src="https://preview-test.example/"></iframe>'}));
  await page.goto('https://'+host+'/__preview-check');
  if(allowed)await expect(page.frameLocator('iframe').locator('#public-marker')).toBeVisible();
  else {
   await page.waitForLoadState('load');
   const loaded=await Promise.all(page.frames().filter(frame=>frame!==page.mainFrame()).map(frame=>frame.locator('#public-marker').count().catch(()=>0)));
   expect(loaded.some(Boolean)).toBe(false);
  }
 });
}
