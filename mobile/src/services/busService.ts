import {pinFor} from './liveSession';
import { supabase } from '../lib/supabase';

export type AnyRow = Record<string, any>;

export type ParentTrackingChild = {
  link: AnyRow;
  parent: AnyRow | null;
  student: AnyRow;
  route: AnyRow | null;
  bus: AnyRow | null;
  driver: AnyRow | null;
  teacher: AnyRow | null;
  school: AnyRow | null;
  attendance: AnyRow | null;

  trackingRound?: AnyRow | null;
  liveLocation: AnyRow | null;
  lastTrackingPoint: AnyRow | null;
  lastSpeedLocation: AnyRow | null;
};

function isUuid(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value.trim()
  );
}

async function getOne(
  table: string,
  column: string,
  value: any
): Promise<AnyRow | null> {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq(column, value)
      .limit(1)
      .maybeSingle();

    if (error) {
      console.log(
        `[tracking] ${table}.${column} error:`,
        error.message
      );

      return null;
    }

    return data ?? null;
  } catch (error) {
    console.log(
      `[tracking] ${table}.${column} exception:`,
      error
    );

    return null;
  }
}

export async function getParentProfile(
  parentId: string
): Promise<AnyRow | null> {
  if (!parentId) {
    return null;
  }

  return await getOne(
    'parents',
    'id',
    parentId
  );
}

async function getStudentRoute(
  student: AnyRow
): Promise<AnyRow | null> {
  /*
   * أولاً: route_id الموجود على الطالب.
   */
  if (student?.route_id) {
    const directRoute = await getOne(
      'routes',
      'id',
      student.route_id
    );

    if (directRoute) {
      return directRoute;
    }
  }

  /*
   * ثانياً: جدول route_students.
   */
  if (!student?.id) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from('route_students')
      .select('*')
      .eq('student_id', student.id)
      .order('created_at', {
        ascending: false,
      })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.log(
        '[tracking] route_students error:',
        error.message
      );

      return null;
    }

    if (!data?.route_id) {
      return null;
    }

    return await getOne(
      'routes',
      'id',
      data.route_id
    );
  } catch (error) {
    console.log(
      '[tracking] route_students exception:',
      error
    );

    return null;
  }
}

async function getStudentBus(
  student: AnyRow,
  route: AnyRow | null
): Promise<AnyRow | null> {
  /*
   * المصدر الأساسي الصحيح:
   * routes.bus_id
   */
  if (route?.bus_id) {
    const bus = await getOne(
      'buses',
      'id',
      route.bus_id
    );

    if (bus) {
      return bus;
    }
  }

  /*
   * الداتا القديمة:
   * students.bus_id نوعه text.
   */
  const rawBusId =
    student?.bus_id;

  if (rawBusId) {
    if (isUuid(rawBusId)) {
      const busById = await getOne(
        'buses',
        'id',
        rawBusId
      );

      if (busById) {
        return busById;
      }
    }

    /*
     * يمكن أن يحتوي students.bus_id
     * رقم الباص بدل UUID.
     */
    const busByNumber = await getOne(
      'buses',
      'bus_number',
      String(rawBusId)
    );

    if (busByNumber) {
      return busByNumber;
    }
  }

  if (student?.bus_number) {
    const bus = await getOne(
      'buses',
      'bus_number',
      String(student.bus_number)
    );

    if (bus) {
      return bus;
    }
  }

  return null;
}

async function getBusDriver(
  bus: AnyRow | null
): Promise<AnyRow | null> {
  if (!bus) {
    return null;
  }

  /*
   * الربط الحديث.
   */
  if (bus.main_driver_id) {
    const driver = await getOne(
      'drivers',
      'id',
      bus.main_driver_id
    );

    if (driver) {
      return driver;
    }
  }

  /*
   * الربط القديم:
   * drivers.bus_id من نوع text.
   */
  if (bus.id) {
    const driverByBusId = await getOne(
      'drivers',
      'bus_id',
      String(bus.id)
    );

    if (driverByBusId) {
      return driverByBusId;
    }
  }

  /*
   * fallback حسب رقم الباص.
   */
  if (bus.bus_number) {
    const driverByNumber = await getOne(
      'drivers',
      'bus_number',
      String(bus.bus_number)
    );

    if (driverByNumber) {
      return driverByNumber;
    }
  }

  return null;
}

async function getRouteTeacher(
  student: AnyRow,
  route: AnyRow | null
): Promise<AnyRow | null> {
  const teacherId =
    route?.teacher_id ??
    route?.routes_teacher_fk ??
    student?.teacher_id ??
    null;

  if (!teacherId) {
    return null;
  }

  return await getOne(
    'teachers',
    'id',
    teacherId
  );
}

async function getSchool(
  student: AnyRow,
  route: AnyRow | null,
  bus: AnyRow | null
): Promise<AnyRow | null> {
  const schoolId =
    student?.school_id ??
    route?.school_id ??
    bus?.school_id ??
    null;

  if (!schoolId) {
    return null;
  }

  return await getOne(
    'schools',
    'id',
    schoolId
  );
}

async function getAttendance(
  studentId: string
): Promise<AnyRow | null> {
  try {
    /*
     * الـ view عندك يحتوي:
     * student_id, status, created_at
     */
    const { data, error } = await supabase
      .from(
        'latest_bus_attendance_per_student'
      )
      .select('*')
      .eq('student_id', studentId)
      .maybeSingle();

    if (!error && data) {
      return data;
    }

    /*
     * fallback على الجدول نفسه.
     */
    const fallback =
      await supabase
        .from('bus_attendance')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

    if (fallback.error) {
      console.log(
        '[tracking] attendance error:',
        fallback.error.message
      );

      return null;
    }

    return fallback.data ?? null;
  } catch (error) {
    console.log(
      '[tracking] attendance exception:',
      error
    );

    return null;
  }
}

// Only retrieve a point tied to the currently authorized trip.
export async function parentPoint(parentId:string, studentId:string, round:AnyRow) {
  const token = pinFor('parent',parentId);
  if (!round?.active || !round.round_id || !round.bus_id || !round.school_id ||
      round.student_id !== studentId || !Number.isFinite(Date.parse(round.started_at))) return null;
  const {data:point,error} = await supabase.from('bus_tracking_points')
    .select('school_id,bus_id,trip_event_id,lat,lng,recorded_at')
    .setHeader('x-smart-bus-session',token)
    .eq('school_id',round.school_id).eq('bus_id',round.bus_id)
    .eq('trip_event_id',round.round_id).gte('recorded_at',round.started_at)
    .order('recorded_at',{ascending:false}).limit(1).maybeSingle();
  if (error || !point || point.bus_id!==round.bus_id || point.school_id!==round.school_id ||
      point.trip_event_id!==round.round_id || !(Date.parse(point.recorded_at)>=Date.parse(round.started_at)) ||
      pinFor('parent',parentId)!==token) return null;
  const {data:now,error:failed}=await supabase.rpc('parent_active_tracking_round_v1',{
    p_token:token,p_student_id:studentId,
  });
  if (failed || !now?.ok || now.active!==true || now.student_id!==studentId ||
      now.school_id!==round.school_id || now.bus_id!==round.bus_id ||
      now.round_id!==round.round_id || pinFor('parent',parentId)!==token) return null;
  return point;
}

export async function getParentTrackingChildren(
  parentId: string
): Promise<ParentTrackingChild[]> {
  if (!parentId) {
    return [];
  }

  const token=pinFor('parent',parentId);
  const {data,error}=await supabase.rpc('parent_dashboard',{p_token:token});
  if(error)throw error;
  if(!data?.ok||data.parent?.id!==parentId||!data.parent.school_id||
     !Array.isArray(data.students)||data.parent.is_active===false||data.parent.can_login===false){
    throw new Error('Invalid parent session');
  }
  const parent=data.parent;
  const schoolId=parent.school_id;
  const routes:AnyRow[]=(Array.isArray(data.routes)?data.routes:[]).filter(
    (r:AnyRow)=>r.school_id===schoolId && r.id
  );
  const result:ParentTrackingChild[]=[];
  const seen=new Set<string>();
  const eligibleStudents = (data.students as AnyRow[]).filter(student => {
    if(!student.id||student.school_id!==schoolId||student.is_active===false||seen.has(student.id))return false;
    seen.add(student.id);
    return true;
  });
  async function loadChild(student: AnyRow): Promise<ParentTrackingChild> {
    const link={parent_id:parentId,student_id:student.id,school_id:schoolId};
    const {data:round,error:roundError}=await supabase.rpc('parent_active_tracking_round_v1',{
      p_token:token,p_student_id:student.id
    });
    const active=!roundError && round?.ok===true && round.active===true &&
      round.school_id===schoolId && round.student_id===student.id ? round : null;
    const routeId=active?.route_id??student.route_id;
    const candidate=routes.find(r=>r.id===routeId)??(await getStudentRoute(student));
    const route=candidate?.school_id===schoolId?candidate:null;
    const [attendance, vehicle] = await Promise.all([
      getAttendance(student.id),
      active?.bus_id
        ? supabase.from('buses').select('id,school_id,bus_number,number')
            .setHeader('x-smart-bus-session',token).eq('school_id',schoolId)
            .eq('id',active.bus_id).maybeSingle().then(result => result.data)
        : getStudentBus(student,route),
    ]);
    const bus=vehicle?.school_id===schoolId?vehicle:null;
    const trackingRound = bus?.id && active?.bus_id===bus.id ? active : null;

    const [
      driver,
      teacher,
      school,
      lastTrackingPoint,
    ] = await Promise.all([
      active?.driver_id?getOne('drivers','id',active.driver_id):getBusDriver(bus),

      getRouteTeacher(
        student,
        route
      ),

      getSchool(
        student,
        route,
        bus
      ),
      trackingRound ? parentPoint(parentId,student.id,trackingRound) : Promise.resolve(null),
    ]);

    return {
      link,
      parent,
      student,
      route,
      bus,
      driver:driver?.school_id===schoolId?driver:null,
      teacher:teacher?.school_id===schoolId?teacher:null,
      school,
      attendance,
      trackingRound,
      liveLocation:null,
      lastTrackingPoint,
      lastSpeedLocation:null,
    };
  }

  // A parent with several children should not wait for one child's network
  // requests to finish before the next starts. Cap concurrency to three.
  for (let i=0; i<eligibleStudents.length; i+=3) {
    if (pinFor('parent',parentId)!==token) throw new Error('SESSION_CHANGED');
    result.push(...await Promise.all(eligibleStudents.slice(i,i+3).map(loadChild)));
  }
  if(pinFor('parent',parentId)!==token)throw new Error('SESSION_CHANGED');
  return result;
}
