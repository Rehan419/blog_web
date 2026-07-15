/* ═══════════════════════════════════════════════════════════════
   LUMINAIRE BLOG — Client-Side SPA Application
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ─── Configuration ───────────────────────────────────────────
  const API_BASE = '/api';

  // ─── State ───────────────────────────────────────────────────
  const state = {
    user: null,
    token: localStorage.getItem('blog_token') || null,
  };

  // ─── DOM References ──────────────────────────────────────────
  const $app = document.getElementById('app');
  const $navAuthGuest = document.getElementById('nav-auth-guest');
  const $navAuthUser = document.getElementById('nav-auth-user');
  const $btnLogout = document.getElementById('btn-logout');
  const $toastContainer = document.getElementById('toast-container');
  const $modalOverlay = document.getElementById('modal-overlay');
  const $modalContent = document.getElementById('modal-content');
  const $navLinks = document.getElementById('nav-links');
  const $navHamburger = document.getElementById('nav-hamburger');
  const $navbar = document.getElementById('navbar');

  // ─── API Service ─────────────────────────────────────────────
  const api = {
    async request(method, endpoint, body = null) {
      const headers = { 'Content-Type': 'application/json' };
      if (state.token) {
        headers['Authorization'] = `Bearer ${state.token}`;
      }
      const options = { method, headers };
      if (body) options.body = JSON.stringify(body);

      const res = await fetch(`${API_BASE}${endpoint}`, options);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong');
      }
      return data;
    },

    // Auth
    register: (body) => api.request('POST', '/auth/register', body),
    login: (body) => api.request('POST', '/auth/login', body),
    me: () => api.request('GET', '/auth/me'),

    // Posts
    getPosts: () => api.request('GET', '/posts'),
    getPost: (id) => api.request('GET', `/posts/${id}`),
    createPost: (body) => api.request('POST', '/posts', body),
    updatePost: (id, body) => api.request('PUT', `/posts/${id}`, body),
    deletePost: (id) => api.request('DELETE', `/posts/${id}`),
  };

  // ─── Auth Helpers ────────────────────────────────────────────
  function setAuth(token, user) {
    state.token = token;
    state.user = user;
    localStorage.setItem('blog_token', token);
    updateNavAuth();
  }

  function clearAuth() {
    state.token = null;
    state.user = null;
    localStorage.removeItem('blog_token');
    updateNavAuth();
  }

  function updateNavAuth() {
    if (state.token) {
      $navAuthGuest.classList.add('hidden');
      $navAuthUser.classList.remove('hidden');
    } else {
      $navAuthGuest.classList.remove('hidden');
      $navAuthUser.classList.add('hidden');
    }
  }

  async function loadUser() {
    if (!state.token) return;
    try {
      const data = await api.me();
      state.user = data.user;
    } catch (err) {
      clearAuth();
    }
  }

  // ─── Toast ───────────────────────────────────────────────────
  function showToast(message, type = 'info') {
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span style="font-weight:700;font-size:1.1rem">${icons[type] || ''}</span> ${escapeHtml(message)}`;
    $toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  // ─── Modal ───────────────────────────────────────────────────
  function showModal(title, message, onConfirm) {
    $modalContent.innerHTML = `
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
      <div class="modal-actions">
        <button class="btn btn-secondary btn-sm" id="modal-cancel">Cancel</button>
        <button class="btn btn-danger btn-sm" id="modal-confirm">Confirm</button>
      </div>
    `;
    $modalOverlay.classList.remove('hidden');

    document.getElementById('modal-cancel').addEventListener('click', hideModal);
    document.getElementById('modal-confirm').addEventListener('click', () => {
      hideModal();
      onConfirm();
    });
    $modalOverlay.addEventListener('click', (e) => {
      if (e.target === $modalOverlay) hideModal();
    });
  }

  function hideModal() {
    $modalOverlay.classList.add('hidden');
  }

  // ─── Utilities ───────────────────────────────────────────────
  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function formatDate(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  function getInitials(name) {
    if (!name) return '?';
    return name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  }

  function getReadingTime(content) {
    const words = content ? content.split(/\s+/).length : 0;
    const minutes = Math.max(1, Math.ceil(words / 200));
    return `${minutes} min read`;
  }

  // Map post index to a gradient for visual variety
  const cardGradients = [
    'linear-gradient(135deg, #0c1445 0%, #1a0a2e 100%)',
    'linear-gradient(135deg, #0a1628 0%, #1a0f2e 100%)',
    'linear-gradient(135deg, #0d1117 0%, #161b22 100%)',
    'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
    'linear-gradient(135deg, #0c0a09 0%, #1c1917 100%)',
  ];

  const postIcons = ['📝', '✨', '💡', '🚀', '🎯', '📚', '🔮', '⚡', '🌟', '🎨'];

  // ─── Router ──────────────────────────────────────────────────
  const routes = {
    '/': renderHome,
    '/explore': renderExplore,
    '/login': renderLogin,
    '/register': renderRegister,
    '/create': renderCreatePost,
    '/my-posts': renderMyPosts,
    '/post/:id': renderPostDetail,
    '/edit/:id': renderEditPost,
  };

  function navigate(hash) {
    window.location.hash = hash;
  }

  function getRoute() {
    const hash = window.location.hash.slice(1) || '/';
    return hash;
  }

  function matchRoute(path) {
    // Check exact match first
    if (routes[path]) return { handler: routes[path], params: {} };

    // Check parameterized routes
    for (const [pattern, handler] of Object.entries(routes)) {
      const regex = new RegExp(
        '^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'
      );
      const match = path.match(regex);
      if (match) {
        return { handler, params: match.groups || {} };
      }
    }
    return null;
  }

  async function handleRoute() {
    const path = getRoute();
    const matched = matchRoute(path);

    // Close mobile nav
    $navLinks.classList.remove('open');
    $navHamburger.classList.remove('active');

    // Update active nav links
    document.querySelectorAll('.nav-link[data-route]').forEach((link) => {
      link.classList.remove('active');
      if (link.getAttribute('href') === '#' + path) {
        link.classList.add('active');
      }
    });

    if (matched) {
      // Scroll to top
      window.scrollTo({ top: 0, behavior: 'instant' });
      await matched.handler(matched.params);
    } else {
      render404();
    }
  }

  // ─── Protected Route Guard ──────────────────────────────────
  function requireAuth() {
    if (!state.token) {
      showToast('Please sign in to access this page', 'error');
      navigate('/login');
      return false;
    }
    return true;
  }

  // ─── View: Home ──────────────────────────────────────────────
  async function renderHome() {
    $app.innerHTML = `
      <section class="hero">
        <div class="hero-badge">
          <span class="hero-badge-dot"></span>
          The Modern Blogging Platform
        </div>
        <h1>
          Where Ideas Come<br>
          <span class="hero-gradient-text">To Life</span>
        </h1>
        <p>Share your stories, insights, and knowledge with a global community. Beautiful writing deserves a beautiful platform.</p>
        <div class="hero-actions">
          ${
            state.token
              ? '<a href="#/create" class="btn btn-primary">✦ Write a Post</a>'
              : '<a href="#/register" class="btn btn-primary">Start Writing Free</a>'
          }
          <a href="#/explore" class="btn btn-secondary">Explore Posts →</a>
        </div>
      </section>
      <section class="posts-section">
        <div class="section-header">
          <h2>Latest Stories</h2>
          <p>Fresh perspectives from our community</p>
        </div>
        <div id="home-posts-grid" class="posts-grid">
          <div class="spinner-container"><div class="spinner"></div></div>
        </div>
      </section>
    `;

    try {
      const data = await api.getPosts();
      const grid = document.getElementById('home-posts-grid');
      if (data.posts.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <div class="empty-state-icon">✍️</div>
            <h3>No stories yet</h3>
            <p>Be the first to share your story with the world.</p>
            ${state.token ? '<a href="#/create" class="btn btn-primary btn-sm">Write the first post</a>' : '<a href="#/register" class="btn btn-primary btn-sm">Get Started</a>'}
          </div>
        `;
      } else {
        grid.innerHTML = data.posts
          .slice(0, 6)
          .map((post, i) => renderPostCard(post, i))
          .join('');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ─── View: Explore ───────────────────────────────────────────
  async function renderExplore() {
    $app.innerHTML = `
      <section class="posts-section" style="padding-top: 60px;">
        <div class="section-header">
          <h2>Explore All Posts</h2>
          <p>Discover stories from writers around the world</p>
        </div>
        <div id="explore-posts-grid" class="posts-grid">
          <div class="spinner-container" style="grid-column:1/-1;"><div class="spinner"></div></div>
        </div>
      </section>
    `;

    try {
      const data = await api.getPosts();
      const grid = document.getElementById('explore-posts-grid');
      if (data.posts.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <div class="empty-state-icon">📭</div>
            <h3>Nothing here yet</h3>
            <p>The blog is waiting for its first story.</p>
          </div>
        `;
      } else {
        grid.innerHTML = data.posts
          .map((post, i) => renderPostCard(post, i))
          .join('');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ─── Component: Post Card ────────────────────────────────────
  function renderPostCard(post, index) {
    const icon = postIcons[index % postIcons.length];
    const gradient = cardGradients[index % cardGradients.length];
    return `
      <article class="post-card" onclick="location.hash='#/post/${post.id}'" style="animation-delay: ${index * 0.05}s">
        ${
          post.cover_image
            ? `<img class="post-card-image" src="${escapeHtml(post.cover_image)}" alt="${escapeHtml(post.title)}">`
            : `<div class="post-card-placeholder" style="background:${gradient}">${icon}</div>`
        }
        <div class="post-card-body">
          <div class="post-card-meta">
            <div class="post-card-avatar">${getInitials(post.author_name)}</div>
            <div>
              <div class="post-card-author">${escapeHtml(post.author_name)}</div>
              <div class="post-card-date">${formatDate(post.created_at)} · ${getReadingTime(post.content)}</div>
            </div>
          </div>
          <h3>${escapeHtml(post.title)}</h3>
          <p class="post-card-excerpt">${escapeHtml(post.excerpt)}</p>
          <div class="post-card-footer">
            <span class="post-card-tag">${getReadingTime(post.content)}</span>
            <span class="post-card-readmore">Read more →</span>
          </div>
        </div>
      </article>
    `;
  }

  // ─── View: Post Detail ───────────────────────────────────────
  async function renderPostDetail(params) {
    $app.innerHTML = `<div class="spinner-container"><div class="spinner"></div></div>`;

    try {
      const data = await api.getPost(params.id);
      const post = data.post;
      const isOwner = state.user && state.user.id === post.user_id;

      // Convert newlines to paragraphs
      const contentHtml = post.content
        .split('\n\n')
        .filter(p => p.trim())
        .map(p => `<p>${escapeHtml(p.trim())}</p>`)
        .join('');

      $app.innerHTML = `
        <article class="post-detail">
          <a href="#/explore" class="post-detail-back">← Back to posts</a>
          <div class="post-detail-header">
            <h1>${escapeHtml(post.title)}</h1>
            <div class="post-detail-meta">
              <div class="post-detail-author">
                <div class="post-detail-author-avatar">${getInitials(post.author_name)}</div>
                <div class="post-detail-author-info">
                  <span class="post-detail-author-name">${escapeHtml(post.author_name)}</span>
                  <span class="post-detail-author-date">${formatDate(post.created_at)} · ${getReadingTime(post.content)}</span>
                </div>
              </div>
              ${
                isOwner
                  ? `
                <div class="post-detail-actions">
                  <a href="#/edit/${post.id}" class="btn btn-secondary btn-sm">✎ Edit</a>
                  <button class="btn btn-danger btn-sm" id="btn-delete-post">✕ Delete</button>
                </div>
              `
                  : ''
              }
            </div>
          </div>
          ${
            post.cover_image
              ? `<img class="post-detail-cover" src="${escapeHtml(post.cover_image)}" alt="${escapeHtml(post.title)}">`
              : ''
          }
          <div class="post-detail-content">
            ${contentHtml}
          </div>
        </article>
      `;

      // Delete handler
      if (isOwner) {
        document.getElementById('btn-delete-post')?.addEventListener('click', () => {
          showModal(
            'Delete Post',
            'Are you sure you want to delete this post? This action cannot be undone.',
            async () => {
              try {
                await api.deletePost(post.id);
                showToast('Post deleted successfully', 'success');
                navigate('/my-posts');
              } catch (err) {
                showToast(err.message, 'error');
              }
            }
          );
        });
      }
    } catch (err) {
      showToast(err.message, 'error');
      $app.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">😕</div>
          <h3>Post not found</h3>
          <p>This post may have been deleted or doesn't exist.</p>
          <a href="#/explore" class="btn btn-secondary btn-sm">Browse Posts</a>
        </div>
      `;
    }
  }

  // ─── View: Login ─────────────────────────────────────────────
  function renderLogin() {
    if (state.token) { navigate('/'); return; }

    $app.innerHTML = `
      <section class="auth-page">
        <div class="auth-card">
          <h1>Welcome back</h1>
          <p class="auth-subtitle">Sign in to your account to continue writing</p>
          <form id="login-form">
            <div class="form-group">
              <label class="form-label" for="login-email">Email Address</label>
              <input class="form-input" type="email" id="login-email" placeholder="you@example.com" required autocomplete="email">
            </div>
            <div class="form-group">
              <label class="form-label" for="login-password">Password</label>
              <input class="form-input" type="password" id="login-password" placeholder="Enter your password" required autocomplete="current-password">
            </div>
            <button type="submit" class="btn btn-primary form-submit" id="login-submit">Sign In</button>
          </form>
          <div class="auth-footer">
            Don't have an account? <a href="#/register">Create one</a>
          </div>
        </div>
      </section>
    `;

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('login-submit');
      btn.disabled = true;
      btn.textContent = 'Signing in...';

      try {
        const data = await api.login({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value,
        });
        setAuth(data.token, data.user);
        showToast(`Welcome back, ${data.user.name}!`, 'success');
        navigate('/');
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Sign In';
      }
    });
  }

  // ─── View: Register ──────────────────────────────────────────
  function renderRegister() {
    if (state.token) { navigate('/'); return; }

    $app.innerHTML = `
      <section class="auth-page">
        <div class="auth-card">
          <h1>Create account</h1>
          <p class="auth-subtitle">Join our community of writers and thinkers</p>
          <form id="register-form">
            <div class="form-group">
              <label class="form-label" for="register-name">Full Name</label>
              <input class="form-input" type="text" id="register-name" placeholder="John Doe" required autocomplete="name">
            </div>
            <div class="form-group">
              <label class="form-label" for="register-email">Email Address</label>
              <input class="form-input" type="email" id="register-email" placeholder="you@example.com" required autocomplete="email">
            </div>
            <div class="form-group">
              <label class="form-label" for="register-password">Password</label>
              <input class="form-input" type="password" id="register-password" placeholder="Min. 6 characters" required minlength="6" autocomplete="new-password">
            </div>
            <button type="submit" class="btn btn-primary form-submit" id="register-submit">Create Account</button>
          </form>
          <div class="auth-footer">
            Already have an account? <a href="#/login">Sign in</a>
          </div>
        </div>
      </section>
    `;

    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('register-submit');
      btn.disabled = true;
      btn.textContent = 'Creating account...';

      try {
        const data = await api.register({
          name: document.getElementById('register-name').value.trim(),
          email: document.getElementById('register-email').value.trim(),
          password: document.getElementById('register-password').value,
        });
        setAuth(data.token, data.user);
        showToast(`Welcome, ${data.user.name}! Your account is ready.`, 'success');
        navigate('/');
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Create Account';
      }
    });
  }

  // ─── View: Create Post ──────────────────────────────────────
  function renderCreatePost() {
    if (!requireAuth()) return;

    $app.innerHTML = `
      <section class="editor-page">
        <h1>Write a new story</h1>
        <p class="editor-subtitle">Share your thoughts with the world</p>
        <form id="create-post-form" class="editor-form">
          <div class="form-group">
            <label class="form-label" for="post-title">Title</label>
            <input class="form-input title-input" type="text" id="post-title" placeholder="An amazing title..." required>
          </div>
          <div class="form-group">
            <label class="form-label" for="post-cover">Cover Image URL (optional)</label>
            <input class="form-input" type="url" id="post-cover" placeholder="https://example.com/image.jpg">
          </div>
          <div class="form-group">
            <label class="form-label" for="post-excerpt">Excerpt (optional)</label>
            <input class="form-input" type="text" id="post-excerpt" placeholder="A brief summary of your post..." maxlength="200">
          </div>
          <div class="form-group">
            <label class="form-label" for="post-content">Content</label>
            <textarea class="form-input" id="post-content" placeholder="Tell your story..." required></textarea>
          </div>
          <div class="editor-actions">
            <button type="submit" class="btn btn-primary" id="create-submit">✦ Publish Post</button>
            <a href="#/" class="btn btn-secondary">Cancel</a>
          </div>
        </form>
      </section>
    `;

    document.getElementById('create-post-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('create-submit');
      btn.disabled = true;
      btn.textContent = 'Publishing...';

      try {
        const data = await api.createPost({
          title: document.getElementById('post-title').value.trim(),
          content: document.getElementById('post-content').value,
          excerpt: document.getElementById('post-excerpt').value.trim() || undefined,
          cover_image: document.getElementById('post-cover').value.trim() || undefined,
        });
        showToast('Post published successfully!', 'success');
        navigate(`/post/${data.post.id}`);
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = '✦ Publish Post';
      }
    });
  }

  // ─── View: Edit Post ────────────────────────────────────────
  async function renderEditPost(params) {
    if (!requireAuth()) return;

    $app.innerHTML = `<div class="spinner-container"><div class="spinner"></div></div>`;

    try {
      const data = await api.getPost(params.id);
      const post = data.post;

      // Verify ownership
      if (state.user && post.user_id !== state.user.id) {
        showToast('You can only edit your own posts', 'error');
        navigate('/');
        return;
      }

      $app.innerHTML = `
        <section class="editor-page">
          <h1>Edit your story</h1>
          <p class="editor-subtitle">Make changes and update your post</p>
          <form id="edit-post-form" class="editor-form">
            <div class="form-group">
              <label class="form-label" for="post-title">Title</label>
              <input class="form-input title-input" type="text" id="post-title" value="${escapeHtml(post.title)}" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="post-cover">Cover Image URL (optional)</label>
              <input class="form-input" type="url" id="post-cover" value="${escapeHtml(post.cover_image || '')}" placeholder="https://example.com/image.jpg">
            </div>
            <div class="form-group">
              <label class="form-label" for="post-excerpt">Excerpt (optional)</label>
              <input class="form-input" type="text" id="post-excerpt" value="${escapeHtml(post.excerpt || '')}" maxlength="200">
            </div>
            <div class="form-group">
              <label class="form-label" for="post-content">Content</label>
              <textarea class="form-input" id="post-content" required>${escapeHtml(post.content)}</textarea>
            </div>
            <div class="editor-actions">
              <button type="submit" class="btn btn-primary" id="edit-submit">✎ Update Post</button>
              <a href="#/post/${post.id}" class="btn btn-secondary">Cancel</a>
            </div>
          </form>
        </section>
      `;

      document.getElementById('edit-post-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('edit-submit');
        btn.disabled = true;
        btn.textContent = 'Updating...';

        try {
          await api.updatePost(post.id, {
            title: document.getElementById('post-title').value.trim(),
            content: document.getElementById('post-content').value,
            excerpt: document.getElementById('post-excerpt').value.trim() || undefined,
            cover_image: document.getElementById('post-cover').value.trim() || undefined,
          });
          showToast('Post updated successfully!', 'success');
          navigate(`/post/${post.id}`);
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = '✎ Update Post';
        }
      });
    } catch (err) {
      showToast(err.message, 'error');
      navigate('/my-posts');
    }
  }

  // ─── View: My Posts ──────────────────────────────────────────
  async function renderMyPosts() {
    if (!requireAuth()) return;

    $app.innerHTML = `
      <section class="dashboard-page">
        <h1>My Posts</h1>
        <p class="dashboard-subtitle">Manage your published stories</p>
        <div id="my-posts-list" class="dashboard-list">
          <div class="spinner-container"><div class="spinner"></div></div>
        </div>
      </section>
    `;

    try {
      const data = await api.getPosts();
      const myPosts = data.posts.filter((p) => p.user_id === state.user.id);
      const list = document.getElementById('my-posts-list');

      if (myPosts.length === 0) {
        list.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">📝</div>
            <h3>No posts yet</h3>
            <p>You haven't written any posts yet. Start sharing your ideas!</p>
            <a href="#/create" class="btn btn-primary btn-sm">Write your first post</a>
          </div>
        `;
      } else {
        list.innerHTML = myPosts
          .map(
            (post, i) => `
          <div class="dashboard-item" style="animation-delay: ${i * 0.06}s">
            <div class="dashboard-item-content">
              <h3><a href="#/post/${post.id}" style="color:inherit">${escapeHtml(post.title)}</a></h3>
              <div class="dashboard-item-date">${formatDate(post.created_at)} · ${getReadingTime(post.content)}</div>
            </div>
            <div class="dashboard-item-actions">
              <a href="#/post/${post.id}" class="btn btn-secondary btn-sm">View</a>
              <a href="#/edit/${post.id}" class="btn btn-secondary btn-sm">Edit</a>
              <button class="btn btn-danger btn-sm" data-delete-id="${post.id}">Delete</button>
            </div>
          </div>
        `
          )
          .join('');

        // Attach delete handlers
        list.querySelectorAll('[data-delete-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const postId = btn.getAttribute('data-delete-id');
            showModal(
              'Delete Post',
              'Are you sure you want to delete this post? This action cannot be undone.',
              async () => {
                try {
                  await api.deletePost(postId);
                  showToast('Post deleted successfully', 'success');
                  renderMyPosts();
                } catch (err) {
                  showToast(err.message, 'error');
                }
              }
            );
          });
        });
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ─── View: 404 ───────────────────────────────────────────────
  function render404() {
    $app.innerHTML = `
      <div class="empty-state" style="min-height: calc(100vh - var(--nav-height)); display:flex; flex-direction:column; align-items:center; justify-content:center;">
        <div class="empty-state-icon">🔭</div>
        <h3>Page not found</h3>
        <p>The page you're looking for doesn't exist.</p>
        <a href="#/" class="btn btn-primary btn-sm">Go Home</a>
      </div>
    `;
  }

  // ─── Event Listeners ────────────────────────────────────────
  // Hash change routing
  window.addEventListener('hashchange', handleRoute);

  // Logout
  $btnLogout.addEventListener('click', () => {
    clearAuth();
    showToast('Logged out successfully', 'info');
    navigate('/');
  });

  // Mobile hamburger
  $navHamburger.addEventListener('click', () => {
    $navLinks.classList.toggle('open');
    $navHamburger.classList.toggle('active');
  });

  // Navbar scroll effect
  window.addEventListener('scroll', () => {
    if (window.scrollY > 20) {
      $navbar.classList.add('scrolled');
    } else {
      $navbar.classList.remove('scrolled');
    }
  });

  // Close mobile nav on link click
  $navLinks.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      $navLinks.classList.remove('open');
      $navHamburger.classList.remove('active');
    });
  });

  // ─── Initialize ──────────────────────────────────────────────
  async function init() {
    updateNavAuth();
    await loadUser();
    // If no hash, set default
    if (!window.location.hash || window.location.hash === '#') {
      window.location.hash = '#/';
    }
    handleRoute();
  }

  init();
})();
