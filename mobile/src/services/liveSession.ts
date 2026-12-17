import {bindSession} from '../lib/sessionTransport';
import { supabase } from '../lib/supabase';
import type {AppUser} from '../types/auth';

let active: {role:string; id:string; token:string} | null = null;

export function setActivePin(user:AppUser|null, token?:string) {
  active = user && token ? {role:user.role,id:user.id,token} : null;
  bindSession(active?.token);
}

export function pinFor(role:string, id?:string|null) {
  if (!active || active.role!==role || (id!==undefined && active.id!==id)) {
    throw new Error('SESSION_NOT_FOUND');
  }
  return active.token;
}

export async function validatePin(user:AppUser, token:string) {
  if (!token) return false;
  const {data,error}=await supabase.rpc('validate_pin_session_v1',{p_token:token});
  if(error) throw error;
  return data?.ok===true && data.role===user.role &&
    data.user_id===user.id && data.school_id===user.school_id;
}

export async function readPreferences(role:string,id:string){
  const {data,error}=await supabase.rpc('get_my_notification_preferences_v2',{p_token:role==='admin'?null:pinFor(role,id)});
  if(error || data?.ok!==true) throw new Error('PREFERENCES_READ_FAILED');
  return data.preferences;
}

export async function writePreferences(role:string,id:string,values:Record<string,boolean>){
  const {data,error}=await supabase.rpc('save_my_notification_preferences_v2',{
    p_token:role==='admin'?null:pinFor(role,id),p_preferences:values
  });
  if(error || data?.ok!==true) throw new Error('PREFERENCES_WRITE_FAILED');
  return data;
}
