const {test,expect}=require('@playwright/test');
const chrome=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if(require('node:fs').existsSync(chrome))test.use({launchOptions:{executablePath:chrome}});
for(const route of ['stories','stories/1','stories/1/edit','stories/new','categories','publication','accounts','profile']){
 test('signed-out /'+route+' redirects without rendering the admin shell',async({page})=>{
  const response=await page.goto('http://localhost:3001/'+route);
  await expect(page).toHaveURL(new RegExp('/login\\?next='));
  await expect(page.getByRole('heading',{name:'Welcome back.'})).toBeVisible();
  await expect(page.locator('.admin-sidebar')).toHaveCount(0);
  expect(await response.text()).not.toContain('class="admin-sidebar"');
 });
}
test('forged session cookie cannot open a protected route',async({page,context})=>{
 await context.addCookies([{name:'sessionid',value:'invalid-session',domain:'localhost',path:'/'}]);
 await page.goto('http://localhost:3001/stories');await expect(page).toHaveURL(/\/login/);await expect(page.locator('.admin-sidebar')).toHaveCount(0);
});
test('session-check placeholder never exposes the admin shell',async({page})=>{
 let release;const waiting=new Promise(resolve=>release=resolve);
 await page.route('**/api/me/',async route=>{await waiting;await route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({detail:'Authentication credentials were not provided.'})})});
 await page.goto('http://localhost:3001/login');await expect(page.getByRole('main',{name:'Checking session'})).toBeVisible();await expect(page.locator('.admin-sidebar')).toHaveCount(0);release();await expect(page.getByRole('heading',{name:'Welcome back.'})).toBeVisible();
});
