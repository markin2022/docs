// 빌드된 _site의 각 문서 페이지를 PDF(목차 책갈피 포함)로 저장한다.
// 사용: node build-pdf.js <_site 경로>
// 버튼이 있는 페이지(.site-header-pdf)만 대상이며, 결과는 같은 폴더의 <문서 제목>_<문서 버전>.pdf
// (버튼의 download 이름). 예전 주소가 계속 열리도록 document.pdf로도 복사한다.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

// 쪽 번호를 직접 찍기 위한 pdf-lib (워크플로 파일을 고치지 않도록 여기서 설치).
// --no-save 설치는 목록에 없는 패키지를 지우므로 puppeteer도 함께 적는다.
// require.resolve로 확인하면 Node가 '없음' 결과를 기억해 설치 뒤에도 못 찾으므로 파일로 확인.
if (!fs.existsSync(path.join(__dirname, 'node_modules', 'pdf-lib', 'package.json'))) {
  execSync('npm install --no-save --no-package-lock puppeteer@23.11.1 pdf-lib@1.17.1', {
    cwd: __dirname,
    stdio: 'inherit',
  });
}
const puppeteer = require('puppeteer');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

// 표지(1쪽)를 뺀 나머지 쪽 아래 가운데에 "n / 전체" 쪽 번호를 넣는다.
async function addPageNumbers(file) {
  const doc = await PDFDocument.load(fs.readFileSync(file), { updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const size = 8;
  pages.forEach((page, i) => {
    if (i === 0) return; // 표지
    const text = `${i + 1} / ${pages.length}`;
    const width = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: (page.getWidth() - width) / 2,
      y: 22,
      size,
      font,
      color: rgb(0x57 / 255, 0x60 / 255, 0x6a / 255),
    });
  });
  fs.writeFileSync(file, await doc.save({ updateFieldAppearances: false }));
}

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
      const name = await page.$eval('.site-header-pdf', (a) => a.getAttribute('download'));
      if (!/_v\d+\.\d+\.pdf$/.test(name)) console.warn(`경고: 문서 버전을 찾지 못함: ${name}`);
      const out = path.join(path.dirname(file), name.replace(/[\\/:*?"<>|]/g, '-'));
      await page.pdf({
        path: out,
        format: 'A4',
        printBackground: true,
        outline: true, // PDF 뷰어 목차(책갈피)
        tagged: true,
        margin: { top: '15mm', bottom: '18mm', left: '12mm', right: '12mm' },
      });
      await page.close();
      await addPageNumbers(out);
      fs.copyFileSync(out, path.join(path.dirname(file), 'document.pdf'));
      console.log(`${url} -> ${path.relative(siteDir, out)} (${fs.statSync(out).size} bytes)`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
