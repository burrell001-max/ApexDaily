/* ApexDaily Blog - site script
   Handles the mobile nav drawer, home page rendering (posts.json),
   category filtering, search, and the post template. */
(function () {
  'use strict';

  var POSTS_URL = 'posts.json';

  /* ---------- Small helpers ---------- */

  function $(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    var d = new Date(String(iso) + 'T00:00:00');
    if (isNaN(d.getTime())) return String(iso || '');
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function catClass(category) {
    return String(category || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }

  function monogram(category) {
    var s = String(category || 'Post').replace(/[^A-Za-z0-9 ]/g, '').trim();
    return (s.slice(0, 2) || 'AD').toUpperCase();
  }

  function postUrl(post) {
    return 'post.html?slug=' + encodeURIComponent(post.slug);
  }

  function cardHtml(post) {
    return (
      '<article class="card">' +
        '<a class="card-link" href="' + esc(postUrl(post)) + '">' +
          '<div class="card-thumb" data-cat="' + esc(catClass(post.category)) + '" aria-hidden="true">' +
            '<span>' + esc(monogram(post.category)) + '</span>' +
          '</div>' +
          '<div class="card-body">' +
            '<span class="badge">' + esc(post.category) + '</span>' +
            '<h3 class="card-title">' + esc(post.title) + '</h3>' +
            '<p class="card-excerpt">' + esc(post.excerpt) + '</p>' +
            '<div class="card-meta">' +
              '<time datetime="' + esc(post.date) + '">' + esc(formatDate(post.date)) + '</time>' +
              '<span class="dot" aria-hidden="true"></span>' +
              '<span>' + esc(post.readTime) + '</span>' +
            '</div>' +
          '</div>' +
        '</a>' +
      '</article>'
    );
  }

  function fetchPosts() {
    return fetch(POSTS_URL, { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('Could not load posts.json (' + res.status + ')');
      return res.json();
    }).then(function (data) {
      var list = Array.isArray(data) ? data : (data && Array.isArray(data.posts) ? data.posts : []);
      return list.slice().sort(function (a, b) {
        return String(b.date).localeCompare(String(a.date));
      });
    });
  }

  /* ---------- Mobile nav drawer ---------- */

  function initNav() {
    var toggle = $('nav-toggle');
    var drawer = $('nav-drawer');
    var overlay = $('nav-overlay');
    var closeBtn = $('nav-close');
    if (!toggle || !drawer || !overlay) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      drawer.classList.toggle('is-open', open);
      overlay.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.classList.toggle('nav-open', open);
      if (open && closeBtn) closeBtn.focus();
      else if (!open) toggle.focus();
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    overlay.addEventListener('click', function () { setOpen(false); });

    if (closeBtn) {
      closeBtn.addEventListener('click', function () { setOpen(false); });
    }

    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) setOpen(false);
    });
  }

  /* ---------- Home page ---------- */

  function initHome() {
    var grid = $('post-grid');
    if (!grid) return;

    var filtersEl = $('category-filters');
    var searchEl = $('search-input');
    var countEl = $('result-count');
    var wanted = new URLSearchParams(window.location.search).get('category');
    var state = { posts: [], category: 'All', query: '' };

    function renderFilters() {
      if (!filtersEl) return;
      var cats = ['All'];
      state.posts.forEach(function (p) {
        if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category);
      });
      if (wanted && cats.indexOf(wanted) !== -1) {
        state.category = wanted;
        wanted = null;
      }
      filtersEl.innerHTML = cats.map(function (cat) {
        var active = cat === state.category;
        return '<button type="button" class="pill' + (active ? ' is-active' : '') + '" data-category="' +
          esc(cat) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + esc(cat) + '</button>';
      }).join('');
    }

    function markActive(btn) {
      if (!filtersEl) return;
      Array.prototype.forEach.call(filtersEl.querySelectorAll('button[data-category]'), function (el) {
        var on = el === btn;
        el.classList.toggle('is-active', on);
        el.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function render() {
      var q = state.query.trim().toLowerCase();
      var list = state.posts.filter(function (p) {
        if (state.category !== 'All' && p.category !== state.category) return false;
        if (!q) return true;
        var hay = [p.title, p.excerpt, p.category, (p.tags || []).join(' ')].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });

      if (countEl) {
        var total = state.posts.length;
        countEl.textContent = list.length === total
          ? total + (total === 1 ? ' article' : ' articles')
          : 'Showing ' + list.length + ' of ' + total + ' articles';
      }

      if (!list.length) {
        grid.innerHTML = '<div class="empty-state"><strong>No posts found</strong>' +
          'Try a different word or pick another category.</div>';
        return;
      }
      grid.innerHTML = list.map(cardHtml).join('');
    }

    if (filtersEl) {
      filtersEl.addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-category]');
        if (!btn) return;
        state.category = btn.getAttribute('data-category');
        markActive(btn);
        render();
      });
    }

    if (searchEl) {
      searchEl.addEventListener('input', function () {
        state.query = searchEl.value || '';
        render();
      });
    }

    grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';

    fetchPosts().then(function (posts) {
      state.posts = posts;
      renderFilters();
      render();
    }).catch(function () {
      grid.innerHTML = '<div class="empty-state"><strong>Posts could not be loaded</strong>' +
        'Open the site through a local web server or GitHub Pages so posts.json can be read.</div>';
      if (countEl) countEl.textContent = '';
    });
  }

  /* ---------- Post template ---------- */

  function initPost() {
    var root = $('post-page');
    if (!root) return;

    var params = new URLSearchParams(window.location.search);
    var slug = params.get('slug');
    var statusEl = $('post-status');
    var articleEl = $('post-article');
    var relatedSection = $('related-section');
    var relatedGrid = $('related-grid');
    var sidebarList = $('sidebar-list');
    var crumbCat = $('crumb-cat');
    var crumbTitle = $('crumb-title');

    function showStatus(title, text) {
      root.innerHTML = '<div class="post-status"><h1>' + esc(title) + '</h1><p>' + esc(text) +
        '</p><p><a class="btn" href="index.html">Back to all posts</a></p></div>';
    }

    function setMeta(name, value, attr) {
      var key = attr || 'name';
      var el = document.querySelector('meta[' + key + '="' + name + '"]');
      if (el) el.setAttribute('content', value);
    }

    function renderSidebar(current, posts) {
      if (!sidebarList) return;
      var others = posts.filter(function (p) { return p.slug !== current.slug; }).slice(0, 5);
      if (!others.length) {
        sidebarList.innerHTML = '<li>No other posts yet.</li>';
        return;
      }
      sidebarList.innerHTML = others.map(function (p) {
        return '<li><span class="side-cat">' + esc(p.category) + '</span>' +
          '<a href="' + esc(postUrl(p)) + '">' + esc(p.title) + '</a></li>';
      }).join('');
    }

    function renderRelated(current, posts) {
      if (!relatedGrid) return;
      var others = posts.filter(function (p) { return p.slug !== current.slug; });
      var same = others.filter(function (p) { return p.category === current.category; });
      var rest = others.filter(function (p) { return p.category !== current.category; });
      var picks = same.concat(rest).slice(0, 3);
      if (!picks.length) {
        if (relatedSection) relatedSection.hidden = true;
        return;
      }
      relatedGrid.innerHTML = picks.map(cardHtml).join('');
    }

    if (!slug) {
      showStatus('Post not found', 'No article was selected. Pick one from the home page.');
      return;
    }

    fetchPosts().then(function (posts) {
      var post = posts.find(function (p) { return p.slug === slug; });
      if (!post) {
        showStatus('Post not found', 'This article does not exist or has moved.');
        return;
      }
      // Only plain file names inside posts/ are allowed.
      if (!/^[a-z0-9-]+\.html$/.test(post.file || '')) {
        showStatus('Article could not be loaded', 'The post entry in posts.json has an invalid file name.');
        return;
      }

      document.title = post.title + ' | ApexDaily Blog';
      setMeta('description', post.excerpt);
      setMeta('og:title', post.title, 'property');
      setMeta('og:description', post.excerpt, 'property');
      setMeta('og:url', 'https://apexdaily.xyz/' + postUrl(post), 'property');
      setMeta('twitter:title', post.title);
      setMeta('twitter:description', post.excerpt);
      var canonical = $('canonical-link');
      if (canonical) canonical.setAttribute('href', 'https://apexdaily.xyz/' + postUrl(post));

      $('post-category').textContent = post.category;
      $('post-title').textContent = post.title;
      $('post-date').textContent = formatDate(post.date);
      $('post-date').setAttribute('datetime', post.date);
      $('post-readtime').textContent = post.readTime;
      $('post-author').textContent = post.author || 'ApexDaily Editors';

      if (crumbCat) {
        crumbCat.textContent = post.category;
        crumbCat.setAttribute('href', 'index.html?category=' + encodeURIComponent(post.category));
      }
      if (crumbTitle) crumbTitle.textContent = post.title;

      var tagsEl = $('post-tags');
      if (tagsEl) {
        tagsEl.innerHTML = (post.tags || []).map(function (t) {
          return '<span class="tag">#' + esc(t) + '</span>';
        }).join('');
      }

      renderSidebar(post, posts);
      renderRelated(post, posts);

      return fetch('posts/' + post.file, { cache: 'no-cache' }).then(function (res) {
        if (!res.ok) throw new Error('Could not load article file (' + res.status + ')');
        return res.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var body = doc.querySelector('.post-body');
        if (!body) throw new Error('Article file has no .post-body section');
        $('post-body').innerHTML = body.innerHTML;
        if (statusEl) statusEl.hidden = true;
        if (articleEl) articleEl.hidden = false;
      });
    }).catch(function (err) {
      showStatus('Article could not be loaded', 'Open the site through a local web server or GitHub Pages. ' + (err && err.message ? err.message : ''));
    });
  }

  /* ---------- Boot ---------- */

  function boot() {
    initNav();
    initHome();
    initPost();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
