"use client";

type Props={label:string;onClick:()=>void};

export default function BackButton({label,onClick}:Props){
  return <button className="admin-back-button" type="button" aria-label={label} title={label} onClick={onClick}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
  </button>;
}
