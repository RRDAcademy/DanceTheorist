"use client";
import {useEffect,useId,useLayoutEffect,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';

export type DropdownOption={value:string;label:string;disabled?:boolean};
type DropdownProps={options:DropdownOption[];value?:string;defaultValue?:string;onChange?:(value:string)=>void;ariaLabel:string;name?:string;disabled?:boolean;placeholder?:string;style?:CSSProperties;portalMenu?:boolean;preserveFocus?:boolean};

export default function Dropdown({options,value,defaultValue,onChange,ariaLabel,name,disabled=false,placeholder='Choose an option',style,portalMenu=false,preserveFocus=false}:DropdownProps) {
  const id=useId();
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const menu=useRef<HTMLDivElement>(null);
  const search=useRef('');
  const searchTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const [open,setOpen]=useState(false);
  const [menuStyle,setMenuStyle]=useState<CSSProperties>({});
  const [internalValue,setInternalValue]=useState(defaultValue??options[0]?.value??'');
  const selectedValue=value??internalValue;
  const selected=options.findIndex(option=>option.value===selectedValue);
  const [active,setActive]=useState(selected);
  const current=options[selected];

  useEffect(()=>{
    if(!open)return;
    const closeOutside=(event:PointerEvent)=>{const target=event.target as Node;if(!root.current?.contains(target)&&!menu.current?.contains(target))setOpen(false)};
    document.addEventListener('pointerdown',closeOutside);
    return()=>document.removeEventListener('pointerdown',closeOutside);
  },[open]);
  useLayoutEffect(()=>{
    if(!open||!portalMenu)return;
    const place=()=>{
      const rect=trigger.current?.getBoundingClientRect();
      if(!rect)return;
      const maxHeight=Math.min(320,window.innerHeight*.5);
      const below=window.innerHeight-rect.bottom-8;
      const above=rect.top-8;
      const opensAbove=below<Math.min(maxHeight,options.length*42+12)&&above>below;
      const height=Math.max(80,Math.min(maxHeight,opensAbove?above:below));
      setMenuStyle({position:'fixed',left:rect.left,right:'auto',width:rect.width,maxHeight:height,...(opensAbove?{bottom:window.innerHeight-rect.top+4,top:'auto'}:{top:rect.bottom+4,bottom:'auto'})});
    };
    place();
    window.addEventListener('resize',place);
    window.addEventListener('scroll',place,true);
    return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true)};
  },[open,portalMenu,options.length]);
  useEffect(()=>()=>{if(searchTimer.current)clearTimeout(searchTimer.current)},[]);

  function firstEnabled(from:number,direction:1|-1) {
    if(!options.length)return -1;
    for(let step=0;step<options.length;step++) {
      const index=(from+direction*step+options.length)%options.length;
      if(!options[index].disabled)return index;
    }
    return -1;
  }
  function choose(index:number) {
    const option=options[index];
    if(!option||option.disabled)return;
    if(value===undefined)setInternalValue(option.value);
    onChange?.(option.value);
    setActive(index);
    setOpen(false);
  }
  function keyDown(event:KeyboardEvent<HTMLButtonElement>) {
    if(event.key==='Tab'&&open){setOpen(false);return}
    if(event.key==='ArrowDown'||event.key==='ArrowUp') {
      event.preventDefault();
      const direction=event.key==='ArrowDown'?1:-1;
      if(!open) {setOpen(true);setActive(selected>=0?selected:firstEnabled(0,direction));}
      else setActive(firstEnabled(active+direction,direction));
    } else if(event.key==='Home'&&open) {event.preventDefault();setActive(firstEnabled(0,1));}
    else if(event.key==='End'&&open) {event.preventDefault();setActive(firstEnabled(options.length-1,-1));}
    else if((event.key==='Enter'||event.key===' ')&&open) {event.preventDefault();choose(active);}
    else if((event.key==='Enter'||event.key===' ')&&!open) {event.preventDefault();setActive(selected);setOpen(true);}
    else if(event.key==='Escape'&&open) {event.preventDefault();setOpen(false);}
    else if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey) {
      search.current+=event.key.toLocaleLowerCase();
      if(searchTimer.current)clearTimeout(searchTimer.current);
      searchTimer.current=setTimeout(()=>{search.current=''},700);
      const start=selected<0?0:selected+1;
      const found=options.findIndex((option,index)=>index>=start&&!option.disabled&&option.label.toLocaleLowerCase().startsWith(search.current));
      const wrapped=found<0?options.findIndex(option=>!option.disabled&&option.label.toLocaleLowerCase().startsWith(search.current)):found;
      if(wrapped>=0){setActive(wrapped);setOpen(true);}
    }
  }

  return <div className="custom-dropdown" ref={root} style={style}>
    {name&&<input className="custom-dropdown-value" type="hidden" name={name} value={selectedValue}/>}
    <button ref={trigger} type="button" className="custom-dropdown-trigger" role="combobox" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={id+'-list'} aria-activedescendant={open&&active>=0?id+'-option-'+active:undefined} disabled={disabled} onMouseDown={event=>{if(preserveFocus)event.preventDefault()}} onClick={()=>{setActive(selected>=0?selected:firstEnabled(0,1));setOpen(value=>!value)}} onKeyDown={keyDown}>
      <span>{current?.label||placeholder}</span>
      <svg className="custom-dropdown-chevron" aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m3 5.5 5 5 5-5"/></svg>
    </button>
    {open&&(()=>{const menuContent=<div ref={menu} className={'custom-dropdown-menu'+(portalMenu?' custom-dropdown-menu-portal':'')} style={portalMenu?menuStyle:undefined} id={id+'-list'} role="listbox" aria-label={ariaLabel}>
      {options.map((option,index)=><button type="button" tabIndex={-1} role="option" aria-selected={index===selected} aria-disabled={option.disabled||undefined} className={'custom-dropdown-option'+(index===active?' is-active':'')} id={id+'-option-'+index} key={option.value} disabled={option.disabled} onMouseEnter={()=>setActive(index)} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(index)}>{option.label}</button>)}
    </div>;const portalTarget=root.current?.closest('dialog')||document.body;return portalMenu&&typeof document!=='undefined'?createPortal(menuContent,portalTarget):menuContent})()}
  </div>;
}
