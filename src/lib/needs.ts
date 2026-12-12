export const countFields=["population","households","occupied","under10","over60","water","sewerage","electricity","internet"] as const;
export const needMetrics=["ipm","water","sewerage","electricity","internet"] as const;
export type NeedMetric=typeof needMetrics[number];
export type NeedsRow={code:string;name:string;population:number|null;households:number|null;occupied:number|null;under10:number|null;over60:number|null;water:number|null;sewerage:number|null;electricity:number|null;internet:number|null;ipm:number|null;urban:number|null;rural:number|null;deprivations:(number|null)[][]};
export type NeedsData={year:number;censusAsOf:string;ipmAsOf:string;source:string;codes:string[];records:NeedsRow[];coverage:string};
export const deprivationLabels:Record<string,string>={illiteracy:"Analfabetismo",low_educational_attainment:"Bajo logro educativo",early_childhood_care_barriers:"Barreras de cuidado infantil",health_access_barriers:"Barreras de acceso a salud",economic_dependency:"Dependencia económica",critical_overcrowding:"Hacinamiento crítico",inadequate_sanitation:"Saneamiento inadecuado",school_non_attendance:"Inasistencia escolar",inadequate_wall_materials:"Paredes inadecuadas",inadequate_floor_materials:"Pisos inadecuados",school_lag:"Rezago escolar",no_improved_water_source:"Sin fuente de agua mejorada",no_health_insurance:"Sin aseguramiento en salud",child_labour:"Trabajo infantil",informal_work:"Trabajo informal"};
export function isNeedMetric(m:string):m is NeedMetric{return (needMetrics as readonly string[]).includes(m);}
export function censusMatch(a:string,b:string){const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9]/g,"");return norm(a)===norm(b);}
export function aggregateNeeds(code:string,name:string,rows:NeedsRow[]):NeedsRow{
 const sum=(field:typeof countFields[number])=>rows.length&&rows.every(r=>r[field]!==null)?rows.reduce((n,r)=>n+r[field]!,0):null;
 return {code,name,population:sum("population"),households:sum("households"),occupied:sum("occupied"),under10:sum("under10"),over60:sum("over60"),water:sum("water"),sewerage:sum("sewerage"),electricity:sum("electricity"),internet:sum("internet"),ipm:null,urban:null,rural:null,deprivations:[]};
}
export function needValue(row:NeedsRow,metric:NeedMetric){if(metric==="ipm")return row.ipm;const value=row[metric];return value!==null&&row.occupied!==null&&row.occupied>0&&value<=row.occupied?100*value/row.occupied:null;}
