/* Servidor intermedio de Cuaderno Pencil para Cloudflare Workers.
   La clave de Anthropic vive aquí (variable secreta ANTHROPIC_API_KEY), nunca en la página.
   Variables: ANTHROPIC_API_KEY (secreta) y ALLOWED_ORIGIN (la dirección de tu app, p. ej. https://tuusuario.github.io). */
const MODELS=['claude-haiku-5-5','claude-sonnet-5-5','claude-opus-5-5'];
export default{
 async fetch(req,env){
  const origin=req.headers.get('Origin')||'',allow=env.ALLOWED_ORIGIN||'';
  const cors={'Access-Control-Allow-Origin':allow||'null','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'};
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST')return new Response('Método no permitido',{status:405,headers:cors});
  if(!allow||origin!==allow)return new Response('Origen no permitido',{status:403,headers:cors});
  if(!env.ANTHROPIC_API_KEY)return new Response('Falta la clave en el servidor',{status:500,headers:cors});
  let b;try{b=await req.json()}catch(e){return new Response('JSON no válido',{status:400,headers:cors})}
  const msgs=Array.isArray(b.messages)?b.messages.slice(-30):[];
  if(!msgs.length||msgs.some(m=>!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>40000))return new Response('Mensajes no válidos',{status:400,headers:cors});
  const imgs=(Array.isArray(b.images)?b.images:[]).slice(0,6).filter(i=>i&&/^image\/(png|jpeg|webp)$/.test(i.media_type)&&typeof i.data==='string'&&i.data.length<6e6);
  const out=msgs.map((m,i)=>i===msgs.length-1&&m.role==='user'&&imgs.length
   ?{role:'user',content:[...imgs.map(im=>({type:'image',source:{type:'base64',media_type:im.media_type,data:im.data}})),{type:'text',text:m.content}]}
   :{role:m.role,content:m.content});
  const model=MODELS.includes(b.model)?b.model:(b.tier==='quick'?'claude-haiku-5-5':'claude-sonnet-5-5');
  const body={model,max_tokens:2000,messages:out};
  if(b.webSearch)body.tools=[{type:'web_search_20250305',name:'web_search',max_uses:3}];
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify(body)});
  if(!r.ok)return new Response('Error del proveedor de IA ('+r.status+')',{status:502,headers:cors});
  const j=await r.json();let text='';const sources=[];
  for(const c of j.content||[]){
   if(c.type==='text')text+=c.text;
   if(c.type==='web_search_tool_result'&&Array.isArray(c.content))for(const x of c.content)if(x.url&&!sources.some(s=>s.url===x.url))sources.push({url:x.url,title:x.title||''});
  }
  return new Response(JSON.stringify({text:text.trim(),sources}),{status:200,headers:{...cors,'Content-Type':'application/json'}});
 }
};
