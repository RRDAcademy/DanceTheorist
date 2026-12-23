import type {ButtonHTMLAttributes,ReactNode} from 'react';
import './Button.css';

type ButtonVariant='primary'|'secondary'|'danger'|'quiet'|'icon';
type ButtonSize='small'|'medium'|'large';
export type ButtonProps=Omit<ButtonHTMLAttributes<HTMLButtonElement>,'children'> & {children:ReactNode;variant?:ButtonVariant;size?:ButtonSize;loading?:boolean;loadingText?:string};
export default function Button({children,variant='primary',size='medium',loading=false,loadingText,className='',disabled,...props}:ButtonProps){
 return <button {...props} className={['admin-button','admin-button-'+variant,'admin-button-'+size,className].filter(Boolean).join(' ')} disabled={disabled||loading} aria-busy={loading||undefined}>{loading&&loadingText?loadingText:children}</button>;
}
