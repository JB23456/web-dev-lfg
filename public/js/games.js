import { get } from './api.js';
import { coverUrl } from './game-covers.js';
import './app.js';

const target = document.querySelector('[data-games]');

try {
  const { games } = await get('/api/games');
  target.innerHTML = games
    .map(
      (game, index) =>
        `<a class="game-card" href="/browse.html?game=${game.id}"><img src="${coverUrl(game.title, game.genre, index)}" alt="${game.title} cover"><div class="game-card-copy"><span>${game.genre}</span><strong>${game.title}</strong><small>Find squads for this game</small></div></a>`,
    )
    .join('');
} catch (error) {
  target.innerHTML = `<p class="form-message error">${error.message}</p>`;
}
