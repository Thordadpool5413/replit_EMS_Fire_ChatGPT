// Explicit build-only filesystem read adapter. No global fs patch, payload logging,
// extra reads, browser requests or inferred consumer relationships.
import {readFile as fsRead} from 'node:fs/promises';
import {readFileSync as fsReadSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../../../',import.meta.url));
type Outcome='success'|'missing'|'failed';
type Row={asset:string;success:number;missing:number;failed:number};
const rows=new Map<string,Row>();
function record(input:unknown,status:Outcome){
 if(!process.env.ATLAS_BUILD_LOADER_RECEIPT)return;
 const file=input instanceof URL&&input.protocol==='file:'?fileURLToPath(input):typeof input==='string'?path.resolve(input):undefined;
 if(!file)return;
 const asset=path.relative(root,file).split(path.sep).join('/');
 if(!/^[A-Za-z0-9_./-]+$/.test(asset)||asset.split('/').some(x=>x==='..'||!x))return;
 if(!/^(research\/|docs\/clinical-intelligence\/|scripts\/data\/evidence\/|scripts\/fixtures\/|artifacts\/ems-territory-intelligence\/(build\/data\/|public\/(registry|data)\/|src\/data\/))/.test(asset))return;
 const row=rows.get(asset)??{asset,success:0,missing:0,failed:0};
 row[status]++;rows.set(asset,row);
}
const outcome=(error:unknown):Outcome=>(error as NodeJS.ErrnoException)?.code==='ENOENT'?'missing':'failed';
export const readFile=(async(...args:unknown[])=>{
 try{const value=await Reflect.apply(fsRead,undefined,args);record(args[0],'success');return value;}
 catch(error){record(args[0],outcome(error));throw error;}
}) as typeof fsRead;
export const readFileSync=((...args:unknown[])=>{
 try{const value=Reflect.apply(fsReadSync,undefined,args);record(args[0],'success');return value;}
 catch(error){record(args[0],outcome(error));throw error;}
}) as typeof fsReadSync;
export function directBuildReadSnapshot(){return [...rows.values()].map(r=>({...r})).sort((a,b)=>a.asset.localeCompare(b.asset));}
