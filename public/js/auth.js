import { send } from './api.js';
import './app.js';
// Login and registration share the API wrapper so both flows receive the same CSRF and error handling.
const message = document.querySelector('[data-message]');
const formError = (error) => {
  message.textContent = error.message;
  message.className = 'form-message error';
};
const login = document.querySelector('[data-login]');
if (login)
  login.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(login));
    try {
      await send('/api/auth/login', 'POST', data);
      window.location.href = '/my-posts.html';
    } catch (error) {
      formError(error);
    }
  });
const register = document.querySelector('[data-register]');
if (register)
  register.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(register));
    if (data.password !== data.confirmPassword)
      return formError(new Error('Passwords do not match.'));
    try {
      await send('/api/auth/register', 'POST', data);
      window.location.href = '/my-posts.html';
    } catch (error) {
      formError(error);
    }
  });
