// Handles both the sign-in and register forms.
const form = $('#auth-form');
const next = params.get('next');
const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : null;
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(form));
  if (body.confirm !== undefined && body.confirm !== body.password) { $('#err').textContent = 'Passwords do not match'; return; }
  delete body.confirm;
  const btn = $('button', form); btn.disabled = true;
  try {
    const { user } = await api(`/auth/${form.dataset.mode}`, { method: 'POST', body });
    location.href = safeNext || (user.role === 'admin' ? '/admin' : '/account');
  } catch (err) { $('#err').textContent = err.message; btn.disabled = false; }
});
authReady.then((u) => { if (u) location.href = safeNext || '/account'; });
