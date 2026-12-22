const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
require.extensions['.tsx']=(module,filename)=>{
  const compiled=ts.transpileModule(readFileSync(filename,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}});
  module._compile(compiled.outputText,filename);
};
for(const app of ['admin','public']) {
  const Byline=require(path.resolve(app,'app/ArticleByline.tsx')).default;
  test(`${app}: author precedes backend-formatted date with person avatar`,()=>{
    const html=renderToStaticMarkup(React.createElement(Byline,{article:{author_name:'Dr Jane Doe',published_at:'2026-12-22T01:30:00+02:00',published_date:'22/12/2026',published_time:'01:30',display_timezone:'Africa/Johannesburg'}}));
    assert.ok(html.indexOf('Dr Jane Doe')<html.indexOf('22/12/2026'));
    assert.match(html,/<svg/);
    const displayedTime=html.match(/<time[^>]*>(.*?)<\/time>/)[1].replace(/<[^>]*>/g,'');
    if(app==='public')assert.equal(displayedTime,'22/12/2026');
    else {assert.match(displayedTime,/01:30/);assert.match(displayedTime,/SAST/);}
    assert.match(html,/Africa\/Johannesburg/);
  });
  test(`${app}: supplied author photo replaces placeholder`,()=>{
    const html=renderToStaticMarkup(React.createElement(Byline,{article:{author_name:'Jane',author_photo_url:'/api/authors/1/photo/'}}));
    assert.match(html,/<img/);
    assert.doesNotMatch(html,/<svg/);
    assert.doesNotMatch(html,/<time/);
  });
}
