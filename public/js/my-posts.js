import { get } from './api.js';
import { escape, postCard } from './app.js';

const target = document.querySelector('[data-my-posts]');

try {
  const { posts } = await get('/api/users/me/posts');
  target.innerHTML = posts.length
    ? posts.map((post) => postCard(post, { editable: true })).join('')
    : '<div class="empty"><h2>Your board is clear.</h2><p>Create the first call for your next session.</p></div>';
} catch (error) {
  if (error.message.includes('Authentication')) window.location.href = '/login.html';
  else target.innerHTML = `<p class="form-message error">${escape(error.message)}</p>`;
}
