import { get, send } from './api.js';

const form = document.querySelector('[data-post-form]');
const message = document.querySelector('[data-message]');
const gameSelect = form.elements.gameId;
const playersInput = form.elements.playersNeeded;
const playTimeInput = form.elements.playTime;
const descriptionInput = form.elements.description;
const tagsTarget = form.querySelector('[data-tags]');
const tagsSelect = () =>
  [...tagsTarget.querySelectorAll('input:checked')].map((input) => Number(input.value));
const isEdit = form.dataset.mode === 'edit';
const postId = new URLSearchParams(window.location.search).get('id');
let games = [];

const renderGames = () => {
  games.forEach((game) =>
    gameSelect.add(
      new Option(`${game.title} — ${game.genre} (${game.max_squad_size} max)`, game.id),
    ),
  );
};

const showError = (error) => {
  message.textContent = error.message;
  message.className = 'form-message error';
};

try {
  const requests = [get('/api/games'), get('/api/tags')];
  if (isEdit) requests.push(get('/api/users/me/posts'));
  const [gameData, tagData, userPosts] = await Promise.all(requests);
  games = gameData.games;
  renderGames();
  tagData.tags.forEach((tag) => {
    const label = document.createElement('label');
    label.className = 'tag-option';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = 'tags';
    input.value = tag.id;
    const name = document.createElement('span');
    name.textContent = tag.name;
    label.append(input, name);
    tagsTarget.append(label);
  });

  if (isEdit) {
    const post = userPosts.posts.find((item) => String(item.id) === postId);
    if (!post) {
      form.hidden = true;
      throw new Error('Post not found.');
    }

    gameSelect.value = post.game_id;
    playTimeInput.value = String(post.play_time).replace(' ', 'T').slice(0, 16);
    playersInput.value = post.players_needed;
    descriptionInput.value = post.description;
    const selectedTags = new Set(post.tags);
    tagsTarget.querySelectorAll('label').forEach((label) => {
      const input = label.querySelector('input');
      if (selectedTags.has(label.querySelector('span').textContent)) input.checked = true;
    });
    form.querySelector('[type="submit"]').textContent = 'Save changes';
  }
} catch (error) {
  if (isEdit && error.message.includes('Authentication')) {
    window.location.href = '/login.html';
  } else {
    showError(error);
  }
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
gameSelect.dispatchEvent(new Event('change'));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.tags = tagsSelect();
  try {
    await send(isEdit ? `/api/posts/${postId}` : '/api/posts', isEdit ? 'PUT' : 'POST', data);
    window.location.href = '/my-posts.html';
  } catch (error) {
    showError(error);
  }
});
