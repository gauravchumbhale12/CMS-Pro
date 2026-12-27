import http from "node:http";
import handler from "../api/admin-accounts.mjs";
const allowed = new Set(["http://localhost:5173","http://127.0.0.1:5173"]);
http.createServer(async(req,res)=>{
  if(!allowed.has(req.headers.origin)) {res.writeHead(403);return res.end();}
  res.setHeader("Access-Control-Allow-Origin",req.headers.origin);
  res.setHeader("Vary","Origin");
  res.setHeader("Access-Control-Allow-Headers","Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods","POST, OPTIONS");
  if(req.method==="OPTIONS"){res.writeHead(204);return res.end();}
  if(req.url!=="/api/admin-accounts"){res.writeHead(404);return res.end();}
  let raw="";
  for await(const chunk of req){raw+=chunk;if(raw.length>30000){res.writeHead(413);return res.end();}}
  req.body=raw;
  req.localERP=true;
  res.status=code=>{res.statusCode=code;return res};
  res.json=value=>{res.setHeader("Content-Type","application/json");res.end(JSON.stringify(value))};
  await handler(req,res);
}).listen(8787,"127.0.0.1",()=>console.log("Admin API ready on port 8787"));
