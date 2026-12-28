const crypto=require("node:crypto");
const REPO=process.env.GITHUB_REPOSITORY||"examforge99/campus-storefront-engine";
const BRANCH=process.env.GITHUB_BRANCH||process.env.VERCEL_GIT_COMMIT_REF||"main";
const PATH="data/store.json";
const COOKIE="premium_admin";
function sign(value){return crypto.createHmac("sha256",process.env.SESSION_SECRET).update(value).digest("hex")}
function safeEqual(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y)}
function cookie(req){const raw=(req.headers.cookie||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(COOKIE+"="));return raw?decodeURIComponent(raw.slice(COOKIE.length+1)):""}
function valid(req){if(!process.env.SESSION_SECRET)return false;const [payload,mac]=cookie(req).split(".");if(!payload||!mac||!safeEqual(sign(payload),mac))return false;try{return JSON.parse(Buffer.from(payload,"base64url").toString()).exp>Date.now()}catch{return false}}
function setCookie(res,value,maxAge){res.setHeader("Set-Cookie",COOKIE+"="+encodeURIComponent(value)+"; HttpOnly; Secure; SameSite=Strict; Path=/api/premium; Max-Age="+maxAge)}
async function github(path,options={}){if(!process.env.GITHUB_TOKEN)throw new Error("GITHUB_TOKEN is not configured");return fetch("https://api.github.com/repos/"+REPO+"/contents/"+path,{...options,headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28",Authorization:"Bearer "+process.env.GITHUB_TOKEN,"Content-Type":"application/json",...(options.headers||{})}})}
async function readFile(){const r=await github(PATH+"?ref="+encodeURIComponent(BRANCH));if(!r.ok)throw new Error("Could not read store data");const f=await r.json();return {data:JSON.parse(Buffer.from(f.content.replace(/\n/g,""),"base64").toString("utf8")),sha:f.sha}}
function validStore(d){return d&&d.brand&&d.store&&d.catalog&&Array.isArray(d.catalog.products)&&d.catalog.products.every(p=>p&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id||"")&&typeof p.name==="string"&&typeof p.category==="string"&&Number.isFinite(Number(p.price)))}
module.exports=async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  const action=String(req.query.action||"");
  try{
    if(action==="login"&&req.method==="POST"){
      if(!process.env.ADMIN_PASSWORD||!process.env.SESSION_SECRET)return res.status(503).json({error:"Admin security is not configured. Set ADMIN_PASSWORD and SESSION_SECRET in Vercel."});
      const password=String(req.body&&req.body.password||"");
      if(!safeEqual(password,process.env.ADMIN_PASSWORD))return res.status(401).json({error:"Incorrect password"});
      const payload=Buffer.from(JSON.stringify({exp:Date.now()+8*60*60*1000})).toString("base64url");
      setCookie(res,payload+"."+sign(payload),8*60*60);return res.status(200).json({ok:true});
    }
    if(action==="logout"&&req.method==="POST"){setCookie(res,"",0);return res.status(200).json({ok:true})}
    if(!valid(req))return res.status(401).json({error:"Please sign in again"});
    if(action==="me"&&req.method==="GET")return res.status(200).json({ok:true});
    if(action==="store"&&req.method==="GET"){const {data}=await readFile();return res.status(200).json(data)}
    if(action==="store"&&req.method==="PUT"){
      const data=req.body;if(!validStore(data))return res.status(400).json({error:"Store data is incomplete or contains invalid product entries"});
      const {sha}=await readFile();
      const content=Buffer.from(JSON.stringify(data,null,2)).toString("base64");
      const r=await github(PATH,{method:"PUT",body:JSON.stringify({message:"Update storefront catalogue from premium admin",content,sha,branch:BRANCH})});
      if(!r.ok){const details=await r.text();return res.status(502).json({error:"Could not save changes to GitHub",details:details.slice(0,300)})}
      return res.status(200).json({ok:true,message:"Store saved"});
    }
    return res.status(404).json({error:"Unknown admin action"});
  }catch(e){return res.status(500).json({error:e.message||"Server error"})}
};