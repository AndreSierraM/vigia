import {needsScope,readNeeds} from "@/lib/needs-server";
export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const code=params.get("territorio")??"co";
 if(!needsScope(code)||[...params.keys()].some(k=>k!=="territorio"||params.getAll(k).length!==1))return Response.json({error:"DIVIPOLA inválido"},{status:400});
 return Response.json(await readNeeds(code),{headers:{"Cache-Control":"public, max-age=300, s-maxage=3600"}});
}
