(() => {
  if (location.pathname !== '/' || window.top !== window.self) return;
  const modern = window.toolManager;
  const context = modern ?? document.modelContext ?? navigator.modelContext;
  if (typeof context?.registerTool !== 'function') return;
  const read = async (path) => {
    const r = await fetch(path, {credentials:'omit',redirect:'error'});
    if (!r.ok) throw new Error('Dữ liệu công khai tạm thời không tải được.');
    return r.json();
  };
  const none = {type:'object',properties:{},additionalProperties:false};
  const tools = [
    {name:'list_tenstartup_products',description:'Đọc danh sách sản phẩm công khai và đường dẫn hướng dẫn chính thức.',
      execute: async () => read('/assets/tenstartup-agent-tools.json')},
    {name:'get_auditsoft_release',description:'Đọc phiên bản, ngày phát hành và đường dẫn bộ cài AuditSoft. Không tải hoặc chạy bộ cài.',
      execute: async () => {
        const {version,releaseDate,downloadUrl,sha256} = await read('/version.json');
        return {version,releaseDate,downloadUrl,sha256};
      }},
  ];
  for (const {name,description,execute} of tools) {
    const spec = modern ? {name,execute,naturalLanguageProperties:{description,inputSchema:none,readOnlyHint:true}}
      : {name,description,inputSchema:none,annotations:{readOnlyHint:true},execute:async () => ({content:[{type:'text',text:JSON.stringify(await execute())}]})};
    try { Promise.resolve(context.registerTool(spec)).catch(() => {}); } catch {}
  }
})();
