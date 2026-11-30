import { get, send } from './api.js';
import { escape, postCard } from './app.js';

const target = document.querySelector('[data-my-posts]');
const message = document.querySelector('[data-message]');
const emptyState =
  '<div class="empty"><h2>Your board is clear.</h2><p>Create the first call for your next session.</p></div>';

target.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-delete-post]');
  if (!button || !target.contains(button)) return;
  if (!window.confirm('Delete this post? This cannot be undone.')) return;

  button.disabled = true;
  try {
    await send(`/api/posts/${encodeURIComponent(button.dataset.deletePost)}`, 'DELETE');
    button.closest('.post-card').remove();
    message.textContent = '';
    message.className = 'form-message';
    if (!target.querySelector('.post-card')) target.innerHTML = emptyState;
  } catch (error) {
    button.disabled = false;
    message.textContent = error.message;
    message.className = 'form-message error';
  }
});

try {
  const { posts } = await get('/api/users/me/posts');
  target.innerHTML = posts.length
    ? posts.map((post) => postCard(post, { editable: true, deletable: true })).join('')
    : emptyState;
} catch (error) {
  if (error.message.includes('Authentication')) window.location.href = '/login.html';
  else target.innerHTML = `<p class="form-message error">${escape(error.message)}</p>`;
}
