import { NextResponse } from "next/server";
import { assertAdmin, adminStatus } from "@/lib/admin/auth";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try { assertAdmin(req); } catch (error) {
    return NextResponse.json({error:"No autorizado."},{status:adminStatus(error)});
  }
  const key=process.env.SHELLY_AUTH_KEY?.trim();
  if (!key) return NextResponse.json({error:"Shelly no configurado."},{status:503});
  try {
    const res=await fetch("https://shelly-317-eu.shelly.cloud/device/status",{
      method:"POST",body:new URLSearchParams({id:"80b54e3ccdb8",auth_key:key}),
      cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)
    });
    const data=await res.json().catch(()=>null);
    if (!res.ok || data?.isok!==true) return NextResponse.json({error:"Shelly Cloud: HTTP "+res.status+(res.ok?" / respuesta no válida":"")},{status:502});
    const d=data.data;
    const output=d?.device_status?.["switch:0"]?.output??d?.device_status?.relays?.[0]?.ison;
    return NextResponse.json({ok:true,online:typeof d?.online==="boolean"?d.online:null,output:typeof output==="boolean"?output:null});
  } catch {return NextResponse.json({error:"No fue posible consultar Shelly Cloud."},{status:502});}
}
