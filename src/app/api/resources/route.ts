import {NextResponse} from 'next/server'; import {storage} from '@/lib/storage'; export async function POST(req:Request){try{const b=await req.json();return NextResponse.json(storage.transitionResource(b.resourceId,b.studentId,b.action))}catch(e){return NextResponse.json({error:(e as Error).message},{status:409})}}


