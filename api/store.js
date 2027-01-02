const REPO = process.env.GITHUB_REPOSITORY || "examforge99/campus-storefront-engine";
const BRANCH = process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || "main";
const PATH = "data/store.json";
async function readStore(){
  const response = await fetch("https://api.github.com/repos/"+REPO+"/contents/"+PATH+"?ref="+encodeURIComponent(BRANCH),{
    headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28",...(process.env.GITHUB_TOKEN?{Authorization:"Bearer "+process.env.GITHUB_TOKEN}:{})}
  });
  if(!response.ok) throw new Error("Store data could not be loaded");
  const file=await response.json();
  return JSON.parse(Buffer.from(file.content.replace(/\n/g,""),"base64").toString("utf8"));
}
module.exports=async function handler(req,res){
  res.setHeader("Cache-Control","s-maxage=30, stale-while-revalidate=60");
  try{res.status(200).json(await readStore())}
  catch(error){res.status(503).json({error:"Store data is temporarily unavailable"})}
};