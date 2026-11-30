import { get, send } from './api.js';
import { coverUrl } from './game-covers.js';

const escape = (value) => {
  const element = document.createElement('span');
  element.textContent = value ?? '';
  return element.innerHTML;
};
// Cards use escaped values because descriptions, usernames, and tags originate from users.
const postCard = (post, { editable = false, deletable = false } = {}) =>
  `<article class="post-card"><div class="post-card-top"><span class="tag">${escape(post.game_title)}</span>${
    editable || deletable
      ? `<div class="post-card-actions">${
          editable
            ? `<a class="button button-small" href="/edit-post.html?id=${encodeURIComponent(post.id)}">Edit</a>`
            : ''
        }${
          deletable
            ? `<button class="button button-small button-danger" type="button" data-delete-post="${encodeURIComponent(post.id)}">Delete</button>`
            : ''
        }</div>`
      : `<span class="muted">@${escape(post.username)}</span>`
  }</div><h3>${escape(post.description || 'Looking for a good session.')}</h3><div class="post-meta"><span>${new Date(post.play_time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span><strong>${post.players_needed} spot${post.players_needed === 1 ? '' : 's'} open</strong></div><div class="progress"><span style="width:${post.fullness * 100}%"></span></div><div class="post-card-bottom"><span>${post.tags.map((tag) => `<em>${escape(tag)}</em>`).join('')}</span><span>${post.max_squad_size - post.players_needed}/${post.max_squad_size} players</span></div></article>`;

// Home data is loaded asynchronously from the same API used by the browse page.
async function loadHome() {
  const target = document.querySelector('[data-popular]');
  if (!target) return;
  try {
    const { games } = await get('/api/games/popular');
    target.innerHTML = games
      .map(
        (game, index) =>
          `<a class="game-card game-${index + 1}" href="/browse.html?game=${game.id}"><img src="${coverUrl(game.title, game.genre, index)}" alt="${escape(game.title)} cover"><div class="game-card-copy"><span>0${index + 1} // ${escape(game.genre)}</span><strong>${escape(game.title)}</strong><small>${game.post_count} open posts</small></div></a>`,
      )
      .join('');
  } catch {
    target.innerHTML = '<p class="empty">Popular games are taking a quick break.</p>';
  }
}

async function updateNav() {
  const nav = document.querySelector('.site-header nav');
  if (!nav) return;
  try {
    const { user } = await get('/api/auth/me');
    const currentPath = window.location.pathname;
    const link = (href, label) =>
      `<a href="${href}"${currentPath === href ? ' class="active" aria-current="page"' : ''}>${label}</a>`;
    nav.innerHTML = user
      ? `${link('/games.html', 'Games')}${link('/browse.html', 'Browse squads')}${link('/my-posts.html', 'My posts')}${link('/account.html', 'Account')}<button class="text-button" data-logout>Log out</button>`
      : `${link('/games.html', 'Games')}${link('/browse.html', 'Browse squads')}${link('/login.html', 'Log in')}<a class="button button-small" href="/register.html">Join free</a>`;
    nav.querySelector('[data-logout]')?.addEventListener('click', async () => {
      await send('/api/auth/logout', 'POST', {});
      window.location.href = '/';
    });
  } catch {
    /* The public shell remains usable when the auth check is unavailable. */
  }
}
loadHome();
updateNav();
export { escape, postCard };
