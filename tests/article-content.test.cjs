const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');

// Exercise the real TSX renderers without a browser or another test dependency.
function loadRenderer(app) {
  const filename=path.resolve(app,'app/ArticleContent.tsx');
  const compiled=ts.transpileModule(readFileSync(filename,'utf8'),{
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS},
  });
  const loaded=new Module(filename,module);
  loaded.filename=filename;
  loaded.paths=Module._nodeModulePaths(path.dirname(filename));
  loaded._compile(compiled.outputText,filename);
  return loaded.exports.default;
}

for(const app of ['admin','public']){
 test(app+': document preserves image position and formatting',()=>{
  const Component=loadRenderer(app);const body='<p>Before</p><figure data-media-id="1" data-align="right" data-size="50%"><img src="/api/media/1/" alt="Dance"><figcaption>Caption</figcaption></figure><p style="color: #790d20">After</p>';
  const html=renderToStaticMarkup(React.createElement(Component,{article:{body}}));
  assert.ok(html.indexOf('Before')<html.indexOf('<figure'));assert.ok(html.indexOf('</figure>')<html.indexOf('After'));assert.match(html,/data-align="right"/);assert.match(html,/Caption/);assert.match(html,/color: #790d20/);
  assert.ok(html.includes('/api/media/1/'));
 });
}
