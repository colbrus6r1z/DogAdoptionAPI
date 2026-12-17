const state = {
  token: localStorage.getItem('dogAdoptionToken'),
  username: localStorage.getItem('dogAdoptionUsername'),
  authMode: 'login',
  ownedDogIds: new Set(),
};

const elements = {
  available: document.querySelector('#available-dogs'),
  authPanel: document.querySelector('#auth-panel'),
  dashboard: document.querySelector('#dashboard'),
  accountHeading: document.querySelector('#account-heading'),
  accountDescription: document.querySelector('#account-description'),
  loginTab: document.querySelector('#login-tab'),
  registerTab: document.querySelector('#register-tab'),
  authForm: document.querySelector('#auth-form'),
  authSubmit: document.querySelector('#auth-submit'),
  username: document.querySelector('#username'),
  password: document.querySelector('#password'),
  dogForm: document.querySelector('#dog-form'),
  dogName: document.querySelector('#dog-name'),
  dogDescription: document.querySelector('#dog-description'),
  owned: document.querySelector('#owned-dogs'),
  adopted: document.querySelector('#adopted-dogs'),
  welcome: document.querySelector('#welcome-name'),
  message: document.querySelector('#app-message'),
  signout: document.querySelector('#signout-button'),
  accountLink: document.querySelector('#header-account-link'),
  refresh: document.querySelector('#refresh-dogs'),
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { ...options, headers });
  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw new Error('The server returned an unreadable response. Please try again.');
  }
  if (!response.ok) {
    if (response.status === 401 && state.token) signOut(false);
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

function showMessage(message, isError = false) {
  elements.message.textContent = message;
  elements.message.classList.toggle('is-error', isError);
}

function setAuthMode(mode) {
  state.authMode = mode;
  const login = mode === 'login';
  elements.loginTab.classList.toggle('is-active', login);
  elements.registerTab.classList.toggle('is-active', !login);
  elements.loginTab.setAttribute('aria-selected', String(login));
  elements.registerTab.setAttribute('aria-selected', String(!login));
  elements.authSubmit.innerHTML = `${login ? 'Log in' : 'Create account'} <span aria-hidden="true">→</span>`;
  elements.password.autocomplete = login ? 'current-password' : 'new-password';
  elements.accountHeading.textContent = login ? 'A home for your next chapter.' : 'Let’s get your pack together.';
  elements.accountDescription.textContent = login
    ? 'Sign in to list a dog, keep track of your friends, or make an adoption official.'
    : 'Create an account to find your new best friend or help a dog find their home.';
  showMessage('');
}

async function submitAuth(event) {
  event.preventDefault();
  const button = elements.authSubmit;
  button.disabled = true;
  showMessage(state.authMode === 'login' ? 'Finding your account…' : 'Making your account…');
  try {
    const username = elements.username.value.trim();
    const password = elements.password.value;
    if (state.authMode === 'register') {
      await api('/api/users/register', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
    }
    const login = await api('/api/users/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    state.token = login.token;
    state.username = username;
    localStorage.setItem('dogAdoptionToken', login.token);
    localStorage.setItem('dogAdoptionUsername', username);
    elements.authForm.reset();
    await renderAccount();
    await loadAvailableDogs();
    showMessage(state.authMode === 'register' ? 'Welcome to the pack! You’re all set.' : 'Welcome back! Lovely to see you.');
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    button.disabled = false;
  }
}

function signOut(clearMessage = true) {
  state.token = null;
  state.username = null;
  state.ownedDogIds.clear();
  localStorage.removeItem('dogAdoptionToken');
  localStorage.removeItem('dogAdoptionUsername');
  void renderAccount();
  void loadAvailableDogs();
  if (clearMessage) showMessage('You’re signed out. Come back anytime!');
}

async function renderAccount() {
  const signedIn = Boolean(state.token);
  elements.authPanel.classList.toggle('is-hidden', signedIn);
  elements.dashboard.classList.toggle('is-hidden', !signedIn);
  elements.signout.classList.toggle('is-hidden', !signedIn);
  elements.accountLink.classList.toggle('is-hidden', signedIn);
  elements.welcome.textContent = state.username ? `Hi, ${state.username}!` : 'Hello there!';
  if (signedIn) {
    elements.accountHeading.textContent = 'Your own little corner of the pack.';
    elements.accountDescription.textContent = 'List a dog, keep up with your registered pups, or see the friends you’ve adopted.';
    await loadMyDogs();
  } else {
    elements.accountHeading.textContent = 'A home for your next chapter.';
    elements.accountDescription.textContent = 'Sign in to list a dog, keep track of your friends, or make an adoption official.';
    elements.owned.innerHTML = '<p class="muted">Your registered dogs will appear here.</p>';
    elements.adopted.innerHTML = '<p class="muted">Your adopted dogs will appear here.</p>';
    state.ownedDogIds.clear();
  }
}

function pawSvg(className = '') {
  return `<svg class="photo-paw ${className}" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 39c-7 0-13-4-13-10 0-4 4-7 8-10 2-2 3-5 5-5s3 3 5 5c4 3 8 6 8 10 0 6-6 10-13 10Z"/><ellipse cx="10" cy="15" rx="4" ry="6"/><ellipse cx="20" cy="9" rx="4" ry="6"/><ellipse cx="31" cy="10" rx="4" ry="6"/><ellipse cx="40" cy="16" rx="4" ry="6"/></svg>`;
}

function dogIllustration(index) {
  const colors = [
    { fur: '#b8794e', ear: '#8f5638', muzzle: '#e5b487' },
    { fur: '#d3b18a', ear: '#946a4c', muzzle: '#f0d7b9' },
    { fur: '#896447', ear: '#654632', muzzle: '#d2ad8a' },
  ][index % 3];
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path d="M26 41C15 23 2 26 5 52c2 18 13 28 27 18m57-29c11-18 24-15 21 11-2 18-13 28-27 18" fill="${colors.ear}"/>
    <path d="M22 56c0-26 15-40 38-40s38 14 38 40-15 48-38 48S22 82 22 56Z" fill="${colors.fur}"/>
    <ellipse cx="60" cy="75" rx="27" ry="22" fill="${colors.muzzle}"/>
    <ellipse cx="45" cy="56" rx="4" ry="5" fill="#49352c"/><ellipse cx="75" cy="56" rx="4" ry="5" fill="#49352c"/>
    <path d="M52 72c0-5 4-8 8-8s8 3 8 8c0 4-3 6-8 6s-8-2-8-6Z" fill="#49352c"/>
    <path d="M60 78v7m0 0c-6 7-12 6-16 1m16-1c6 7 12 6 16 1" fill="none" stroke="#684537" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M31 30c7-8 16-12 29-12s22 4 29 12" fill="none" stroke="#fff4e5" stroke-width="3" opacity=".55"/>
  </svg>`;
}

async function loadAvailableDogs() {
  elements.available.innerHTML = '<p class="loading-message">Finding our available friends…</p>';
  try {
    const data = await api('/api/dogs/available?limit=30');
    if (!data.dogs.length) {
      elements.available.innerHTML = '<p class="empty-message">No dogs are waiting just now. Check back soon — good things take a little time. 🐾</p>';
      return;
    }
    elements.available.innerHTML = data.dogs.map((dog, index) => {
      const isOwnDog = state.ownedDogIds.has(String(dog.id));
      const ownerText = isOwnDog ? 'Your dog' : 'Looking for a loving home';
      return `<article class="dog-card">
        <div class="dog-photo">${pawSvg('paw-left')}${pawSvg('paw-right')}${dogIllustration(index)}</div>
        <div class="dog-info">
          <div class="dog-name-row"><h3>${escapeHtml(dog.name)}</h3><span class="dog-tag">READY FOR A HOME</span></div>
          <p>${escapeHtml(dog.description)}</p>
          <span class="dog-owner">${ownerText}</span>
          ${state.token && !isOwnDog ? `<form class="adopt-form" data-dog-id="${escapeHtml(dog.id)}">
            <input name="thankYouMessage" aria-label="Thank-you note to the current owner" maxlength="240" placeholder="A note for their person…" required>
            <button class="button button-dark" type="submit">Adopt</button>
          </form>` : state.token ? '' : '<a class="text-link" href="#account">Log in to make a new friend →</a>'}
        </div>
      </article>`;
    }).join('');
  } catch (error) {
    elements.available.innerHTML = `<p class="empty-message">${escapeHtml(error.message)}</p>`;
  }
}

async function loadMyDogs() {
  if (!state.token) return;
  try {
    const [owned, adopted] = await Promise.all([
      api('/api/dogs/owned?limit=30'),
      api('/api/dogs/adopted?limit=30'),
    ]);
    state.ownedDogIds = new Set(owned.dogs.map((dog) => String(dog.id)));
    elements.owned.innerHTML = owned.dogs.length
      ? owned.dogs.map((dog) => `<div class="compact-dog">
          <span>${escapeHtml(dog.name)}<small>${escapeHtml(dog.status)}</small></span>
          ${dog.status === 'available' ? `<button type="button" data-remove-id="${escapeHtml(dog.id)}">Remove</button>` : ''}
        </div>`).join('')
      : '<p class="muted">No dogs listed yet — add one above!</p>';
    elements.adopted.innerHTML = adopted.dogs.length
      ? adopted.dogs.map((dog) => `<div class="compact-dog"><span>${escapeHtml(dog.name)}<small>${escapeHtml(dog.description)}</small></span><span aria-hidden="true">♥</span></div>`).join('')
      : '<p class="muted">Your adopted friends will appear here.</p>';
  } catch (error) {
    showMessage(error.message, true);
  }
}

async function submitDog(event) {
  event.preventDefault();
  const button = elements.dogForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await api('/api/dogs', {
      method: 'POST',
      body: JSON.stringify({
        name: elements.dogName.value.trim(),
        description: elements.dogDescription.value.trim(),
      }),
    });
    elements.dogForm.reset();
    showMessage('Your dog is now part of the pack. Thanks for helping them find a home!');
    await loadMyDogs();
    await loadAvailableDogs();
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    button.disabled = false;
  }
}

document.querySelector('#login-tab').addEventListener('click', () => setAuthMode('login'));
document.querySelector('#register-tab').addEventListener('click', () => setAuthMode('register'));
elements.authForm.addEventListener('submit', submitAuth);
elements.dogForm.addEventListener('submit', submitDog);
elements.signout.addEventListener('click', () => signOut());
elements.refresh.addEventListener('click', loadMyDogs);
elements.available.addEventListener('submit', async (event) => {
  if (!event.target.matches('.adopt-form')) return;
  event.preventDefault();
  const form = event.target;
  const dogId = form.dataset.dogId;
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    await api(`/api/dogs/${encodeURIComponent(dogId)}/adopt`, {
      method: 'POST',
      body: JSON.stringify({ thankYouMessage: form.elements.thankYouMessage.value.trim() }),
    });
    showMessage('It’s official! Thanks for giving a good dog a loving home.');
    await loadMyDogs();
    await loadAvailableDogs();
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
});
elements.owned.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-remove-id]');
  if (!button) return;
  button.disabled = true;
  try {
    await api(`/api/dogs/${encodeURIComponent(button.dataset.removeId)}`, { method: 'DELETE' });
    showMessage('Dog removed from your listings.');
    await loadMyDogs();
    await loadAvailableDogs();
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
});

async function initialize() {
  if (state.token) {
    await renderAccount();
    elements.accountHeading.textContent = 'Your own little corner of the pack.';
  }
  await loadAvailableDogs();
}

initialize();
