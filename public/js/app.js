import { get, send } from './api.js';

const escape = (value) => { const element = document.createElement('span'); element.textContent = value ?? ''; return element.innerHTML; };
// Cards use escaped values because descriptions, usernames, and tags originate from users.
const postCard = (post) => `<article class="post-card"><div class="post-card-top"><span class="tag">${escape(post.game_title)}</span><span class="muted">@${escape(post.username)}</span></div><h3>${escape(post.description || 'Looking for a good session.')}</h3><div class="post-meta"><span>${new Date(post.play_time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span><strong>${post.players_needed} spot${post.players_needed === 1 ? '' : 's'} open</strong></div><div class="progress"><span style="width:${post.fullness * 100}%"></span></div><div class="post-card-bottom"><span>${post.tags.map((tag) => `<em>${escape(tag)}</em>`).join('')}</span><span>${Math.round(post.fullness * 100)}% full</span></div></article>`;

// Home data is loaded asynchronously from the same API used by the browse page.
async function loadHome() { const target = document.querySelector('[data-popular]'); if (!target) return; try { const { games } = await get('/api/games/popular'); target.innerHTML = games.map((game, index) => `<a class="game-card game-${index + 1}" href="/browse.html?game=${game.id}"><span>0${index + 1}</span><strong>${escape(game.title)}</strong><small>${escape(game.genre)} / ${game.post_count} open posts</small></a>`).join(''); } catch { target.innerHTML = '<p class="empty">Popular games are taking a quick break.</p>'; } }
async function updateNav() { try { const { user } = await get('/api/auth/me'); document.querySelectorAll('[data-auth-link]').forEach((link) => { if (user) { link.textContent = 'My account'; link.href = '/account.html'; } }); document.querySelectorAll('[data-register-link]').forEach((link) => { if (user) { link.textContent = 'My posts'; link.href = '/my-posts.html'; } }); } catch { /* The public shell remains usable when auth is unavailable. */ } }
loadHome(); updateNav();
export { escape, postCard };
