"use client";
import {useEffect,useRef} from 'react';

type EditorProps={
  value:string;
  onChange:(value:string)=>void;
  label?:string;
  minHeight?:number;
};

export default function Editor({value,onChange,label='Article body',minHeight=300}:EditorProps) {
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(ref.current&&ref.current.innerHTML!==value&&document.activeElement!==ref.current) {
      ref.current.innerHTML=value;
    }
  },[value]);

  function command(name:string,arg?:string) {
    ref.current?.focus();
    document.execCommand(name,false,arg);
    onChange(ref.current?.innerHTML||'');
  }

  return <div className="text-editor">
    <div className="toolbar" role="toolbar" aria-label={`${label} formatting`}>
      {[
        ['bold','Bold'],['italic','Italic'],
        ['insertUnorderedList','Bullet list'],['insertOrderedList','Numbered list'],
      ].map(([cmd,title])=><button type="button" key={cmd} onMouseDown={event=>event.preventDefault()} onClick={()=>command(cmd)}>{title}</button>)}
      <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>command('formatBlock','p')}>Paragraph</button>
      <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>command('formatBlock','h2')}>Heading</button>
      <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>command('formatBlock','blockquote')}>Quote</button>
      <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>{
        const url=prompt('Link URL');
        if(url&&/^https?:\/\//i.test(url))command('createLink',url);
      }}>Link</button>
    </div>
    <div ref={ref} className="text-editor-content" role="textbox" aria-label={label} aria-multiline="true"
      contentEditable suppressContentEditableWarning
      onPaste={event=>{event.preventDefault();command('insertText',event.clipboardData.getData('text/plain'))}}
      onDrop={event=>{event.preventDefault();command('insertText',event.dataTransfer.getData('text/plain'))}}
      onInput={()=>onChange(ref.current?.innerHTML||'')}
      style={{minHeight}}/>
  </div>;
}
