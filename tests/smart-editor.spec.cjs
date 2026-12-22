const {test,expect}=require('./admin-session.cjs');
test.setTimeout(90000);
const chrome=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if(require('node:fs').existsSync(chrome))test.use({launchOptions:{executablePath:chrome}});
test('compose formatting, smart links and inline image without changing real stories',async({page})=>{
 const profile={username:'editor',display_name:'Editor',role:'owner',photo_url:'',first_name:'',last_name:''};
 const saves=[];
 let article={id:1,title:'Editor test',slug:'editor-test',body:'<p>Opening paragraph</p>',references:'',category:null,status:'draft',tags:[],weekly_column:false,media:[]};
 await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url());const path=url.pathname;let data={};
  if(path==='/api/me/')data=profile;
  else if(path==='/api/csrf/')data={csrfToken:'test-token'};
  else if(path==='/api/categories/')data=[];
  else if(path==='/api/stories/')data=[article];
  else if(path==='/api/save-story/'){saves.push(route.request().headers()['content-type']||'');const media={id:9,url:'/api/media/9/',name:'test.png',alt:'Test image',caption:'A dance caption',credit:'',content_type:'image/webp',is_cover:false};article={...article,body:'<p style="font-size: 24px; line-height: 1.15; margin-bottom: 4px"><strong>Opening paragraph</strong></p><p>www.example.com writer@example.com +27821234567 #Dance</p><figure data-media-id="9" data-align="left" data-size="50%"><img src="/api/media/9/"/><figcaption>A dance caption</figcaption></figure><p>Text after image</p>',media:[media]};data={document:article,images:{}}}
  else if(path==='/api/stories/1/'){if(route.request().method()==='PATCH')article={...article,...route.request().postDataJSON()};data=article}
  else if(path==='/api/media/9/'){return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aazsAAAAASUVORK5CYII=','base64')})}
  return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://localhost:3001/stories');await page.getByRole('button',{name:'View Editor test'}).click();await expect(page).toHaveURL(/\/stories\/1$/);await page.reload();await expect(page.locator('.public-article-preview h1')).toHaveText('Editor test');await expect(page.locator('.workspace-header').getByRole('button',{name:'Back to stories'})).toBeVisible();await expect(page.locator('.workspace-header').getByRole('button',{name:'Delete article'})).toBeVisible();await expect(page.locator('.article-byline .article-status')).toHaveText('draft');await page.getByRole('button',{name:'Edit article',exact:true}).click();await expect(page).toHaveURL(/\/stories\/1\/edit$/);await page.reload();
 const editor=page.getByRole('textbox',{name:'Article body',exact:true});await expect(editor).toBeVisible();await expect(page.locator('select')).toHaveCount(0);await editor.click();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.press('Enter');await page.keyboard.type('www.example.com writer@example.com +27821234567 #Dance ');await page.keyboard.press('Space');
 await expect(editor.locator('a[href="https://www.example.com"]')).toHaveCount(1);await expect(editor.locator('a[href="mailto:writer@example.com"]')).toHaveCount(1);await expect(editor.locator('a[href="tel:+27821234567"]')).toHaveCount(1);await expect(editor.locator('a[href="/?tag=Dance"]')).toHaveCount(1);
 await page.keyboard.press('Enter');
 await page.locator('.smart-editor input[type=file]').first().setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('image')});
 await expect.poll(()=>saves.length).toBe(0);
 await expect(editor.locator('figure img')).toHaveCount(1);await page.keyboard.insertText('Text after image');await editor.locator('figure img').click();await page.getByRole('combobox',{name:'Image alignment',exact:true}).click();await page.getByRole('option',{name:'Wrap text on right',exact:true}).click();await page.getByRole('combobox',{name:'Image width',exact:true}).click();await page.getByRole('option',{name:'50%',exact:true}).click();await page.getByRole('button',{name:'Remove image from document',exact:true}).click();await expect(page.getByRole('dialog',{name:'Remove image?',exact:true})).toBeVisible();await page.getByRole('dialog',{name:'Remove image?',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();await expect(editor.locator('figure img')).toHaveCount(1);await page.getByRole('button',{name:'Image caption',exact:true}).click();await page.getByRole('textbox',{name:'Property value'}).fill('A dance caption');await page.getByRole('button',{name:'Apply',exact:true}).click();await editor.locator('p').first().click();await page.keyboard.press('Home');await page.keyboard.press('Shift+End');await page.getByRole('button',{name:'Bold',exact:true}).click();await expect(editor.locator('strong').first()).toBeVisible();await page.getByRole('combobox',{name:'Font size',exact:true}).click();await page.getByRole('option',{name:'24',exact:true}).click();await page.getByRole('combobox',{name:'Line spacing',exact:true}).click();await page.getByRole('option',{name:'Lines 1.15',exact:true}).click();await page.getByRole('combobox',{name:'Paragraph spacing',exact:true}).click();await page.getByRole('option',{name:'After paragraph · 4 px',exact:true}).click();await page.getByRole('button',{name:'Save article',exact:true}).click();await page.getByRole('button',{name:'OK',exact:true}).click();
 expect(saves).toHaveLength(1);expect(article.body.indexOf('Opening paragraph')).toBeLessThan(article.body.indexOf('<figure'));expect(article.body.indexOf('</figure>')).toBeLessThan(article.body.indexOf('Text after image'));
 await page.getByRole('button',{name:'Preview saved article'}).click();await expect(page.locator('.public-article-preview')).toContainText('Text after image');await expect(page.locator('.public-article-preview')).toContainText('A dance caption');expect(article.body).toContain('font-size: 24px');expect(article.body).toContain('line-height: 1.15');expect(article.body).toContain('margin-bottom: 4px');expect(article.body).toContain('<strong>');await page.getByRole('button',{name:'Edit article',exact:true}).click();await expect(editor.locator('figure img')).toHaveCount(1);await expect(editor).toContainText('A dance caption');await page.setViewportSize({width:390,height:844});await expect(editor).toBeVisible();expect(await editor.locator('figure').evaluate(el=>getComputedStyle(el).float)).toBe('none');
});
test('new story keeps an image local until Save article and removes undone images from the request',async({page})=>{
 const calls=[];let saved;
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;let data={};
  if(path==='/api/me/')data={username:'editor',display_name:'Editor',role:'owner',photo_url:''};
  else if(path==='/api/csrf/')data={csrfToken:'test-token'};
  else if(path==='/api/categories/')data=[];
  else if(path==='/api/stories/')data=[];
  else if(path==='/api/save-story/'){calls.push(route.request().headers()['content-type']||'');saved={id:21,title:'New document',slug:'new-document',body:'<p>Opening text</p><p>Continued text</p><p>Second paragraph</p>',references:'',category:null,status:'draft',tags:[],weekly_column:false,media:[]};data={document:saved,images:{}}
  }
  else if(path.startsWith('/api/media/'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aazsAAAAASUVORK5CYII=','base64')});
  return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://localhost:3001/stories');await page.getByRole('button',{name:'Write an article'}).click();await page.getByRole('textbox',{name:'title',exact:true}).fill('New document');
 const editor=page.getByRole('textbox',{name:'Article body',exact:true});await editor.fill('Opening text');await page.keyboard.press('ControlOrMeta+End');await page.keyboard.press('Shift+Enter');await page.keyboard.press('Shift+Enter');await page.keyboard.insertText('Continued text');await expect(editor.locator('br')).toHaveCount(2);await page.getByRole('button',{name:'Remove extra blank lines',exact:true}).click();await expect(editor.locator('br')).toHaveCount(1);await page.keyboard.press('ControlOrMeta+End');await page.keyboard.press('Enter');await page.keyboard.press('Enter');await page.keyboard.insertText('Second paragraph');await expect(editor.locator('p')).toHaveCount(3);await page.getByRole('button',{name:'Remove extra blank lines',exact:true}).click();await expect(editor.locator('p')).toHaveCount(2);await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(editor.locator('p')).toHaveCount(3);await expect(editor).toContainText('Second paragraph');await page.getByRole('button',{name:'Redo',exact:true}).click();await expect(editor.locator('p')).toHaveCount(2);await expect(editor).toContainText('Second paragraph');
 await page.locator('.smart-editor input[type=file]').first().setInputFiles({name:'image.png',mimeType:'image/png',buffer:Buffer.from('image')});
 await expect(editor.locator('figure')).toHaveCount(1);await expect(editor.locator('figure img')).toHaveAttribute('src',/^blob:/);expect(calls).toHaveLength(0);
 await editor.locator('figure img').click();await page.getByRole('button',{name:'Remove image from document',exact:true}).click();await page.getByRole('dialog',{name:'Remove image?',exact:true}).getByRole('button',{name:'Remove image',exact:true}).click();await expect(editor.locator('figure')).toHaveCount(0);
 await page.getByRole('button',{name:'Save article',exact:true}).click();await expect(page.getByRole('dialog',{name:'Success',exact:true})).toBeVisible();expect(calls).toHaveLength(1);expect(calls[0]).toContain('multipart/form-data');expect(saved.status).toBe('draft');expect(saved.body).toContain('Opening text');
});
test('selected words become a saved hyperlink with editable display text',async({page})=>{
 let article={id:1,title:'Portfolio link',slug:'portfolio-link',body:'<p>See My Portfolio</p>',references:'',category:null,status:'draft',tags:[],weekly_column:false,media:[]};
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;let data={};
  if(path==='/api/me/')data={username:'editor',display_name:'Editor',role:'owner',photo_url:''};
  else if(path==='/api/csrf/')data={csrfToken:'test-token'};
  else if(path==='/api/categories/')data=[];
  else if(path==='/api/stories/')data=[article];
  else if(path==='/api/stories/1/'){if(route.request().method()==='PATCH')article={...article,...route.request().postDataJSON()};data=article}
  else if(path==='/api/save-story/'){article={...article,body:'<p>See My Portfolio</p>'};data={document:article,images:{}}}
  return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://localhost:3001/stories/1/edit');
 const editor=page.getByRole('textbox',{name:'Article body',exact:true});await expect(editor).toBeVisible();await editor.locator('p').click({clickCount:3});await page.getByRole('button',{name:'Insert or edit link',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Link text',exact:true})).toHaveValue('See My Portfolio');await page.getByRole('textbox',{name:'Property value'}).fill('/portfolio');await page.getByRole('button',{name:'Apply',exact:true}).click();
 await expect(editor.locator('a')).toHaveText('See My Portfolio');await expect(editor.locator('a')).toHaveAttribute('href','/portfolio');await page.getByRole('button',{name:'Save article',exact:true}).click();await expect(page.getByRole('dialog',{name:'Success',exact:true})).toBeVisible();expect(article.body).toContain('href="/portfolio"');expect(article.body).toContain('See My Portfolio');
});
test('Publication image stays local and saves with the publication text',async({page})=>{
 let settings={about:'<p>Publication text</p>',contact_email:'editor@example.com',media:[]};
 let destination='';let saves=0;
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;let data={};
  if(path==='/api/me/')data={username:'editor',display_name:'Editor',role:'owner',photo_url:''};
  else if(path==='/api/csrf/')data={csrfToken:'test-token'};
  else if(path==='/api/settings/')data=settings
  else if(path==='/api/save-publication/'){destination=route.request().headers()['content-type']||'';saves++;const media={id:31,url:'/api/media/31/',name:'publication.png',alt:'',caption:'',credit:'',content_type:'image/webp',is_cover:false};settings={about:'<p>Publication text</p><figure data-media-id="31"><img src="/api/media/31/"/></figure><p>After image</p>',contact_email:'editor@example.com',media:[media]};data={document:settings,images:{}}
  }
  else if(path==='/api/media/31/')return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aazsAAAAASUVORK5CYII=','base64')});
  return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://localhost:3001/publication');
 const editor=page.getByRole('textbox',{name:'About the author and publication',exact:true});await expect(editor).toBeVisible();await expect(page.getByRole('button',{name:'Insert image at cursor'}).locator('svg')).toHaveCount(1);
 await editor.click();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.press('Enter');await page.locator('.smart-editor input[type=file]').setInputFiles({name:'publication.png',mimeType:'image/png',buffer:Buffer.from('image')});
 await expect(editor.locator('figure img')).toHaveCount(1);await expect(editor.locator('figure img')).toHaveAttribute('src',/^blob:/);expect(saves).toBe(0);
 await page.keyboard.insertText('After image');await page.getByRole('button',{name:'Save details',exact:true}).click();await expect(page.getByRole('dialog',{name:'Success',exact:true})).toBeVisible();expect(saves).toBe(1);expect(destination).toContain('multipart/form-data');expect(settings.about).toContain('/api/media/31/');expect(settings.about.indexOf('</figure>')).toBeLessThan(settings.about.indexOf('After image'));
});
test('image preview is local, undo removes it, and text-only saves remain valid',async({page})=>{
 let settings={about:Array.from({length:20},(_,i)=>'<p>Keep paragraph '+i+'</p>').join(''),contact_email:'editor@example.com',media:[]};let saves=0;
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aazsAAAAASUVORK5CYII=','base64');
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;let data={};
  if(path==='/api/me/')data={username:'editor',display_name:'Editor',role:'owner',photo_url:''};
  else if(path==='/api/csrf/')data={csrfToken:'test-token'};
  else if(path==='/api/settings/')data=settings
  else if(path==='/api/save-publication/'){saves++;data={document:settings,images:{}}}
  else if(path==='/api/media/41/')return route.fulfill({contentType:'image/png',body:png});
  return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://localhost:3001/publication');const editor=page.getByRole('textbox',{name:'About the author and publication',exact:true});await expect(editor).toBeVisible();await editor.locator('p').last().click();await page.keyboard.press('ControlOrMeta+End');
 await page.locator('.smart-editor input[type=file]').setInputFiles({name:'photo.png',mimeType:'image/png',buffer:png});
 const image=editor.locator('figure img');await expect(image).toHaveCount(1);await expect(image).toHaveAttribute('src',/^blob:/);await expect.poll(()=>image.evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);await expect(page.getByRole('button',{name:'Save details'})).toBeEnabled();
 await expect.poll(()=>image.evaluate(img=>{const y=img.getBoundingClientRect().top;return y>=0&&y<innerHeight})).toBe(true);
 await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(image).toHaveCount(0);await expect(editor).toContainText('Keep paragraph 19');expect(saves).toBe(0);
 await page.getByRole('button',{name:'Save details'}).click();await expect(page.getByRole('dialog',{name:'Success',exact:true})).toBeVisible();expect(saves).toBe(1);expect(settings.about).not.toContain('blob:');
});
