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

for(const app of ['admin','public']) {
  const Component=loadRenderer(app);
  const media=[{id:1,url:'/cover.png',alt:'Cover',caption:'',credit:'',content_type:'image/png',is_cover:true}];
  const render=blocks=>renderToStaticMarkup(React.createElement(Component,{
    article:{body:'<p>Saved article body</p>',blocks,media},
  }));

  test(`${app}: image layout retains saved body and image`,()=>{
    const html=render([{type:'image',text:'',media_id:1}]);
    assert.match(html,/<p>Saved article body<\/p>/);
    assert.match(html,/<img/);
  });

  test(`${app}: empty split sections retain saved body`,()=>{
    const html=render([{type:'split',text:'<p><br></p>',media_id:1}]);
    assert.match(html,/<p>Saved article body<\/p>/);
    assert.match(html,/<img/);
  });

  test(`${app}: blank rich text sections do not hide body`,()=>{
    const html=render([{type:'text',text:'<p>&nbsp; &#160; &#xA0;</p>'}]);
    assert.match(html,/<p>Saved article body<\/p>/);
  });

  test(`${app}: text layouts retain their existing precedence`,()=>{
    const html=render([{type:'text',text:'<p>Layout article text</p>'}]);
    assert.match(html,/<p>Layout article text<\/p>/);
    assert.doesNotMatch(html,/Saved article body/);
  });

  test(`${app}: articles without layout sections retain body`,()=>{
    assert.match(render([]),/<p>Saved article body<\/p>/);
  });
}

test('public: main cover is rendered once when referenced by layout sections',()=>{
  const Component=loadRenderer('public');
  const html=renderToStaticMarkup(React.createElement(Component,{article:{
    body:'<p>Story alongside the image</p>',
    blocks:[{type:'image',text:'',media_id:1}],
    media:[{id:1,url:'/cover.png',alt:'Cover',caption:'',credit:'',content_type:'image/png',is_cover:true}],
  }}));
  assert.equal((html.match(/<img\b/g)||[]).length,1);
  assert.match(html,/article-lead-image/);
  assert.match(html,/Story alongside the image/);
});

test('public: a split using the lead image retains its text and other selected images',()=>{
  const Component=loadRenderer('public');
  const html=renderToStaticMarkup(React.createElement(Component,{article:{
    body:'<p>Old body</p>',
    blocks:[{type:'split',text:'<p>Current section</p>',media_id:1},{type:'image',text:'',media_id:2}],
    media:[
      {id:1,url:'/cover.png',alt:'Cover',caption:'Caption',credit:'Credit',content_type:'image/png',is_cover:true},
      {id:2,url:'/second.png',alt:'Second image',caption:'',credit:'',content_type:'image/png'},
    ],
  }}));
  assert.equal((html.match(/<img\b/g)||[]).length,2);
  assert.match(html,/Current section/);
  assert.match(html,/Caption/);
  assert.match(html,/Second image/);
  assert.doesNotMatch(html,/Old body/);
});
