import {NextResponse} from 'next/server'; import {storage} from '@/lib/storage'; export async function POST(req:Request,{params}:{params:Promise<{swapId:string}>}){try{const {swapId}=await params;const b=await req.json();return NextResponse.json(storage.verifySwap(swapId,b.studentId,b.passed))}catch(e){return NextResponse.json({error:(e as Error).message},{status:409})}}

