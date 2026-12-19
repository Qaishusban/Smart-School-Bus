import * as Crypto from 'expo-crypto';
import {pinFor} from './liveSession';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

import {
  Platform,
} from 'react-native';

import {
  supabase,
} from '../lib/supabase';

import {
  openRoleNotifications,
} from '../navigation/navigationRef';

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const PUSH_TOKEN_KEY =
  'smart_school_bus_expo_push_token_v2';

const PUSH_DEVICE_ID_KEY =
  'smart_school_bus_installation_v3';

let presentationConfigured =
  false;

const ANDROID_NOTIFICATION_CHANNEL_ID =
  'smart-school-bus-default';

const ANDROID_NOTIFICATION_CHANNEL_NAME =
  'Smart School Bus';

async function ensureAndroidNotificationChannel() {
  if (
    Platform.OS !==
    'android'
  ) {
    return;
  }

  await Notifications
    .setNotificationChannelAsync(
      ANDROID_NOTIFICATION_CHANNEL_ID,
      {
        name:
          ANDROID_NOTIFICATION_CHANNEL_NAME,

        description:
          'School bus trips, alerts, attendance, and school notifications.',

        importance:
          Notifications.AndroidImportance.MAX,

        sound:
          'default',

        enableVibrate:
          true,

        vibrationPattern: [
          0,
          250,
          250,
          250,
        ],

        showBadge:
          true,

        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,

        bypassDnd:
          false,
      }
    );
}

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type SupportedPushRole =
  | 'parent'
  | 'teacher'
  | 'driver'
  | 'admin';

export type PushIdentity = {
  id?: string | null;
  role?: string | null;

  full_name?: string | null;
  username?: string | null;

  school_id?: string | null;
  route_id?: string | null;
  bus_id?: string | null;

  raw?: Record<string, any> | null;
};

export type PushRegistrationResult = {
  token: string | null;

  permission:
    | Notifications.PermissionStatus
    | null;

  role?: SupportedPushRole | null;

  linkedId?: string | null;

  saved?: boolean;
  issue?:string;
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function isUuid(
  value: unknown
): value is string {
  if (
    typeof value !==
    'string'
  ) {
    return false;
  }

  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value.trim()
  );
}

function uuidOrNull(
  value: unknown
) {
  return isUuid(value)
    ? value.trim()
    : null;
}

function normalizeRole(
  value: unknown
): SupportedPushRole | null {
  const role =
    String(
      value ?? ''
    )
      .trim()
      .toLowerCase();

  if (
    role === 'parent'
  ) {
    return 'parent';
  }

  if (
    role === 'teacher'
  ) {
    return 'teacher';
  }

  if (
    role === 'driver'
  ) {
    return 'driver';
  }

  if (
    [
      'admin',
      'school_admin',
      'super_admin',
    ].includes(role)
  ) {
    return 'admin';
  }

  return null;
}

function projectId() {
  return (
    Constants.expoConfig
      ?.extra
      ?.eas
      ?.projectId ??
    Constants.easConfig
      ?.projectId ??
    null
  );
}

function appVersion() {
  return (
    Constants.expoConfig
      ?.version ??
    null
  );
}

type Installation = {p_device_id:string; p_device_secret:string};
let installation:Promise<Installation>|undefined;
let generation=0;
let queue=Promise.resolve();
function enqueue<T>(work:()=>Promise<T>) {
  const result=queue.then(work);
  queue=result.then(()=>undefined,()=>undefined);
  return result;
}
let expoIdentity:Promise<string>|undefined;
async function localIdentifier(){
 const key='smart_school_bus_expo_installation_v1';
 const saved=await SecureStore.getItemAsync(key);
 if(saved&&/^[0-9a-f]{32}$/.test(saved))return saved;
 const raw=Array.from(await Crypto.getRandomBytesAsync(16),x=>x.toString(16).padStart(2,'0')).join('');
 await SecureStore.setItemAsync(key,raw);
 return raw;
}
async function loadInstallation():Promise<Installation>{
  const raw=await SecureStore.getItemAsync(PUSH_DEVICE_ID_KEY);
  if(raw){
    const saved=JSON.parse(raw);
    if(!/^sb2_[a-f0-9]{32}$/.test(saved.p_device_id)||!/^[a-f0-9]{64}$/.test(saved.p_device_secret))throw Error('DEVICE_INVALID');
    return saved;
  }
  const bytes=await Crypto.getRandomBytesAsync(48);
  const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const created={p_device_id:'sb2_'+hex.slice(0,32),p_device_secret:hex.slice(32)};
  await SecureStore.setItemAsync(PUSH_DEVICE_ID_KEY,JSON.stringify(created));
  return created;
}
function device(){
  return installation??=loadInstallation().catch(error=>{installation=undefined;throw error});
}

let recipient:PushIdentity|null=null;
export function bindRecipient(user:PushIdentity|null){recipient=user;++generation}
export function matchesRecipient(data:Record<string,any>){
 const role=normalizeRole(data.recipient_role??data.role);
 return !!recipient&&!!role&&role===normalizeRole(recipient.role)&&!!recipient.school_id&&
 data.school_id===recipient.school_id&&!!recipient.id&&data.recipient_linked_id===recipient.id;
}
export function configurePushNotificationPresentation() {
  if (
    presentationConfigured
  ) {
    return;
  }

  presentationConfigured =
    true;

  Notifications.setNotificationHandler({
    handleNotification:
      async notification=>{
        const show=matchesRecipient(notification.request.content.data);
        return {shouldShowBanner:show,shouldShowList:show,shouldPlaySound:show,shouldSetBadge:show};
      },
  });
}

/* -------------------------------------------------------------------------- */
/* Unified token registration                                                 */
/* -------------------------------------------------------------------------- */

async function saveUnifiedPushToken(user:PushIdentity,expoToken:string,attempt:number){
  const role=normalizeRole(user.role);
  const linkedId=uuidOrNull(user.id);
  if(!role||!linkedId||generation!==attempt)throw Error('SESSION_CHANGED');
  const args={...await device(),p_token:role==='admin'?null:pinFor(role,linkedId)};
  const enrolled=await supabase.rpc('enroll_push_device_v1',args);
  if(enrolled.error||!enrolled.data?.ok||generation!==attempt)throw Error(enrolled.data?.error||'ENROLLMENT_FAILED');
  const res=await supabase.rpc('register_push_device_v2',{
    ...args,p_expo_push_token:expoToken,p_platform:Platform.OS,p_app_version:appVersion()
  });
  if(res.error||!res.data?.ok||generation!==attempt)throw Error(res.data?.error||'REGISTRATION_FAILED');
  await SecureStore.setItemAsync(PUSH_TOKEN_KEY,expoToken);
  return {role,linkedId};
}

export async function registerForPushNotifications(
  user?: PushIdentity | null, native?:Notifications.DevicePushToken
): Promise<PushRegistrationResult> {
  const attempt=generation;
  configurePushNotificationPresentation();

  try {
    await ensureAndroidNotificationChannel();
  } catch (
    error
  ) {
    console.log(
      '[push] Android channel setup failed:',
      error
    );
  }

  if (
    !user?.id ||
    !user?.role
  ) {
    return {
      token:
        null,

      permission:
        null,

      role:
        null,

      linkedId:
        null,

      saved:
        false,
    };
  }

  const role =
    normalizeRole(
      user.role
    );

  const linkedId =
    uuidOrNull(
      user.id
    );

  if (
    !role ||
    !linkedId
  ) {
    console.log(
      '[push] unsupported identity'
    );

    return {
      token:
        null,

      permission:
        null,

      role,
      linkedId,
      saved:
        false,
    };
  }

  const current =
    await Notifications
      .getPermissionsAsync();

  let status =
    current.status;

  if (
    status !==
    'granted'
  ) {
    const requested =
      await Notifications
        .requestPermissionsAsync();

    status =
      requested.status;
  }

  if (
    status !==
    'granted'
  ) {
    console.log(
      '[push] permission not granted:',
      status
    );

    return {
      token:
        null,

      permission:
        status,

      role,

      linkedId,

      saved:
        false,
    };
  }

  const easProjectId =
    projectId();

  if (
    !easProjectId
  ) {
    console.log(
      '[push] EAS projectId is missing.'
    );

    return {
      token:
        null,

      permission:
        status,

      role,

      linkedId,

      saved:
        false,
    };
  }

  try {
    const raw=await (expoIdentity??=localIdentifier().catch(e=>{expoIdentity=undefined;throw e}));
    if(attempt!==generation)throw Error('SESSION_CHANGED');
    // Keep one Expo installation identifier per protected app installation.

    const deviceId=[raw.slice(0,8),raw.slice(8,12),'4'+raw.slice(13,16),'a'+raw.slice(17,20),raw.slice(20)].join('-');
    const response=await Notifications.getExpoPushTokenAsync({projectId:easProjectId,deviceId,devicePushToken:native});

    const token =
      response.data;

    const saved=await enqueue(()=>saveUnifiedPushToken(user,token,attempt));

    return {
      token,

      permission:
        status,

      role:
        saved.role,

      linkedId:
        saved.linkedId,

      saved:
        true,
    };
  } catch (
    error: any
  ) {
    const issue=String(error?.message);
    return {
      issue:['DEVICE_LOGOUT_REQUIRED','DEVICE_RECORD_CONFLICT','TOKEN_BOUND_TO_OTHER_DEVICE','INVALID_SESSION','ADMIN_SESSION_REQUIRED','SESSION_CHANGED','SESSION_NOT_FOUND','UNAUTHORIZED','PIN_SESSION_REQUIRED','INVALID_DEVICE_CREDENTIAL','DEVICE_SECRET_MISMATCH','ENROLLMENT_FAILED','REGISTRATION_FAILED'].includes(issue)?issue:'EXPO_TOKEN',
      token:
        null,

      permission:
        status,

      role,

      linkedId,

      saved:
        false,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Notification tap                                                          */
/* -------------------------------------------------------------------------- */

function pushData(
  response:
    Notifications.NotificationResponse
) {
  return (
    response.notification
      .request.content
      .data as
        | Record<
            string,
            any
          >
        | undefined
  );
}

let lastTap:string|undefined;
function handleNotificationResponse(
  response:
    Notifications.NotificationResponse
) {
  const payload=pushData(response)??{};
  if(!matchesRecipient(payload))return;
  const key=response.notification.request.identifier;
  if(key && key===lastTap)return;
  lastTap=key;
  void Notifications.clearLastNotificationResponseAsync().catch(()=>undefined);
  const data =
    pushData(
      response
    ) ?? {};

  const notificationId =
    data.notification_id ??
    data.notificationId ??
    data.id ??
    null;

  const role =
    normalizeRole(
      data.recipient_role ??
      data.user_role ??
      data.role
    );

  const screen =
    String(
      data.screen ?? ''
    );

  let resolvedRole =
    role;

  if (
    !resolvedRole
  ) {
    if (
      screen ===
      'ParentNotifications'
    ) {
      resolvedRole =
        'parent';
    } else if (
      screen ===
      'TeacherNotifications'
    ) {
      resolvedRole =
        'teacher';
    } else if (
      screen ===
      'DriverNotifications'
    ) {
      resolvedRole =
        'driver';
    } else if (
      screen ===
      'AdminNotifications'
    ) {
      resolvedRole =
        'admin';
    }
  }

  if (
    !resolvedRole
  ) {
    console.log(
      '[push] notification tap has no role'
    );

    return;
  }

  openRoleNotifications(
    resolvedRole,
    notificationId
      ? String(
          notificationId
        )
      : null
  );
}

export function attachPushNotificationListeners() {
  const responseSubscription =
    Notifications
      .addNotificationResponseReceivedListener(
        handleNotificationResponse
      );

  return () => {
    responseSubscription
      .remove();
  };
}

export async function openLastNotificationResponseIfAny() {
  try {
    const response =
      await Notifications
        .getLastNotificationResponseAsync();

    if (
      response
    ) {
      handleNotificationResponse(
        response
      );
    }
  } catch (
    error
  ) {
    console.log(
      '[push] last response:',
      error
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Logout                                                                     */
/* -------------------------------------------------------------------------- */

export async function deactivatePushForUser(user?:PushIdentity|null,token:string|null=null){
  ++generation;
  await enqueue(async()=>{
    try{
      if(!user || (!token && normalizeRole(user.role)!=='admin'))return;
      if(!await SecureStore.getItemAsync(PUSH_DEVICE_ID_KEY))return;
      const res=await supabase.rpc('unregister_push_device_v2',{...await device(),p_token:token});
      if(res.error||!res.data?.ok)throw Error('UNREGISTER_FAILED');
    }finally{
      await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
    }
  });
}

export async function getSavedExpoPushToken() {
  return SecureStore
    .getItemAsync(
      PUSH_TOKEN_KEY
    );
}

/* -------------------------------------------------------------------------- */
/* Local test                                                                 */
/* -------------------------------------------------------------------------- */

export async function presentNotificationLocally(
  args: {
    role:
      SupportedPushRole;

    notificationId?:
      string | null;

    title:
      string;

    body:
      string;

    data?:
      Record<
        string,
        any
      >;
  }
) {
  const screen =
    args.role ===
      'parent'
      ? 'ParentNotifications'
      : args.role ===
        'teacher'
      ? 'TeacherNotifications'
      : args.role ===
        'admin'
      ? 'AdminNotifications'
      : 'DriverNotifications';

  await Notifications
    .scheduleNotificationAsync({
      content: {
        title:
          args.title,

        body:
          args.body,

        sound:
          'default',

        data: {
          ...(
            args.data ??
            {}
          ),

          notification_id:
            args.notificationId ??
            undefined,

          recipient_role:
            args.role,

          screen,
        },
      },

      trigger:
        Platform.OS === 'android'
          ? {
              type:
                Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds:
                1,
              channelId:
                ANDROID_NOTIFICATION_CHANNEL_ID,
            }
          : null,
    });
}