import {NextResponse} from 'next/server'; import {storage} from '@/lib/storage'; export async function GET(){return NextResponse.json(storage.listSwaps())} export async function POST(req:Request){return NextResponse.json(storage.createSwap(await req.json()))}


