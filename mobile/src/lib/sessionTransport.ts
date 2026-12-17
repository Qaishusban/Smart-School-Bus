// The PIN token belongs only to this project's PostgREST table requests.
let session: string | undefined;
export function bindSession(value?:string){ session=value }
const staff: Record<string,string> = {
 parents:'id,school_id,student_id,full_name,phone,relation,created_at,username,can_login,can_receive_notifications,notes,instruction_date,is_active,photo_url,email,student_ids',
 teachers:'id,school_id,full_name,phone,email,subject,national_id,is_active,username,created_at,route_id,photo_url,name,mobile,home_lat,home_lng,home_address,teacher_code',
 drivers:'id,school_id,full_name,phone,bus_number,is_active,created_at,national_id,driver_license_number,driver_license_expiry,bus_license_number,bus_license_expiry,backup_driver_name,photo_url,phone_number,bus_id,username,avatar_url'
};
const pinColumns:Record<string,string>={
 parents:'id,school_id,full_name,phone,relation,photo_url,is_active,can_login',
 teachers:'id,school_id,full_name,name,phone,mobile,photo_url,route_id,is_active',
 drivers:'id,school_id,full_name,phone,phone_number,bus_id,bus_number,photo_url,avatar_url,is_active'
};
export function tableFetch(base:string):typeof fetch {
 return async (input,init)=>{
   const address=String(input);
   if(!base||!address.startsWith(base.replace(/\/$/,'')+'/rest/v1/'))return fetch(input,init);
   const url=new URL(address);
   const table=/^\/rest\/v1\/([a-z_]+)$/.exec(url.pathname)?.[1];
   if(!table)return fetch(input,init);
   const token=session;
   const headers=new Headers(init?.headers);
   const supplied=headers.get('x-smart-bus-session');
   if(supplied!==null&&supplied!==token)throw Error('SESSION_CHANGED');
   if(token)headers.set('x-smart-bus-session',token);
   const cols=(token?pinColumns:staff)[table];
   if(typeof cols==='string'&&url.searchParams.get('select')==='*')url.searchParams.set('select',cols);
   const res=await fetch(url.toString(),{...init,headers});
   if(session!==token)throw Error('SESSION_CHANGED');
   return res;
 };
}
