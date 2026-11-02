const palettes = [
  ['#ff876d', '#602d4c'],
  ['#74d5e5', '#164f68'],
  ['#b58cff', '#34205f'],
  ['#f6c85f', '#754b28'],
  ['#ff6f91', '#622546'],
  ['#7ee081', '#24543e'],
];

const xmlEscape = (value) =>
  String(value ?? '').replace(/[&<>'"]/g, (character) => `&#${character.charCodeAt(0)};`);

const coverUrl = (title, genre, index = 0) => {
  const [accent, shade] = palettes[index % palettes.length];
  const label = xmlEscape(title.toUpperCase());
  const type = xmlEscape(genre.toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${shade}"/><stop offset="1" stop-color="#071a33"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><circle cx="530" cy="70" r="130" fill="${accent}" opacity=".18"/><path d="M0 300 210 120l100 80 150-120 180 190v90H0z" fill="${accent}" opacity=".2"/><path d="M42 42h140" stroke="${accent}" stroke-width="8"/><text x="42" y="278" fill="#f8fbff" font-family="Arial,sans-serif" font-size="38" font-weight="700">${label}</text><text x="44" y="316" fill="${accent}" font-family="monospace" font-size="16" letter-spacing="3">${type} // PLAY TOGETHER</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

export { coverUrl };
