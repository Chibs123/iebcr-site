// Lê os posts do Instagram (API oficial) e escreve ig.js + imagens em fotos/ig/.
// Precisa da variável IG_TOKEN. Sem ela, não faz nada.
import fs from 'node:fs/promises';

const TOKEN = process.env.IG_TOKEN;
const API = process.env.IG_API || 'https://graph.instagram.com';
const MAX_POSTS = 8;

if (!TOKEN) { console.log('Sem IG_TOKEN: nada a fazer.'); process.exit(0); }

const url = `${API}/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=20&access_token=${encodeURIComponent(TOKEN)}`;
const res = await fetch(url);
if (!res.ok) { console.error('Erro da API:', res.status, (await res.text()).slice(0, 300).replaceAll(TOKEN, '***')); process.exit(1); }
const itens = (await res.json()).data || [];

const limpa = c => {
  const linha = (c || '').split('\n').map(l => l.trim()).find(l => l && !l.startsWith('#')) || '';
  return linha.replace(/(\s#\S+)+$/g, '').slice(0, 140);
};

await fs.mkdir('fotos/ig', { recursive: true });
const posts = [], manter = new Set();
for (const m of itens) {
  if (posts.length >= MAX_POSTS) break;
  const src = m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url;
  if (!src) continue;
  const ficheiro = `fotos/ig/${m.id}.jpg`;
  manter.add(ficheiro);
  try { await fs.access(ficheiro); }
  catch {
    const img = await fetch(src);
    if (!img.ok) { console.warn('Imagem não descarregada', m.id, img.status); continue; }
    await fs.writeFile(ficheiro, Buffer.from(await img.arrayBuffer()));
  }
  posts.push({ foto: ficheiro, texto: limpa(m.caption), data: (m.timestamp || '').slice(0, 10), link: m.permalink });
}
for (const f of await fs.readdir('fotos/ig')) if (!manter.has(`fotos/ig/${f}`)) await fs.unlink(`fotos/ig/${f}`);

// Eventos: legenda com "#agenda 2026-12-20 17:00 Culto de Natal"
const hoje = new Date().toISOString().slice(0, 10);
const eventos = [];
for (const m of itens) {
  const x = /#agenda\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})\s+([^\n#]+)/i.exec(m.caption || '');
  if (x && x[1] >= hoje) eventos.push({ data: x[1], hora: x[2].padStart(5, '0'), nome: x[3].trim(), ig: true, link: m.permalink });
}
eventos.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));

await fs.writeFile('ig.js', 'window.IG=' + JSON.stringify({ posts, eventos }) + ';\n');
console.log(`ig.js atualizado: ${posts.length} posts, ${eventos.length} eventos.`);
