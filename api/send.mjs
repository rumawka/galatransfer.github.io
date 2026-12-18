const json = (code,payload,headers={}) => Response.json(payload,{status:code,headers:{'Cache-Control':'no-store',...headers}});
const field = (v) => typeof v === 'string' ? v.trim() : '';
const escapeHtml = (s) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
// Format only the known booking headings. Escape all user-provided text,
// including tracking values, so malformed Markdown cannot break delivery.
const telegramHtml = (msg) => {
  const safe = (s) => escapeHtml(s.replace(/\\([_*\x60\[])/g,'$1'));
  return msg.split('\n').map(line => {
    const m = line.match(/^((?:🌟|📍|🏢|🚗|🚙|👥|📅|👤|💬|📊|🎯|🔑) )\*(НОВЫЙ ЗАКАЗ — Gala Transfer|Маршрут:|В какой город:|Тип:|Автомобиль:|Пассажиров:|Дата\/время:|Имя:|Доп\. инфо:|Источник:|Кампания:|Ключ:)\*(.*)$/u);
    return m ? safe(m[1])+'<b>'+safe(m[2])+'</b>'+safe(m[3]) : safe(line);
  }).join('\n');
};
const hits = new Map(); // best-effort per function instance, not a shared rate limiter
export function handler(env=process.env, request=fetch, now=Date.now) {
  return async (req) => {
    if (req.method!=='POST') return json(405,{ok:false},{Allow:'POST'});
    const origin = field(req.headers.get('origin'));
    const approved = ['https://galatransfer.ru','https://www.galatransfer.ru','https://galatransfer.vercel.app',...['VERCEL_URL','VERCEL_BRANCH_URL','VERCEL_PROJECT_PRODUCTION_URL'].map(k=>env[k]?'https://'+env[k]:null)];
    if (origin && !approved.includes(origin)) return json(403,{ok:false});
    if (!(req.headers.get('content-type')||'').toLowerCase().startsWith('application/json')) return json(415,{ok:false});
    let body;
    try {
      const chunks=[];
      let bytes=0;
      if (!req.body) return json(400,{ok:false});
      for await (const data of req.body) {
        bytes+=data.byteLength;
        if (bytes>24000) return json(413,{ok:false});
        chunks.push(data);
      }
      body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || typeof body!=='object' || Array.isArray(body)) return json(400,{ok:false});
      if (Buffer.byteLength(JSON.stringify(body))>24000) return json(413,{ok:false});
    } catch { return json(400,{ok:false}); }
    if (field(body.website)) return json(200,{ok:true});
    const entries=[['Имя',body.name],['В какой город',body.city],['Контакт',body.phone||body.contact],['Маршрут',body.route],['Дата',body.date],['Комментарий',body.comment]].filter(([,v])=>field(v));
    const msg=field(body.msg)||(entries.length?'🚐 Новая заявка — Gala Transfer\n\n'+entries.map(([k,v])=>k+': '+field(v)).join('\n'):'');
    if (!msg || [...msg].length>3900) return json(400,{ok:false});
    const token=field(env.TG_TOKEN);
    const ids=[...new Set(field(env.TG_CHAT_IDS).split(',').map(x=>x.trim()).filter(x=>/^(?:-?\d+|@[a-zA-Z0-9_]+)$/.test(x)))];
    if (!/^\d+:[a-zA-Z0-9_-]+$/.test(token)||!ids.length||ids.length>16) return json(503,{ok:false});
    const ip=field(req.headers.get('x-vercel-forwarded-for')).split(',')[0].trim();
    const time=now();
    if (ip) {
      for (const [k,t] of hits) if (time-t>=20000) hits.delete(k);
      if (hits.has(ip)||hits.size>=4096) return json(429,{ok:false},{'Retry-After':'20'});
      hits.set(ip,time);
    }
    const sent=await Promise.all(ids.map(async (id)=>{
      try {
        const response=await request('https://api.telegram.org/bot'+token+'/sendMessage',{
          method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),
          body:JSON.stringify({chat_id:id,text:telegramHtml(msg),parse_mode:'HTML',disable_web_page_preview:true})
        });
        return response.ok&&(await response.json()).ok===true;
      } catch { return false; }
    }));
    if (sent.some(Boolean)) return json(200,{ok:true});
    return json(502,{ok:false});
  };
}
export default { fetch: handler() };
