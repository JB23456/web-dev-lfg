const menuButton = document.querySelector('.menu-button');
const nav = document.querySelector('.site-header nav');

if (menuButton && nav) {
  if (!nav.querySelector('a[href="/games.html"]')) {
    nav.insertAdjacentHTML('afterbegin', '<a href="/games.html">Games</a>');
  }

  menuButton.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      nav.classList.remove('is-open');
      menuButton.setAttribute('aria-expanded', 'false');
    }
  });
}
