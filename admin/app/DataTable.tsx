import {ReactNode} from 'react';
import EmptyState from './EmptyState';

export type TableColumn<Row>={key:string;heading:string;render:(row:Row)=>ReactNode};
export default function DataTable<Row>({columns,rows,rowKey,emptyMessage,onRowClick,rowLabel,className}:{columns:TableColumn<Row>[];rows:Row[];rowKey:(row:Row)=>string|number;emptyMessage:string;onRowClick?:(row:Row)=>void;rowLabel?:(row:Row)=>string;className?:string}){
 return <div className={['data-table-wrap',className].filter(Boolean).join(' ')}>{rows.length?<table className="data-table"><thead><tr>{columns.map(column=><th key={column.key} scope="col">{column.heading}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={rowKey(row)} onClick={onRowClick?()=>onRowClick(row):undefined} onKeyDown={onRowClick?event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();onRowClick(row)}}:undefined} tabIndex={onRowClick?0:undefined} role={onRowClick?'link':undefined} aria-label={onRowClick?rowLabel?.(row):undefined} className={onRowClick?'data-table-row-clickable':undefined}>{columns.map(column=><td key={column.key} data-label={column.heading}>{column.render(row)}</td>)}</tr>)}</tbody></table>:<EmptyState message={emptyMessage}/>}</div>
}
