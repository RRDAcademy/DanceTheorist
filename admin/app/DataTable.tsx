import {ReactNode} from 'react';

export type TableColumn<Row>={key:string;heading:string;render:(row:Row)=>ReactNode};
export default function DataTable<Row>({columns,rows,rowKey,emptyMessage}:{columns:TableColumn<Row>[];rows:Row[];rowKey:(row:Row)=>string|number;emptyMessage:string}){
 return <div className="data-table-wrap">{rows.length?<table className="data-table"><thead><tr>{columns.map(column=><th key={column.key} scope="col">{column.heading}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={rowKey(row)}>{columns.map(column=><td key={column.key}>{column.render(row)}</td>)}</tr>)}</tbody></table>:<p className="data-table-empty">{emptyMessage}</p>}</div>
}
