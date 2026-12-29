const REPO=process.env.GITHUB_REPOSITORY||"examforge99/campus-storefront-engine";
const BRANCH=process.env.GITHUB_BRANCH||process.env.VERCEL_GIT_COMMIT_REF||"main";
module.exports=async function handler(req,res){
 try{
  const r=await fetch("https://api.github.com/repos/"+REPO+"/contents/data/store.json?ref="+encodeURIComponent(BRANCH),{headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"}});
  if(!r.ok)throw new Error("store unavailable");
  const f=await r.json(),store=JSON.parse(Buffer.from(f.content.replace(/\n/g,""),"base64").toString("utf8"));
  const base="https://"+(req.headers["x-forwarded-host"]||req.headers.host);
  const urls=[base+"/",base+"/basic/",base+"/premium/",base+"/terms/"];
  (store.catalog.products||[]).forEach(p=>urls.push(base+"/premium/product/"+encodeURIComponent(p.id)));
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(u=>'<url><loc>'+u.replace(/&/g,"&amp;")+'</loc></url>').join("")+'</urlset>';
  res.setHeader("Content-Type","application/xml; charset=utf-8");res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=600");return res.status(200).send(xml);
 }catch(e){return res.status(503).send("Sitemap temporarily unavailable")}
};