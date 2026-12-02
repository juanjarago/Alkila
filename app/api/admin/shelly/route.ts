import { NextResponse } from "next/server";
import { assertAdmin, adminStatus } from "@/lib/admin/auth";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try { assertAdmin(req); } catch (error) {
    return NextResponse.json({error:"No autorizado."},{status:adminStatus(error)});
  }
  const url=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({error:"Supabase no configurado."},{status:503});
  try {
    const res=await fetch(url.replace(/\/$/,"")+"/functions/v1/shelly-control",{method:"POST",headers:{Authorization:"Bearer "+key,apikey:key},cache:"no-store",signal:AbortSignal.timeout(15000)});
    const data=await res.json().catch(()=>({}));
    if (!res.ok || data.ok!==true) return NextResponse.json({error:"Prueba fallida: HTTP "+res.status+(typeof data.http==="number"?" / Shelly "+data.http:"")},{status:502});
    return NextResponse.json({ok:true,online:typeof data.online==="boolean"?data.online:null,output:typeof data.output==="boolean"?data.output:null});
  } catch {return NextResponse.json({error:"No fue posible consultar Shelly."},{status:502});}
}
