import {NextResponse} from 'next/server'; import {storage} from '@/lib/storage'; export async function GET(_:Request,{params}:{params:Promise<{courseId:string}>}){const {courseId}=await params;const b=storage.getCourseBundle(courseId);return b?NextResponse.json(b):NextResponse.json({error:'not found'},{status:404})}

