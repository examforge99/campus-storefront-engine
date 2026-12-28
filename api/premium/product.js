const REPO=process.env.GITHUB_REPOSITORY||"examforge99/campus-storefront-engine";
const BRANCH=process.env.GITHUB_BRANCH||process.env.VERCEL_GIT_COMMIT_REF||"main";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
module.exports=async function handler(req,res){
  try{
    const id=String(req.query.id||"");
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))return res.status(400).send("Invalid product link");
    const r=await fetch("https://api.github.com/repos/"+REPO+"/contents/data/store.json?ref="+encodeURIComponent(BRANCH),{headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"}});
    if(!r.ok)return res.status(503).send("Store temporarily unavailable");
    const file=await r.json(),store=JSON.parse(Buffer.from(file.content.replace(/\n/g,""),"base64").toString("utf8"));
    const product=(store.catalog.products||[]).find(p=>p.id===id);
    if(!product)return res.status(404).send("Product not found");
    const origin="https://"+(req.headers["x-forwarded-host"]||req.headers.host);
    const image=product.imageUrl?new URL(product.imageUrl,origin).href:(store.store.heroImageUrl||"");
    const title=product.name+" | "+store.brand.name;
    const description=(product.desc||"Discover this item at "+store.brand.name)+ " · "+(store.store.currency||"₦")+Number(product.price||0).toLocaleString("en-NG");
    const category=encodeURIComponent(product.category||"All");
    const destination="/premium/?category="+category+"&product="+encodeURIComponent(id)+"#menu";
    res.setHeader("Cache-Control","public, s-maxage=60, stale-while-revalidate=300");
    res.setHeader("Content-Type","text/html; charset=utf-8");
    return res.status(200).send("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>"+esc(title)+"</title><meta name=\"description\" content=\""+esc(description)+"\"><link rel=\"canonical\" href=\""+esc(origin+"/premium/product/"+id)+"\"><meta property=\"og:type\" content=\"product\"><meta property=\"og:title\" content=\""+esc(title)+"\"><meta property=\"og:description\" content=\""+esc(description)+"\"><meta property=\"og:image\" content=\""+esc(image)+"\"><meta property=\"og:url\" content=\""+esc(origin+"/premium/product/"+id)+"\"><meta name=\"twitter:card\" content=\"summary_large_image\"><meta name=\"twitter:title\" content=\""+esc(title)+"\"><meta name=\"twitter:description\" content=\""+esc(description)+"\"><meta name=\"twitter:image\" content=\""+esc(image)+"\"><meta http-equiv=\"refresh\" content=\"0;url="+esc(destination)+"\"></head><body><p>Opening "+esc(title)+"…</p><script>location.replace("+JSON.stringify(destination)+")</script></body></html>");
  }catch(e){return res.status(500).send("Unable to open this product link")}
};