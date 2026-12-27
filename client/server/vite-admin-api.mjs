import process from "node:process";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import {Buffer} from "node:buffer";

const loopback=new Set(["127.0.0.1","::1","::ffff:127.0.0.1"]);
const origins=new Set(["http://localhost:5173","http://127.0.0.1:5173"]);
const project="cms-pro-560ff";
function loadCredential(){
  if(process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT)return;
  const folder=path.join(os.homedir(),"Downloads");
  const candidates=fs.readdirSync(folder).filter(name=>/^cms-pro-560ff-firebase-adminsdk-.*\.json$/.test(name))
    .map(name=>path.join(folder,name)).filter(file=>fs.statSync(file).isFile())
    .sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs);
  for(const file of candidates){
    try{
      const raw=fs.readFileSync(file,"utf8"),account=JSON.parse(raw);
      if(account.project_id===project&&account.private_key&&account.client_email){
        process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT=raw;
        return;
      }
    }catch{ /* Do not log credential contents. */ }
  }
  throw new Error("Firebase key file not found");
}
function json(res,status,data){
  res.statusCode=status;
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("Cache-Control","no-store");
  res.end(JSON.stringify(data));
}
export function cmsAdminApi(){
  return {
    name:"cms-local-admin-api",
    apply:"serve",
    configureServer(server){
      server.middlewares.use(async(req,res,next)=>{
        if(req.url?.split("?")[0]!=="/api/admin-accounts")return next();
        if(!loopback.has(req.socket.remoteAddress))return json(res,403,{error:"Local access only."});
        if(req.method!=="POST")return json(res,405,{error:"Method not allowed."});
        if(!origins.has(req.headers.origin))return json(res,403,{error:"Access denied."});
        if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return json(res,415,{error:"JSON required."});
        try{loadCredential()}catch{return json(res,503,{error:"Firebase key file not found in Downloads. Keep the original private key outside the project."})}
        try{
          const chunks=[];let size=0;
          for await(const chunk of req){
            size+=Buffer.byteLength(chunk);
            if(size>30000)return json(res,413,{error:"Request too large."});
            chunks.push(Buffer.from(chunk));
          }
          req.body=Buffer.concat(chunks).toString("utf8");
          req.localERP=true;
          res.status=code=>{res.statusCode=code;return res};
          res.json=value=>json(res,res.statusCode,value);
          const {default:handler}=await import("../api/admin-accounts.mjs");
          await handler(req,res);
        }catch{
          if(!res.headersSent)json(res,500,{error:"Local admin service could not start. Check the installed Firebase Admin SDK."});
        }
      });
      server.httpServer?.once("listening",()=>console.log("CMS Pro: Admin API ready inside Vite (no separate terminal)."));
    }
  };
}
