export default function EmptyState({message}:{message:string}){
 return <div className="admin-empty-state" role="status"><p>{message}</p></div>;
}
