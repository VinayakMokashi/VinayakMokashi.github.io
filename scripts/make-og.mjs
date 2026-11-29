// Renders public/og.png (1200x630) from an SVG. Run once locally: node scripts/make-og.mjs
import sharp from 'sharp';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#FBFAF7"/>
  <rect x="0" y="0" width="1200" height="10" fill="#17171B"/>
  <text x="80" y="130" font-family="Consolas, 'Courier New', monospace" font-size="26" letter-spacing="2" fill="#4A4A52">VINAYAK MOKASHI · AI ENGINEER</text>
  <text x="80" y="250" font-family="Georgia, 'Times New Roman', serif" font-size="68" font-weight="600" fill="#17171B">I build ML and LLM systems</text>
  <text x="80" y="335" font-family="Georgia, 'Times New Roman', serif" font-size="68" font-weight="600" fill="#17171B">that show their work.</text>
  <text x="80" y="420" font-family="Georgia, 'Times New Roman', serif" font-size="30" fill="#2E2E34">RAG, agents, evaluation and guardrails, with citations,</text>
  <text x="80" y="462" font-family="Georgia, 'Times New Roman', serif" font-size="30" fill="#2E2E34">cost caps and held-out tests against a simple baseline.</text>
  <text x="80" y="560" font-family="Consolas, 'Courier New', monospace" font-size="24" fill="#2B4ACB">vinayakmokashi.github.io</text>
  <text x="1120" y="560" text-anchor="end" font-family="Consolas, 'Courier New', monospace" font-size="24" fill="#2B4ACB">[1] [2] [3]</text>
</svg>`;
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile('public/og.png');
console.log('public/og.png written');
