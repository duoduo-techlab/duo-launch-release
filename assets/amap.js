/* 高德悬浮版 · 发布页脚本（零依赖）
 *
 * 只读 data/amap.json（由 duoduo-amap 的 tools/release/publish-amap.sh 在发版时重写），
 * 渲染：最新版本 / 体积 / SHA256 / 更新日期 / 版本列表 / 下载直链。
 * 读不到就优雅降级到 GitHub Releases，不能白屏。
 */
(function () {
  'use strict';

  var CONFIG = {
    repo: 'duoduo-techlab/duo-launch-release',
    manifest: 'data/amap.json',
    asset: 'duo-amap.apk',
    releasesPage: function () {
      return 'https://github.com/' + CONFIG.repo + '/releases';
    },
    assetUrl: function (tag) {
      return 'https://github.com/' + CONFIG.repo + '/releases/download/' +
        encodeURIComponent(tag) + '/' + CONFIG.asset;
    }
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  function wireStaticLinks() {
    $$('[data-amap-releases-page]').forEach(function (a) {
      a.href = CONFIG.releasesPage();
      a.setAttribute('rel', 'noopener');
    });
    $$('[data-amap-latest]').forEach(function (a) {
      // 清单还没加载时先指向 Releases，加载成功后换成具体版本直链。
      if (!a.getAttribute('href') || a.getAttribute('href').indexOf('/releases') >= 0) {
        a.href = CONFIG.releasesPage();
      }
      a.setAttribute('rel', 'noopener');
    });
  }

  function fmtSize(bytes) {
    if (!bytes || bytes < 0) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function plain(s) {
    return String(s)
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .trim();
  }

  function summarize(notes) {
    if (!notes) return '';
    var lines = String(notes).split(/\r?\n/).map(function (l) { return l.trim(); });
    for (var i = 0; i < lines.length; i++) {
      if (!lines[i]) continue;
      if (/^#{1,6}\s/.test(lines[i])) continue;
      return plain(lines[i].replace(/^[-*+]\s*/, ''));
    }
    return '';
  }

  function setField(name, value) {
    $$('[data-field="' + name + '"]').forEach(function (el) {
      el.textContent = value;
    });
  }

  function latestOf(list) {
    // 地图版本号跟随官方底包，versionCode 恒定；发布脚本已按 publishedAt 倒序。
    return list[0];
  }

  function renderLatest(latest) {
    if (!latest) {
      setField('amap-version', '待发布');
      setField('amap-version-short', '最新版');
      setField('amap-size', '—');
      setField('amap-sha256', '发布后自动生成');
      setField('amap-updated', '—');
      $$('[data-amap-latest]').forEach(function (a) { a.href = CONFIG.releasesPage(); });
      var copyBtn = $('[data-amap-copy="amap-sha256"]');
      if (copyBtn) copyBtn.hidden = true;
      return;
    }

    var url = latest.url || CONFIG.assetUrl(latest.tag || ('amap-v' + latest.versionName));
    setField('amap-version', 'v' + latest.versionName);
    setField('amap-version-short', 'v' + latest.versionName);
    setField('amap-size', fmtSize(latest.size));
    setField('amap-updated', fmtDate(latest.publishedAt));
    setField('amap-sha256', latest.sha256 || '—');
    if (latest.base && latest.base.fileName) {
      var m = /9\.\d+\.\d+\.\d+/.exec(latest.versionName);
      setField('amap-base', m ? m[0] : latest.versionName);
    }
    $$('[data-amap-latest]').forEach(function (a) { a.href = url; });

    var copyBtn = $('[data-amap-copy="amap-sha256"]');
    if (copyBtn && !latest.sha256) copyBtn.hidden = true;
  }

  function renderList(list) {
    var ul = $('[data-amap-list]');
    if (!ul) return;

    if (!list.length) {
      ul.innerHTML =
        '<li class="rel-empty">还没有发布记录。CI 在 duoduo-amap 打 <code>amap-v*</code> tag 后会自动出现在这里，' +
        '也可以先到 <a href="' + CONFIG.releasesPage() + '" rel="noopener">GitHub Releases</a> 看看。</li>';
      return;
    }

    var latest = latestOf(list);
    ul.innerHTML = list.map(function (r) {
      var isLatest = latest && r.tag === latest.tag;
      var sum = summarize(r.notes);
      var url = r.url || CONFIG.assetUrl(r.tag || ('amap-v' + r.versionName));
      var flags = r.buildFlags ? ' ' + r.buildFlags : '';
      return '' +
        '<li class="rel">' +
          '<span class="rel-v' + (isLatest ? ' is-latest' : '') + '">v' + escapeHtml(r.versionName) +
            '<em>' + escapeHtml(r.versionCode || '') + '</em></span>' +
          '<span class="rel-d">' + escapeHtml(fmtDate(r.publishedAt)) + '</span>' +
          '<span class="rel-s">' + escapeHtml(fmtSize(r.size)) + '</span>' +
          '<span class="rel-n">' +
            (sum ? escapeHtml(sum) : '<span class="sum">无更新说明</span>') +
            (flags ? '<span class="sum"> ' + escapeHtml(flags) + '</span>' : '') +
          '</span>' +
          '<span class="rel-a"><a class="btn btn-ghost btn-xs" rel="noopener" ' +
            'href="' + escapeHtml(url) + '" title="SHA256 ' + escapeHtml(r.sha256 || '未知') + '">下载</a></span>' +
        '</li>';
    }).join('');
  }

  function loadManifest() {
    var url = CONFIG.manifest + '?t=' + Date.now();   // 破 GitHub Pages 的 10 分钟缓存
    if (!window.fetch) return done([]);

    fetch(url, { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var list = (data && data.releases) || [];
        list = list.filter(function (r) { return r && r.versionName; });
        renderLatest(latestOf(list));
        renderList(list);
      })
      .catch(function (e) {
        done([]);
        if (window.console) console.info('[amap] 读不到版本清单：', e && e.message);
      });
  }

  function done(list) {
    renderLatest(latestOf(list));
    renderList(list);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy') ? resolve() : reject(new Error('copy failed')); }
      catch (e) { reject(e); }
      finally { document.body.removeChild(ta); }
    });
  }

  function wireCopy() {
    $$('[data-amap-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var source = $('[data-field="' + btn.getAttribute('data-amap-copy') + '"]');
        if (!source) return;
        var text = source.textContent.trim();
        copyText(text).then(function () {
          var old = btn.textContent;
          btn.textContent = '已复制';
          btn.classList.add('is-done');
          setTimeout(function () {
            btn.textContent = old;
            btn.classList.remove('is-done');
          }, 1400);
        }).catch(function () { btn.textContent = '复制失败'; });
      });
    });
  }

  function wireScroll() {
    var nav = $('#nav');
    if (!nav) return;
    var onScroll = function () {
      nav.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function boot() {
    wireStaticLinks();
    wireCopy();
    wireScroll();
    loadManifest();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
