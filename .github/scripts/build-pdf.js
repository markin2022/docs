// 빌드된 _site의 각 문서 페이지를 PDF(목차 책갈피 포함)로 저장한다.
// 사용: node build-pdf.js <_site 경로>
// 버튼이 있는 페이지(.site-header-pdf)만 대상이며, 결과는 같은 폴더의 document.pdf.
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const siteDir = path.resolve(process.argv[2] || '_site');
const BASE = '/docs'; // GitHub Pages 프로젝트 경로 (baseurl)

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.gif': 'image/gif', '.webp': 'image/webp', '.json': 'application/json',
};

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (!p.startsWith(BASE)) { res.writeHead(404); return res.end(); }
    p = p.slice(BASE.length) || '/';
    let file = path.join(siteDir, p);
    if (!file.startsWith(siteDir)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

function findPages(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) findPages(full, out);
    else if (e.name === 'index.html' && fs.readFileSync(full, 'utf8').includes('site-header-pdf')) out.push(full);
  }
  return out;
}

(async () => {
  const pages = findPages(siteDir);
  if (!pages.length) throw new Error('PDF로 만들 페이지가 없습니다');
  const server = await serve();
  const port = server.address().port;
  const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
  try {
    for (const file of pages) {
      const rel = path.relative(siteDir, path.dirname(file)).split(path.sep).join('/');
      const url = `http://127.0.0.1:${port}${BASE}/${rel ? rel + '/' : ''}`;
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 120000 });
      await page.evaluate(() => document.fonts.ready);
      const out = path.join(path.dirname(file), 'document.pdf');
      await page.pdf({
        path: out,
        format: 'A4',
        printBackground: true,
        outline: true, // PDF 뷰어 목차(책갈피)
        tagged: true,
        margin: { top: '15mm', bottom: '18mm', left: '12mm', right: '12mm' },
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate:
          '<div style="width:100%;font-size:8px;color:#57606a;text-align:center;">' +
          '<span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      });
      await page.close();
      console.log(`${url} -> ${path.relative(siteDir, out)} (${fs.statSync(out).size} bytes)`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
