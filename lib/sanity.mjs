const PROJECT_ID = '1u9scj43';
const DATASET = 'production';
const API_VERSION = '2026-01-01';

export async function fetchPosts() {
  const query = encodeURIComponent(`*[_type == "post" && defined(slug.current)] | order(publishedAt desc) {
    titleTr,
    titleEn,
    "slug": slug.current,
    publishedAt,
    linkedinUrl,
    excerptTr,
    excerptEn,
    bodyTr,
    bodyEn,
    "coverUrl": coverImage.asset->url
  }`);

  const url = `https://${PROJECT_ID}.api.sanity.io/v${API_VERSION}/data/query/${DATASET}?query=${query}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Sanity HTTP ${res.status}`);
    const data = await res.json();
    return data.result || [];
  } catch (err) {
    console.warn('UYARI: Sanity yazıları çekilemedi:', err.message);
    return [];
  }
}

// Sanity Portable Text bloklarını temiz HTML'e çevirir
export function blocksToHtml(blocks, esc) {
  if (!Array.isArray(blocks)) return '';
  return blocks.map((b) => {
    if (b._type === 'image' && b.asset?._ref) {
      const ref = b.asset._ref.replace('image-', '').replace(/-([a-z]+)$/, '.$1');
      return `<figure class="post-inline-img"><img src="https://cdn.sanity.io/images/${PROJECT_ID}/${DATASET}/${ref}" alt="" loading="lazy"></figure>`;
    }
    if (b._type !== 'block' || !b.children) return '';
      const text = b.children.map((child) => {
      let t = esc(child.text || '').replace(/\n/g, '<br>');
      if (child.marks?.includes('strong')) t = `<strong>${t}</strong>`;
      if (child.marks?.includes('em')) t = `<em>${t}</em>`;
      return t;
    }).join('');
    if (b.style === 'h2') return `<h2>${text}</h2>`;
    if (b.style === 'h3') return `<h3>${text}</h3>`;
    if (b.style === 'blockquote') return `<blockquote>${text}</blockquote>`;
    return text ? `<p>${text}</p>` : '';
  }).join('\n');
}