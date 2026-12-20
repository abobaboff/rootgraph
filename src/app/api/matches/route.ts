import {NextResponse} from 'next/server'; import {storage} from '@/lib/storage'; export async function GET(req:Request){const u=new URL(req.url);const courseId=u.searchParams.get('courseId')||'ap-calc-ab';const studentId=u.searchParams.get('studentId')||'student-0';const b=storage.getCourseBundle(courseId);return NextResponse.json({course:b,mastery:storage.getMasteryMapForCourse(courseId,studentId)})}


