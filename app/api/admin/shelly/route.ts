import { NextResponse } from "next/server";
import { assertAdmin, adminStatus } from "@/lib/admin/auth";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try { assertAdmin(req); } catch (error) {
    return NextResponse.json({error:"No autorizado."},{status:adminStatus(error)});
  }
  const key=process.env.SHELLY_AUTH_KEY?.trim();
  if (!key) return NextResponse.json({error:"Shelly no configurado."},{status:503});
  const raw=await req.text();
  let action="status";
  if(raw){try{action=JSON.parse(raw)?.action;}catch{return NextResponse.json({error:"Solicitud inválida."},{status:400});}}
  if(!["status","on","off"].includes(action)) return NextResponse.json({error:"Acción inválida."},{status:400});
  try {
    if(action!=="status"){
      const command=await fetch("https://shelly-317-eu.shelly.cloud/device/relay/control",{method:"POST",body:new URLSearchParams({id:"80b54e3ccdb8",auth_key:key,channel:"0",turn:action}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
      const ack=await command.json().catch(()=>null);
      if(!command.ok||ack?.isok!==true) return NextResponse.json({error:"Orden rechazada por Shelly: HTTP "+command.status},{status:502});
      await new Promise(resolve=>setTimeout(resolve,800));
    }
    const res=await fetch("https://shelly-317-eu.shelly.cloud/device/status",{
      method:"POST",body:new URLSearchParams({id:"80b54e3ccdb8",auth_key:key}),
      cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)
    });
    const data=await res.json().catch(()=>null);
    if (!res.ok || data?.isok!==true) return NextResponse.json({error:"Shelly Cloud: HTTP "+res.status+(res.ok?" / respuesta no válida":"")},{status:502});
    const d=data.data;
    const output=d?.device_status?.["switch:0"]?.output??d?.device_status?.relays?.[0]?.ison;
    if(action!=="status"&&(d?.online!==true||output!==(action==="on"))) return NextResponse.json({error:"Orden enviada; estado sin confirmar. Consulta nuevamente."},{status:502});
    return NextResponse.json({ok:true,online:typeof d?.online==="boolean"?d.online:null,output:typeof output==="boolean"?output:null});
  } catch {return NextResponse.json({error:"No fue posible consultar Shelly Cloud."},{status:502});}
}
