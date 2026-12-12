import {indicatorRows} from "../src/lib/needs-server";
import {clickhouse,insert,rows} from "../src/lib/clickhouse";
const data=indicatorRows();
async function run(){
 const db=process.env.CLICKHOUSE_DATABASE??"";
 if(!process.argv.includes("--write")){console.log({rows:data.length,territories:new Set(data.map(r=>r.territory_code)).size,mode:"dry-run"});return;}
 if(process.argv[process.argv.indexOf("--write")+1]!==db||!/^vigia(?:_[a-z0-9_]+)?$/.test(db)||db==="vigia_demo"||!process.env.CLICKHOUSE_URL||!process.env.CLICKHOUSE_PASSWORD)throw Error("Destino no confirmado");
 for(let i=0;i<data.length;i+=5000)await insert("v1_indicators",data.slice(i,i+5000));
 const result=await rows<{records:number}>(`SELECT count() AS records FROM v1_indicators FINAL WHERE measurement_year=2018 AND mgn_version=2018 AND ((source='dane-cnpv-croma' AND as_of='2026-10-10') OR (source='dane-ipm-croma' AND as_of='2026-12-04'))`);
 if(result[0]?.records!==data.length)throw Error("Reconciliación incompleta");
 console.log({rows:result[0].records});
}
run().catch(()=>{console.error("Carga DANE no completada; verifica destino y permisos.");process.exitCode=1;}).finally(async()=>{if(process.argv.includes("--write"))await clickhouse().close();});
