import type {ReactNode} from 'react';

type FieldControl=HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement;

export function FieldLabel({children,required=false}:{children:ReactNode;required?:boolean}){
 return <span className="field-label-text">{children}{required&&<span className="required-marker" aria-hidden="true"> *</span>}</span>;
}

export function FormError({message}:{message:string}){
 return message?<p className="form-validation-error" role="alert">{message}</p>:null;
}

export function validateNativeForm(form:HTMLFormElement):string|null{
 const controls=Array.from(form.querySelectorAll('input,select,textarea')) as FieldControl[];
 const invalid=controls.find(control=>control.willValidate&&!control.disabled&&!control.validity.valid);
 if(!invalid)return null;
 invalid.setAttribute('aria-invalid','true');
 const label=(invalid.labels?.[0]?.textContent||invalid.name||'This field').replace(/\*/g,'').replace(/\(optional\)/ig,'').trim();
 let message=`Check ${label.toLowerCase()}.`;
 if(invalid.validity.valueMissing)message=`${label} is required.`;
 else if(invalid.validity.typeMismatch&&invalid instanceof HTMLInputElement&&invalid.type==='email')message='Enter a valid email address.';
 else if(invalid.validity.typeMismatch&&invalid instanceof HTMLInputElement&&invalid.type==='url')message='Enter a valid link.';
 else if(invalid.validity.tooShort){const minLength=invalid instanceof HTMLInputElement||invalid instanceof HTMLTextAreaElement?invalid.minLength:0;message=`${label} must be at least ${minLength} characters.`}
 else if(invalid.validity.tooLong){const maxLength=invalid instanceof HTMLInputElement||invalid instanceof HTMLTextAreaElement?invalid.maxLength:0;message=`${label} must be ${maxLength} characters or fewer.`}
 invalid.focus();
 return message;
}

export function clearInvalidField(target:EventTarget|null){
 if(target instanceof HTMLInputElement||target instanceof HTMLSelectElement||target instanceof HTMLTextAreaElement){
  if(target.validity.valid)target.removeAttribute('aria-invalid');
 }
}
