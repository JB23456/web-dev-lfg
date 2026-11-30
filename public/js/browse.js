import { get } from './api.js';
import { escape, postCard } from './app.js';
// Query parameters are the single source of truth for filters, making result pages shareable.
const form = document.querySelector('.filters');
const postsTarget = document.querySelector('[data-posts]');
const count = document.querySelector('[data-count]');
const pagination = document.querySelector('[data-pagination]');
let page = 1;
async function loadGames() {
  const { games } = await get('/api/games');
  const select = form.querySelector('[name="game"]');
  games.forEach((game) => select.add(new Option(game.title, game.id)));
  const params = new URLSearchParams(location.search);
  select.value = params.get('game') || '';
  form.querySelector('[name="q"]').value = params.get('q') || '';
}
async function loadPosts() {
  postsTarget.innerHTML = '<p class="loading">Finding your next session...</p>';
  const params = new URLSearchParams();
  for (const field of form.querySelectorAll('[name]'))
    if (field.value) params.set(field.name, field.value);
  params.set('page', page);
  history.replaceState({}, '', `${location.pathname}?${params}`);
  try {
    const data = await get(`/api/posts?${params}`);
    count.textContent = `${data.pagination.total} open post${data.pagination.total === 1 ? '' : 's'}`;
    postsTarget.innerHTML = data.posts.length
      ? data.posts.map((post) => postCard(post)).join('')
      : '<div class="empty"><h2>No posts match your filters.</h2><p>Try widening the search and check again.</p></div>';
    pagination.innerHTML =
      data.pagination.pages > 1
        ? `<button class="button button-quiet" data-prev ${page === 1 ? 'disabled' : ''}>Previous</button><span>Page ${page} of ${data.pagination.pages}</span><button class="button button-quiet" data-next ${page === data.pagination.pages ? 'disabled' : ''}>Next</button>`
        : '';
    pagination.querySelector('[data-prev]')?.addEventListener('click', () => {
      page -= 1;
      loadPosts();
    });
    pagination.querySelector('[data-next]')?.addEventListener('click', () => {
      page += 1;
      loadPosts();
    });
  } catch (error) {
    postsTarget.innerHTML = `<p class="form-message error">${escape(error.message)}</p>`;
  }
}
form.addEventListener('submit', (event) => {
  event.preventDefault();
  page = 1;
  loadPosts();
});
document.querySelector('[data-reset]').addEventListener('click', () => {
  form.reset();
  page = 1;
  loadPosts();
});
await loadGames();
loadPosts();
