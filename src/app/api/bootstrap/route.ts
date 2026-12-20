import {NextResponse} from 'next/server'; import {storage} from '@/lib/storage'; export function GET(){return NextResponse.json({courses:storage.listCourses(),students:storage.listStudents(),mode:'local'})}


