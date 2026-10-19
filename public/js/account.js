import { get, send } from './api.js';
import './app.js';
// Account forms call protected endpoints; api.js supplies the session cookie and CSRF header.
const show = (form, text, error = false) => {
  const output = form.querySelector('[data-message]');
  output.textContent = text;
  output.className = `form-message ${error ? 'error' : 'success'}`;
};
let toast;
let toastTimer;
const showToast = (text) => {
  toast ??=
    document.querySelector('[data-toast]') ||
    Object.assign(document.body.appendChild(document.createElement('div')), {
      className: 'toast',
      role: 'status',
    });
  toast.textContent = text;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 5000);
};
const { user } = await get('/api/users/me');
document.querySelector('[data-profile] [name="name"]').value = user.name;
document.querySelector('[data-profile] [name="username"]').value = user.username;
document.querySelector('[data-profile]').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await send('/api/users/me', 'PUT', Object.fromEntries(new FormData(form)));
    show(form, 'Name/Username updated successfully');
    showToast('Name/Username updated successfully');
  } catch (error) {
    show(form, error.message, true);
  }
});
document.querySelector('[data-password]').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await send('/api/users/me/password', 'PUT', Object.fromEntries(new FormData(form)));
    form.reset();
    show(form, 'Password updated successfully');
    showToast('Password updated successfully');
  } catch (error) {
    show(form, error.message, true);
  }
});
document.querySelector('[data-delete]').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!window.confirm('Delete your account and all posts?')) return;
  try {
    await send('/api/users/me', 'DELETE', Object.fromEntries(new FormData(event.currentTarget)));
    window.location.href = '/';
  } catch (error) {
    show(event.currentTarget, error.message, true);
  }
});
