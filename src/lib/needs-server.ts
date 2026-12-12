import capture from "./dane-cnpv-2018.json";
import index from "./map-index.json";
import {aggregateNeeds,censusMatch,countFields,type NeedsRow,type NeedsData} from "./needs";
import {rows} from "./clickhouse";
import {dataSource} from "./observatory";
const all:NeedsRow[]=capture.records.map(r=>{
 const [code,name,population,households,occupied,under10,over60,water,sewerage,electricity,internet,ipm,urban,rural,deprivations]=r as unknown as [string,string,number|null,number|null,number|null,number|null,number|null,number|null,number|null,number|null,number|null,number|null,number|null,number|null,(number|null)[][]];
 return {code,name,population,households,occupied,under10,over60,water,sewerage,electricity,internet,ipm,urban,rural,deprivations};
});
const places=index as unknown as Record<string,[string,...number[]]>;
const departments=Object.keys(places).filter(k=>k.length===2);
const byDepartment=new Map<string,NeedsRow[]>();
for(const row of all){const code=row.code.slice(0,2);const list=byDepartment.get(code)??[];list.push(row);byDepartment.set(code,list);}
const national=departments.map(d=>aggregateNeeds(d,places[d][0],byDepartment.get(d)??[]));
export const needsScope=(code:string)=>code==="co"||departments.includes(code);
const source="DANE · CNPV 2018 vía Croma";
const context="Línea base histórica 2018, no daños ni necesidades actuales. Coincidencia de código y nombre; límites actuales no certificados equivalentes. IPM departamental no se estima promediando municipios.";
export function captureNeeds(code:string):NeedsData{
 const records=code==="co"?national:(byDepartment.get(code)??[]).filter(r=>places[r.code]&&censusMatch(r.name,places[r.code][0]));
 return {year:2018,censusAsOf:capture.censusAsOf,ipmAsOf:capture.ipmAsOf,source:source+" · captura",codes:capture.codes,records,coverage:context};
}
export function indicatorRows(){
 return all.flatMap(r=>{
 const values:{territory_code:string;indicator:string;observed_value:number|null;source:string;unit:string;as_of:string}[]=[];
 for(const field of countFields)values.push({territory_code:r.code,indicator:field,observed_value:r[field],source:"dane-cnpv-croma",unit:"count",as_of:capture.censusAsOf.slice(0,10)});
 for(const field of ["ipm","urban","rural"] as const)values.push({territory_code:r.code,indicator:field,observed_value:r[field],source:"dane-ipm-croma",unit:"percent",as_of:capture.ipmAsOf.slice(0,10)});
 capture.codes.forEach((code,i)=>["total","urban","rural"].forEach((domain,j)=>values.push({territory_code:r.code,indicator:code+"."+domain,observed_value:r.deprivations[i]?.[j]??null,source:"dane-ipm-croma",unit:"percent",as_of:capture.ipmAsOf.slice(0,10)})));
 return values.map(v=>({...v,mgn_version:2018,measurement_year:2018,coverage:v.observed_value===null?"missing":"complete"}));
 });
}
export async function readNeeds(code:string):Promise<NeedsData>{
 const baseline=captureNeeds(code);
 if(code==="co"||dataSource()!=="clickhouse-direct"||process.env.VIGIA_DANE!=="1")return baseline;
 try{
 const result=await rows<{territory_code:string;indicator:string;observed_value:number|null}>(`SELECT territory_code,indicator,observed_value FROM v1_indicators FINAL WHERE mgn_version=2018 AND measurement_year=2018 AND startsWith(territory_code,{code:String}) AND ((source='dane-cnpv-croma' AND as_of={census:Date}) OR (source='dane-ipm-croma' AND as_of={ipm:Date})) LIMIT 30000 SETTINGS max_execution_time=3,max_rows_to_read=1000000`,{code,census:capture.censusAsOf.slice(0,10),ipm:capture.ipmAsOf.slice(0,10)});
 const by=new Map(result.map(r=>[r.territory_code+":"+r.indicator,r.observed_value]));
 const fields=[...countFields,"ipm","urban","rural",...capture.codes.flatMap(k=>["total","urban","rural"].map(d=>k+"."+d))];
 if(!baseline.records.length||!baseline.records.every(r=>fields.every(k=>by.has(r.code+":"+k))))return {...baseline,coverage:context+" Base propia incompleta; se usa la captura."};
 const records=baseline.records.map(r=>{const get=(k:string)=>by.get(r.code+":"+k)??null;return {...r,...Object.fromEntries([...countFields,"ipm","urban","rural"].map(k=>[k,get(k)])),deprivations:capture.codes.map(k=>["total","urban","rural"].map(d=>get(k+"."+d)))};});
 return {...baseline,records,source:source+" · ClickHouse"};
 }catch{return {...baseline,coverage:context+" Base propia no disponible; se usa la captura."};}
}
