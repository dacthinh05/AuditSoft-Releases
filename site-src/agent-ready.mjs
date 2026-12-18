import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const base = 'https://tenstartup.com';
const release = base + '/version.json';
const spec = base + '/api/auditsoft-release.openapi.json';
const skillPath = '/.well-known/agent-skills/tenstartup-product-guide/SKILL.md';
const products = [
  ['auditsoft','AuditSoft','Hồ sơ kiểm toán BCTC và giấy làm việc từ sổ nhật ký chung.'],
  ['invoicedesk','InvoiceDesk','Tải, rà soát và đối chiếu hóa đơn điện tử.'],
  ['taxinsight','TaxInsight','Tra cứu tờ khai, giấy nộp tiền và đối chiếu nghĩa vụ thuế.'],
  ['vietstock','Vietstock TP','Phân tích giao dịch liên kết và so sánh doanh nghiệp.'],
].map(([id, name, description]) => ({ id, name, description, url: base + '/tools/' + id + '/' }));

export function writeAgentResources(out) {
  const write = (path, data) => {
    const file = join(out, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n');
  };
  const intro = '# TenStartup\n\nPhần mềm Windows cho kế toán, kiểm toán và thuế.\n\n## Sản phẩm\n\n' +
    products.map(p => '- ['+p.name+']('+p.url+'): '+p.description).join('\n') +
    '\n\n## Hướng dẫn và tải\n\n- [Cẩm nang](https://tenstartup.com/cam-nang/)\n- [Bản phát hành AuditSoft](https://github.com/dacthinh05/AuditSoft-Releases/releases)\n- [Thông tin phiên bản AuditSoft dạng JSON]('+release+')\n';
  write('index.md', intro);
  const description = 'Tìm trang sản phẩm, hướng dẫn và nguồn phát hành công khai của TenStartup.';
  const skill = '---\nname: tenstartup-product-guide\ndescription: '+description+'\n---\n\n'+intro+
    '\nChọn sản phẩm theo nghiệp vụ. Dẫn người đọc về trang sản phẩm để xem yêu cầu hệ thống, hỗ trợ và cách tải. Với phiên bản AuditSoft, đọc version.json thay vì suy ra từ bài cũ. Không suy đoán giá, thời hạn dùng thử hay hỗ trợ từng phiên bản; không yêu cầu nộp hồ sơ kế toán.\n';
  write(skillPath.slice(1), skill);
  write('.well-known/agent-skills/index.json', {
    $schema:'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills:[{name:'tenstartup-product-guide',type:'skill-md',description,url:base+skillPath,
      digest:'sha256:'+createHash('sha256').update(skill).digest('hex')}],
  });
  const catalog = { linkset:[{anchor:release,
    'service-desc':[{href:spec,type:'application/json'}],
    'service-doc':[{href:products[0].url,type:'text/html'}],
  }] };
  write('.well-known/api-catalog', catalog);
  write('.well-known/api-catalog.json', catalog);
  write('api/auditsoft-release.openapi.json', {
    openapi:'3.1.0', info:{title:'AuditSoft public release metadata',version:'1.0.0',
      description:'Read-only metadata from the published AuditSoft updater. This API does not install software or accept customer data.'},
    servers:[{url:base}],
    paths:{'/version.json':{get:{operationId:'getAuditSoftRelease',responses:{
      '200':{description:'Current public release metadata',content:{'application/json':{schema:{type:'object',required:['version','releaseDate','downloadUrl'],properties:{
        version:{type:'string'},releaseDate:{type:'string',format:'date'},title:{type:'string'},
        changelog:{type:'array',items:{type:'string'}},downloadUrl:{type:'string',format:'uri'},
        portableUrl:{type:'string',format:'uri'},sha256:{type:'string',pattern:'^[a-fA-F0-9]{64}$'},signature:{type:'string'},
      }}}}},
    }}}},
  });
  write('.well-known/ai-catalog.json', {
    specVersion:'1.0',host:{displayName:'TenStartup',identifier:'https://tenstartup.com/'},
    entries:[
      {identifier:'urn:air:tenstartup.com:api:auditsoft-release',displayName:'Phiên bản AuditSoft',type:'application/vnd.oai.openapi+json',url:spec,
        representativeQueries:['AuditSoft có phiên bản nào mới nhất?', 'Đọc mã SHA-256 của bộ cài AuditSoft ở đâu?']},
      {identifier:'urn:air:tenstartup.com:skill:product-guide',displayName:'Hướng dẫn chọn phần mềm TenStartup',type:'text/markdown',url:base+skillPath,
        representativeQueries:['Công cụ nào dùng để đối chiếu hóa đơn điện tử?', 'Tìm hướng dẫn kiểm toán và bản dùng thử ở đâu?']},
    ],
  });
  write('assets/tenstartup-agent-tools.json', {products, release, guide: base+'/cam-nang/'});
  const robots = readFileSync(join(out,'robots.txt'),'utf8').replace(/\r\n/g,'\n');
  write('robots.txt', robots.replace('User-agent: *\n','User-agent: *\nContent-Signal: ai-train=no, search=yes, ai-input=no\n') +
    '\nAgentmap: '+base+'/.well-known/ai-catalog.json\n');
}
