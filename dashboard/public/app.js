/* otto dashboard — vanilla front-end. Polls /api/system + /api/status and
   subscribes to /api/logs (SSE). No framework, no build. */
(function () {
  'use strict';

  var systemCache = null;
  var statusById = {};

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function dotClass(state) {
    if (state === 'on') return 'dot dot-on';
    if (state === 'connected') return 'dot dot-connected';
    if (state === 'off') return 'dot dot-off';
    return 'dot dot-unknown';
  }

  function endpointLabel(status) {
    var lines = [];
    if (status && status.local && status.local.port) {
      lines.push('local ' + (status.local.host || 'localhost') + ':' + status.local.port + (status.local.healthPath || ''));
    }
    if (status && status.remote && status.remote.url) {
      lines.push('remote ' + status.remote.url + (status.remote.healthPath || ''));
    }
    if (!lines.length) lines.push('no endpoint configured');
    return lines;
  }

  function renderSystem(system) {
    systemCache = system;
    document.getElementById('project-name').textContent = system.projectName || 'otto project';
    document.getElementById('project-pattern').textContent = system.activePattern || 'no pattern';
    document.getElementById('project-git').textContent = 'git: ' + (system.gitMode || 'universal');
    document.title = 'otto — ' + (system.projectName || 'dashboard');

    var grid = document.getElementById('system-grid');
    grid.innerHTML = '';
    if (!system.apps || !system.apps.length) {
      grid.appendChild(el('div', 'placeholder', 'No apps declared. Run `otto init` to configure this project.'));
      return;
    }
    system.apps.forEach(function (app) {
      var card = el('div', 'card');

      var row = el('div', 'row');
      row.appendChild(el('span', 'name', app.name));
      var st = statusById[app.id];
      var badge = el('span', 'status-badge');
      badge.appendChild(el('i', dotClass(st ? st.state : 'unknown')));
      badge.appendChild(el('span', null, st ? st.state : 'unknown'));
      row.appendChild(badge);
      card.appendChild(row);

      var row2 = el('div', 'row');
      row2.appendChild(el('span', 'role', app.stackAppRole || 'UNKNOWN'));
      if (app.tech) row2.appendChild(el('span', 'tech', app.tech));
      card.appendChild(row2);
      card.appendChild(el('div', 'slot muted', 'slot: ' + app.role));

      if (app.dir) card.appendChild(el('div', 'meta', app.dir));
      if (app.purpose) card.appendChild(el('div', 'purpose', app.purpose));
      if (app.hasLocalDatabase) {
        card.appendChild(el('div', 'db', 'local database: yes' + (app.database && (app.database.tech || app.database.name) ? ' (' + (app.database.tech || app.database.name) + ')' : '')));
      } else {
        card.appendChild(el('div', 'muted', 'local database: no'));
      }
      if (app.relationships && app.relationships.length) {
        var rels = el('div', 'rels');
        app.relationships.forEach(function (r) {
          rels.appendChild(el('div', 'muted', (r.type || 'rel') + ' → ' + (r.to || r.name || '')));
        });
        card.appendChild(rels);
      }

      var eps = el('div', 'endpoints');
      endpointLabel(app.status).forEach(function (line) {
        eps.appendChild(el('div', 'muted', line));
      });
      card.appendChild(eps);

      grid.appendChild(card);
    });

    renderArchitecture(system.networkArchitecture, system.apps);
  }

  var ROLE_COLORS = {
    'MAIN SERVER API': '#4aa3ff',
    'ADMIN WEBAPP': '#d2a8ff',
    'MOBILE CLIENT': '#3fb950',
    'PUBLIC WEBAPP': '#f0883e',
    'NATIVE DESKTOP CLIENT': '#79c0ff',
    UNKNOWN: '#8b97a7',
  };

  function safeNodeId(name) {
    var id = String(name || 'app').replace(/[^A-Za-z0-9_]/g, '_');
    return /^[A-Za-z]/.test(id) ? id : 'app_' + id;
  }

  function decodeMermaidLabel(s) {
    return String(s || '').replace(/<br\s*\/?>/gi, '\n');
  }

  function roleFromLabel(label) {
    var line = String(label || '').split('\n')[1] || '';
    var roles = Object.keys(ROLE_COLORS);
    for (var i = 0; i < roles.length; i++) {
      if (line.indexOf(roles[i]) !== -1) return roles[i];
    }
    return 'UNKNOWN';
  }

  /* Parse the mermaid flowchart written at detect/init. That source is the
     architecture diagram — this renderer must follow it, not invent a second model. */
  function parseCatalogMermaid(src) {
    var nodes = [];
    var edges = [];
    var seen = {};
    String(src || '').split(/\r?\n/).forEach(function (raw) {
      var line = raw.trim();
      if (!line || /^flowchart\b/i.test(line)) return;
      var m = line.match(/^([A-Za-z0-9_]+)\s*-->\s*\|"([^"]*)"\|\s*([A-Za-z0-9_]+)$/);
      if (m) {
        edges.push({ from: m[1], to: m[3], label: m[2], kind: 'request' });
        return;
      }
      m = line.match(/^([A-Za-z0-9_]+)\s*-->\s*([A-Za-z0-9_]+)$/);
      if (m) {
        edges.push({ from: m[1], to: m[2], label: '', kind: 'request' });
        return;
      }
      m = line.match(/^([A-Za-z0-9_]+)\s*---\s*([A-Za-z0-9_]+)$/);
      if (m) {
        edges.push({ from: m[1], to: m[2], label: '', kind: 'local-db' });
        return;
      }
      m = line.match(/^([A-Za-z0-9_]+)\[\("([^"]*)"\)\]$/);
      if (m) {
        seen[m[1]] = { id: m[1], label: decodeMermaidLabel(m[2]), kind: 'database' };
        return;
      }
      m = line.match(/^([A-Za-z0-9_]+)\["([^"]*)"\]$/);
      if (m) {
        seen[m[1]] = { id: m[1], label: decodeMermaidLabel(m[2]), kind: 'app' };
      }
    });
    Object.keys(seen).forEach(function (id) { nodes.push(seen[id]); });
    edges.forEach(function (e) {
      if (!seen[e.from]) {
        seen[e.from] = { id: e.from, label: e.from, kind: 'app' };
        nodes.push(seen[e.from]);
      }
      if (!seen[e.to]) {
        seen[e.to] = { id: e.to, label: e.to, kind: 'app' };
        nodes.push(seen[e.to]);
      }
    });
    return { nodes: nodes, edges: edges };
  }

  function graphFromCatalog(net, apps) {
    if (net && net.mermaid) {
      var parsed = parseCatalogMermaid(net.mermaid);
      if (parsed.nodes.length) {
        (apps || []).forEach(function (a) {
          var id = safeNodeId(a.name);
          parsed.nodes.forEach(function (n) {
            if (n.id === id && n.kind === 'app') {
              n.role = a.stackAppRole || roleFromLabel(n.label);
              n.name = a.name;
            }
          });
        });
        parsed.nodes.forEach(function (n) {
          if (!n.role && n.kind === 'app') n.role = roleFromLabel(n.label);
        });
        return parsed;
      }
    }
    var nodes = [];
    var edges = [];
    var idOf = {};
    (apps || []).forEach(function (a) {
      if (a.kind === 'database') return;
      var id = safeNodeId(a.name);
      idOf[a.id || (a.role + ':' + a.name)] = id;
      var role = a.stackAppRole || 'UNKNOWN';
      nodes.push({
        id: id,
        name: a.name,
        role: role,
        kind: 'app',
        label: a.name + '\n' + role + (a.hasLocalDatabase ? ' · local DB' : ''),
      });
    });
    (net && net.exampleRequests ? net.exampleRequests : []).forEach(function (r) {
      var from = idOf[r.from] || safeNodeId((r.from || '').split(':').pop());
      var to = idOf[r.to] || safeNodeId((r.to || '').split(':').pop());
      edges.push({ from: from, to: to, label: ((r.method || '') + ' ' + (r.path || '')).trim(), kind: 'request' });
    });
    (apps || []).forEach(function (a) {
      if (!a.hasLocalDatabase) return;
      var id = safeNodeId(a.name);
      var dbId = id + '_db';
      var tech = (a.database && (a.database.tech || a.database.name)) || 'database';
      nodes.push({ id: dbId, kind: 'database', label: a.name + '-db\n' + tech });
      edges.push({ from: id, to: dbId, label: '', kind: 'local-db' });
    });
    return { nodes: nodes, edges: edges };
  }

  function layoutGraph(graph) {
    var nodes = graph.nodes;
    var edges = graph.edges;
    var isTarget = {};
    var isSource = {};
    edges.forEach(function (e) {
      if (e.kind !== 'request') return;
      isSource[e.from] = true;
      isTarget[e.to] = true;
    });
    var layers = [[], [], []];
    nodes.forEach(function (n) {
      if (n.kind === 'database') layers[2].push(n);
      else if (isSource[n.id] && !isTarget[n.id]) layers[0].push(n);
      else if (isTarget[n.id]) layers[1].push(n);
      else layers[0].push(n);
    });
    var BOX_W = 220;
    var BOX_H = 76;
    var DB_W = 156;
    var DB_H = 60;
    var GAP_X = 210;
    var GAP_Y = 48;
    var PAD = 48;
    var used = layers.filter(function (c) { return c.length; });
    var maxH = PAD;
    used.forEach(function (col, i) {
      var y = PAD;
      col.forEach(function (n) {
        n.w = n.kind === 'database' ? DB_W : BOX_W;
        n.h = n.kind === 'database' ? DB_H : BOX_H;
        n.x = PAD + i * (BOX_W + GAP_X);
        n.y = y;
        y += n.h + GAP_Y;
      });
      if (y > maxH) maxH = y;
    });
    return {
      nodes: nodes,
      edges: edges,
      width: PAD * 2 + Math.max(1, used.length) * BOX_W + Math.max(0, used.length - 1) * GAP_X,
      height: Math.max(maxH + PAD, 280),
    };
  }

  function svgEl(tag, attrs) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }

  function drawArchitectureSvg(laid) {
    var svg = svgEl('svg', {
      class: 'arch-svg',
      viewBox: '0 0 ' + laid.width + ' ' + laid.height,
      width: String(laid.width),
      height: String(laid.height),
      role: 'img',
      'aria-label': 'Tech stack architecture diagram',
    });
    svg.appendChild(svgEl('defs')).appendChild(svgEl('marker', {
      id: 'arch-arrow',
      viewBox: '0 0 10 10',
      refX: '9',
      refY: '5',
      markerWidth: '8',
      markerHeight: '8',
      orient: 'auto-start-reverse',
    })).appendChild(svgEl('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#4aa3ff' }));

    var byId = {};
    laid.nodes.forEach(function (n) { byId[n.id] = n; });

    function slotAlong(id, side, kind) {
      var group = laid.edges.filter(function (e) {
        if (e.kind !== kind) return false;
        return side === 'from' ? e.from === id : e.to === id;
      });
      return function (edge) {
        var i = group.indexOf(edge);
        var n = group.length;
        return (i + 1) / (n + 1);
      };
    }

    laid.edges.forEach(function (e) {
      var a = byId[e.from];
      var b = byId[e.to];
      if (!a || !b) return;
      var self = a.id === b.id;
      var y1 = a.y + a.h * slotAlong(a.id, 'from', e.kind)(e);
      var y2 = b.y + b.h * slotAlong(b.id, 'to', e.kind)(e);
      var x1 = a.x + a.w;
      var x2 = b.x;
      if (self) {
        var d = 'M ' + (a.x + a.w - 8) + ' ' + a.y + ' C ' + (a.x + a.w + 50) + ' ' + (a.y - 36)
          + ', ' + (a.x + a.w + 50) + ' ' + (a.y + a.h + 36) + ', ' + (a.x + a.w - 8) + ' ' + (a.y + a.h);
        svg.appendChild(svgEl('path', {
          d: d,
          fill: 'none',
          stroke: '#4aa3ff',
          'stroke-width': '1.6',
          'marker-end': 'url(#arch-arrow)',
        }));
      } else {
        svg.appendChild(svgEl('line', {
          x1: String(x1),
          y1: String(y1),
          x2: String(x2),
          y2: String(y2),
          stroke: e.kind === 'local-db' ? '#3fb950' : '#4aa3ff',
          'stroke-width': e.kind === 'local-db' ? '1.2' : '1.6',
          'stroke-dasharray': e.kind === 'local-db' ? '5 4' : '',
          'marker-end': e.kind === 'local-db' ? '' : 'url(#arch-arrow)',
        }));
      }
      if (e.label) {
        var lx = self ? a.x + a.w + 40 : x1 + 12;
        var ly = self ? a.y + a.h / 2 : y1 - 10;
        var halo = svgEl('text', {
          x: String(lx),
          y: String(ly),
          fill: 'none',
          stroke: '#0e1116',
          'stroke-width': '4',
          'font-size': '11',
          'text-anchor': self ? 'middle' : 'start',
        });
        halo.textContent = e.label;
        svg.appendChild(halo);
        var t = svgEl('text', {
          x: String(lx),
          y: String(ly),
          fill: '#d7dde5',
          'font-size': '11',
          'text-anchor': self ? 'middle' : 'start',
        });
        t.textContent = e.label;
        svg.appendChild(t);
      }
    });

    laid.nodes.forEach(function (n) {
      var g = svgEl('g');
      var color = n.kind === 'database' ? '#3fb950' : (ROLE_COLORS[n.role] || ROLE_COLORS.UNKNOWN);
      if (n.kind === 'database') {
        g.appendChild(svgEl('ellipse', {
          cx: String(n.x + n.w / 2),
          cy: String(n.y + 10),
          rx: String(n.w / 2),
          ry: '10',
          fill: '#161b22',
          stroke: color,
        }));
        g.appendChild(svgEl('rect', {
          x: String(n.x),
          y: String(n.y + 10),
          width: String(n.w),
          height: String(n.h - 20),
          fill: '#161b22',
          stroke: 'none',
        }));
        g.appendChild(svgEl('line', {
          x1: String(n.x), y1: String(n.y + 10),
          x2: String(n.x), y2: String(n.y + n.h - 10),
          stroke: color,
        }));
        g.appendChild(svgEl('line', {
          x1: String(n.x + n.w), y1: String(n.y + 10),
          x2: String(n.x + n.w), y2: String(n.y + n.h - 10),
          stroke: color,
        }));
        g.appendChild(svgEl('ellipse', {
          cx: String(n.x + n.w / 2),
          cy: String(n.y + n.h - 10),
          rx: String(n.w / 2),
          ry: '10',
          fill: '#161b22',
          stroke: color,
        }));
      } else {
        g.appendChild(svgEl('rect', {
          x: String(n.x),
          y: String(n.y),
          width: String(n.w),
          height: String(n.h),
          rx: '8',
          fill: '#1c232d',
          stroke: color,
          'stroke-width': '1.8',
        }));
      }
      var lines = String(n.label || n.name || n.id).split('\n');
      lines.forEach(function (line, i) {
        var t = svgEl('text', {
          x: String(n.x + n.w / 2),
          y: String(n.y + n.h / 2 + (i - (lines.length - 1) / 2) * 14),
          fill: i === 0 ? '#d7dde5' : '#8b97a7',
          'font-size': i === 0 ? '13' : '10',
          'font-weight': i === 0 ? '600' : '400',
          'text-anchor': 'middle',
          'dominant-baseline': 'middle',
        });
        t.textContent = line;
        g.appendChild(t);
      });
      svg.appendChild(g);
    });
    return svg;
  }

  function renderArchitecture(net, apps) {
    var box = document.getElementById('arch-canvas');
    if (!box) return;
    box.innerHTML = '';
    if (!net && !(apps && apps.length)) {
      box.appendChild(el('div', 'placeholder', 'No network architecture yet. Run otto detect . --write'));
      return;
    }
    if (net && net.summary) box.appendChild(el('p', 'arch-summary', net.summary));

    var graph = graphFromCatalog(net || {}, apps || []);
    if (!graph.nodes.length) {
      box.appendChild(el('div', 'placeholder', 'No applications in the cataloged architecture yet.'));
      return;
    }
    box.appendChild(drawArchitectureSvg(layoutGraph(graph)));

    var legend = el('div', 'arch-legend');
    Object.keys(ROLE_COLORS).forEach(function (role) {
      var s = el('span');
      var sw = el('i', 'swatch');
      sw.style.background = ROLE_COLORS[role];
      s.appendChild(sw);
      s.appendChild(document.createTextNode(role));
      legend.appendChild(s);
    });
    var dbLeg = el('span');
    var dbSw = el('i', 'swatch');
    dbSw.style.background = '#3fb950';
    dbLeg.appendChild(dbSw);
    dbLeg.appendChild(document.createTextNode('local database (dashed)'));
    legend.appendChild(dbLeg);
    box.appendChild(legend);

    var reqs = (net && net.exampleRequests) || [];
    if (reqs.length) {
      reqs.forEach(function (r) {
        if (r.example) box.appendChild(el('pre', 'arch-example', r.example));
      });
    }
    if (net && net.mermaid) {
      var mer = el('pre', 'arch-mermaid', net.mermaid);
      mer.setAttribute('title', 'Mermaid source from otto.config.json networkArchitecture');
      box.appendChild(mer);
    }
  }

  function setTab(name) {
    document.querySelectorAll('.tab').forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('main.view').forEach(function (v) {
      v.hidden = v.getAttribute('data-view') !== name;
    });
    if (name === 'figma') fetchDesign();
  }

  function fetchSystem() {
    return fetch('/api/system').then(function (r) { return r.json(); }).then(renderSystem).catch(function () {});
  }

  function fetchStatus() {
    return fetch('/api/status').then(function (r) { return r.json(); }).then(function (data) {
      statusById = {};
      (data.statuses || []).forEach(function (s) { statusById[s.id] = s; });
      var t = document.getElementById('status-time');
      if (t) t.textContent = '· updated ' + new Date(data.at).toLocaleTimeString();
      if (systemCache) renderSystem(systemCache);
    }).catch(function () {});
  }

  /* ---- logs (SSE) ---- */
  var logsEl = document.getElementById('logs');
  var errorsOnly = document.getElementById('errors-only');
  var firstLog = true;

  function addLog(ev) {
    if (errorsOnly.checked && ev.level !== 'error') return;
    if (firstLog) { logsEl.innerHTML = ''; firstLog = false; }
    var line = el('div', 'log-line' + (ev.level === 'error' ? ' error' : ''));
    line.appendChild(el('span', 'ts', (ev.ts || '').replace('T', ' ').replace('Z', '')));
    line.appendChild(el('span', 'type', ev.type || 'event'));
    line.appendChild(el('span', 'msg', ev.message || ''));
    logsEl.appendChild(line);
    // Auto-scroll if near the bottom.
    logsEl.scrollTop = logsEl.scrollHeight;
    // Cap DOM nodes.
    while (logsEl.childNodes.length > 500) logsEl.removeChild(logsEl.firstChild);
  }

  function connectLogs() {
    var conn = document.getElementById('conn-state');
    try {
      var es = new EventSource('/api/logs');
      es.onopen = function () { conn.textContent = 'live'; conn.className = 'ok'; };
      es.onmessage = function (e) {
        try { addLog(JSON.parse(e.data)); } catch (err) { /* skip */ }
      };
      es.onerror = function () {
        conn.textContent = 'reconnecting…'; conn.className = 'bad';
        // EventSource auto-reconnects.
      };
    } catch (e) {
      conn.textContent = 'SSE unavailable'; conn.className = 'bad';
    }
  }

  /* ---- transactions (placeholder) ---- */
  function fetchTransactions() {
    fetch('/api/transactions').then(function (r) { return r.json(); }).then(function (data) {
      var box = document.getElementById('transactions');
      if (data.transactions && data.transactions.length) {
        box.innerHTML = '';
        data.transactions.forEach(function (tx) {
          box.appendChild(el('div', 'log-line', JSON.stringify(tx)));
        });
      }
      // else keep the placeholder skeleton
    }).catch(function () {});
  }

  function renderDesign(data) {
    var status = document.getElementById('figma-status');
    var token = data.tokenPresent ? (data.tokenMask || 'saved') : 'missing';
    var cloud = data.cloud && data.cloud.url ? data.cloud.url : 'no file URL';
    var test = data.lastTest
      ? ('token ' + data.lastTest.token + (data.lastTest.file ? ', file ' + data.lastTest.file : '') + (data.lastTest.message ? ' — ' + data.lastTest.message : ''))
      : 'not tested';
    var extracted = data.extractedAt ? data.extractedAt : 'none';
    status.textContent = 'Token: ' + token + ' · Cloud: ' + cloud + ' · Last test: ' + test + ' · Last extract: ' + extracted;
    var urlInput = document.getElementById('figma-url');
    if (data.cloud && data.cloud.url && document.activeElement !== urlInput) urlInput.value = data.cloud.url;
    var nameInput = document.getElementById('figma-local-name');
    var pathInput = document.getElementById('figma-local-path');
    if (data.local && document.activeElement !== nameInput) nameInput.value = data.local.name || '';
    if (data.local && document.activeElement !== pathInput) pathInput.value = data.local.path || '';
    if (data.note) document.getElementById('figma-note').textContent = data.note;

    var files = document.getElementById('figma-files');
    files.innerHTML = '';
    files.appendChild(el('div', null, 'Plugin: ' + (data.pluginInstalled ? 'installed at ' + data.pluginPath : 'not installed (otto install copies it)')));
    if (data.local && data.local.path) {
      files.appendChild(el('div', null, 'Local path ' + (data.local.exists ? 'exists' : 'not found') + ': ' + data.local.path));
    }
    function list(title, rows) {
      files.appendChild(el('div', null, title));
      if (!rows || !rows.length) {
        files.appendChild(el('div', null, '  (none)'));
        return;
      }
      var ul = el('ul', 'file-list');
      rows.forEach(function (row) { ul.appendChild(el('li', null, row.path)); });
      files.appendChild(ul);
    }
    list('imports-from-figma', data.imports);
    list('exports-to-figma', data.exports);

    var support = document.getElementById('figma-support');
    support.innerHTML = '';
    (data.support || []).forEach(function (row) {
      var line = el('div', 'support-row');
      line.textContent = row.role + ': ' + row.tier + (row.id ? ' (' + row.id + ')' : '')
        + ' · design→code ' + row.designToCode
        + ' · code→design ' + row.codeToDesign
        + (row.note ? ' · ' + row.note : '');
      support.appendChild(line);
    });
  }

  function fetchDesign() {
    return fetch('/api/design').then(function (r) { return r.json(); }).then(renderDesign).catch(function (err) {
      var status = document.getElementById('figma-status');
      if (status) status.textContent = 'Could not load design link: ' + err.message;
    });
  }

  function postDesign(path, body) {
    return fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (data.error) throw new Error(data.error);
      if (data.status) renderDesign(data.status);
      var token = document.getElementById('figma-token');
      if (token) token.value = '';
      return data;
    });
  }

  document.getElementById('figma-cloud').addEventListener('submit', function (ev) {
    ev.preventDefault();
    postDesign('/api/design/cloud', {
      token: document.getElementById('figma-token').value,
      url: document.getElementById('figma-url').value,
    }).catch(function (err) {
      document.getElementById('figma-status').textContent = err.message;
    });
  });
  document.getElementById('figma-test').addEventListener('click', function () {
    postDesign('/api/design/test', {
      token: document.getElementById('figma-token').value,
      url: document.getElementById('figma-url').value,
    }).catch(function (err) {
      document.getElementById('figma-status').textContent = err.message;
    });
  });
  document.getElementById('figma-local').addEventListener('submit', function (ev) {
    ev.preventDefault();
    postDesign('/api/design/local', {
      name: document.getElementById('figma-local-name').value,
      path: document.getElementById('figma-local-path').value,
    }).catch(function (err) {
      document.getElementById('figma-status').textContent = err.message;
    });
  });

  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { setTab(t.getAttribute('data-tab')); });
  });

  document.getElementById('refresh').addEventListener('click', function () {
    fetchSystem().then(fetchStatus);
  });
  errorsOnly.addEventListener('change', function () {
    firstLog = true; logsEl.innerHTML = '<div class="placeholder">filtering…</div>';
    // Reconnect to replay history through the new filter.
    connectLogs();
  });

  // Boot
  fetchSystem().then(fetchStatus);
  connectLogs();
  fetchTransactions();
  setInterval(fetchStatus, 5000);
})();
