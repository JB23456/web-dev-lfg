import { get, send } from './api.js';
import './app.js';
// Account forms call protected endpoints; api.js supplies the session cookie and CSRF header.
const show = (form, text, error = false) => { const output = form.querySelector('[data-message]'); output.textContent = text; output.className = `form-message ${error ? 'error' : 'success'}`; };
const { user } = await get('/api/users/me'); document.querySelector('[data-profile] input').value = user.name;
document.querySelector('[data-profile]').addEventListener('submit', async (event) => { event.preventDefault(); try { await send('/api/users/me', 'PUT', Object.fromEntries(new FormData(event.currentTarget))); show(event.currentTarget, 'Profile saved.'); } catch (error) { show(event.currentTarget, error.message, true); } });
document.querySelector('[data-password]').addEventListener('submit', async (event) => { event.preventDefault(); try { await send('/api/users/me/password', 'PUT', Object.fromEntries(new FormData(event.currentTarget))); event.currentTarget.reset(); show(event.currentTarget, 'Password updated.'); } catch (error) { show(event.currentTarget, error.message, true); } });
document.querySelector('[data-delete]').addEventListener('submit', async (event) => { event.preventDefault(); if (!window.confirm('Delete your account and all posts?')) return; try { await send('/api/users/me', 'DELETE', Object.fromEntries(new FormData(event.currentTarget))); window.location.href = '/'; } catch (error) { show(event.currentTarget, error.message, true); } });
