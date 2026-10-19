import { get, send } from './api.js';

const form = document.querySelector('[data-post-form]');
const gameSelect = form.elements.gameId;
const playersInput = form.elements.playersNeeded;
const tagsTarget = form.querySelector('[data-tags]');
const tagsSelect = () =>
  [...tagsTarget.querySelectorAll('input:checked')].map((input) => Number(input.value));
let games = [];

const renderGames = () => {
  games.forEach((game) =>
    gameSelect.add(
      new Option(`${game.title} — ${game.genre} (${game.max_squad_size} max)`, game.id),
    ),
  );
};

try {
  const [{ games: availableGames }, { tags }] = await Promise.all([
    get('/api/games'),
    get('/api/tags'),
  ]);
  games = availableGames;
  renderGames();
  tagsTarget.innerHTML = tags
    .map(
      (tag) =>
        `<label class="tag-option"><input type="checkbox" name="tags" value="${tag.id}"><span>${tag.name}</span></label>`,
    )
    .join('');
} catch (error) {
  form.querySelector('[data-message]').textContent = error.message;
  form.querySelector('[data-message]').className = 'form-message error';
}

gameSelect.addEventListener('change', () => {
  const game = games.find((item) => item.id === Number(gameSelect.value));
  if (!game) {
    playersInput.removeAttribute('max');
    return;
  }
  playersInput.max = game.max_squad_size - 1;
  if (Number(playersInput.value) > Number(playersInput.max)) playersInput.value = playersInput.max;
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.tags = tagsSelect();
  try {
    await send('/api/posts', 'POST', data);
    window.location.href = '/my-posts.html';
  } catch (error) {
    form.querySelector('[data-message]').textContent = error.message;
    form.querySelector('[data-message]').className = 'form-message error';
  }
});
