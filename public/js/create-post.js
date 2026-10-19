import { get, send } from './api.js';

const form = document.querySelector('[data-post-form]');
const genreSelect = form.elements.genre;
const gameSelect = form.elements.gameId;
const playersInput = form.elements.playersNeeded;
const tagsSelect = form.elements.tags;
let games = [];

const populateGames = () => {
	const selectedGame = gameSelect.value;
	const genre = genreSelect.value;
	gameSelect.replaceChildren(new Option('Select a game', ''));
	games.filter((game) => !genre || game.genre === genre).forEach((game) => gameSelect.add(new Option(`${game.title} (${game.max_squad_size} max)`, game.id)));
	if ([...gameSelect.options].some((option) => option.value === selectedGame)) gameSelect.value = selectedGame;
	gameSelect.dispatchEvent(new Event('change'));
};

try {
	const [{ games: availableGames }, { tags }] = await Promise.all([get('/api/games'), get('/api/tags')]);
	games = availableGames;
	[...new Set(games.map((game) => game.genre))].sort().forEach((genre) => genreSelect.add(new Option(genre, genre)));
	tags.forEach((tag) => tagsSelect.add(new Option(tag.name, tag.id)));
	populateGames();
} catch (error) {
	form.querySelector('[data-message]').textContent = error.message;
	form.querySelector('[data-message]').className = 'form-message error';
}

genreSelect.addEventListener('change', populateGames);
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
	data.tags = [...tagsSelect.selectedOptions].map((option) => Number(option.value));
	try {
		await send('/api/posts', 'POST', data);
		window.location.href = '/my-posts.html';
	} catch (error) {
		form.querySelector('[data-message]').textContent = error.message;
		form.querySelector('[data-message]').className = 'form-message error';
	}
});
