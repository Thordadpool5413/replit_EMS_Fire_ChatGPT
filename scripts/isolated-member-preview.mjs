// Browser QA only. Never attach a test identity to an external origin.
export function memberPreview(base, entries, isolated = entries) {
  const url = new URL(base);
  if (!['127.0.0.1','localhost','[::1]'].includes(url.hostname)) throw Error('Loopback preview required');
  function install(origin, regular, review) {
    if (location.origin !== origin) return;
    const rows = location.search === '?reviewCase=MN' ? review : regular;
    const records = rows.map(([id,{record}]) => ({id,revision:1,agency:{...record,id,_revision:1}}));
    const userId = 'isolated-preview-viewer';
    const original = window.fetch.bind(window);
    const reply = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
    window.fetch = async (input,options) => {
      const request = new Request(input,options);
      const {origin:target,pathname,searchParams} = new URL(request.url);
      if (target !== origin || !/^\/api\/agencies(?:\/|$)/.test(pathname)) return original(input,options);
      if (request.method !== 'GET') {
        window.__atlasAttemptedWrite = true;
        throw Error('Read-only fixture');
      }
      if (pathname === '/api/agencies/access') return reply({userId,role:'viewer'});
      if (request.headers.get('X-Atlas-Workspace') !== userId) return reply({},403);
      if (pathname === '/api/agencies') {
        const state=searchParams.get('stateCode');
        return reply({records:records.filter(r=>!state||r.agency.stateCode===state),nextCursor:null});
      }
      const row = records.find(r=>pathname==='/api/agencies/'+encodeURIComponent(r.id));
      return row ? reply(row) : reply({},404);
    };
    window.addEventListener('pagehide',()=>{
      if(window.__atlasAttemptedWrite)sessionStorage.setItem('atlas-preview-write','blocked');
    });
  }
  return '('+install.toString()+')('+[url.origin,entries,isolated].map(x=>JSON.stringify(x)).join(',')+');';
}
