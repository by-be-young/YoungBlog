/*
 * YoungBlog 例题块 (yb-task-blocks)
 * 把 [task] / [question] / [options] / [answer] / [analysis] 渲染成阅读视图卡片。
 * 只读渲染，不修改笔记源文件；结束标记沿用博客端的 [\task] 写法。
 */

let PluginBase = class {};
if (typeof require === 'function') {
    try { PluginBase = require('obsidian').Plugin; } catch (e) { /* 浏览器测试环境 */ }
}

const MARKER_RE = /\[(\\)?(task|question|options|answer|analysis)\]/g;
const OPEN_TASK_RE = /\[task\]/;
const CLOSE_TASK_RE = /\[\\task\]/;

function textOf(nodes) {
    let out = '';
    for (const n of nodes || []) {
        if (n.t === 'text') out += n.v;
        else if (n.v) out += n.v.textContent || '';
    }
    return out;
}

function pushNode(node, out) {
    if (!node) return;
    if (node.nodeType === 3) { out.push({ t: 'text', v: node.nodeValue || '' }); return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName;
    if (tag === 'BR') { out.push({ t: 'text', v: '\n' }); return; }
    if (tag === 'P' || tag === 'DIV') {
        node.childNodes.forEach(child => pushNode(child, out));
        out.push({ t: 'text', v: '\n' });
        return;
    }
    out.push({ t: 'node', v: node.cloneNode(true) });
}

function flattenGroup(group) {
    const out = [];
    group.forEach((block, i) => {
        if (i > 0) out.push({ t: 'text', v: '\n' });
        block.childNodes.forEach(node => pushNode(node, out));
    });
    return out;
}

function parseTokens(tokens) {
    const root = { type: 'root', children: [] };
    const stack = [root];
    let current = root;
    for (const tok of tokens) {
        if (tok.t === 'node') { current.children.push(tok); continue; }
        const text = tok.v;
        let last = 0;
        MARKER_RE.lastIndex = 0;
        let m;
        while ((m = MARKER_RE.exec(text)) !== null) {
            if (m.index > last) current.children.push({ t: 'text', v: text.slice(last, m.index) });
            const closing = m[1] === '\\';
            const name = m[2];
            if (!closing) {
                const sec = { type: name, children: [] };
                current.children.push(sec);
                stack.push(sec);
                current = sec;
            } else {
                for (let i = stack.length - 1; i > 0; i--) {
                    if (stack[i].type === name) {
                        stack.length = i;
                        current = stack[i - 1];
                        break;
                    }
                }
            }
            last = m.index + m[0].length;
        }
        if (last < text.length) current.children.push({ t: 'text', v: text.slice(last) });
    }
    return root;
}

function trimNodes(children) {
    const arr = (children || []).slice();
    while (arr.length) {
        const first = arr[0];
        if (first.t === 'text') {
            first.v = first.v.replace(/^[ \t\r\n]+/, '');
            if (first.v) break;
            arr.shift();
        } else break;
    }
    while (arr.length) {
        const last = arr[arr.length - 1];
        if (last.t === 'text') {
            last.v = last.v.replace(/[ \t\r\n]+$/, '');
            if (last.v) break;
            arr.pop();
        } else break;
    }
    return arr;
}

function nodesToFragment(children) {
    const frag = document.createDocumentFragment();
    for (const c of trimNodes(children)) {
        if (c.t === 'node') { frag.appendChild(c.v.cloneNode(true)); continue; }
        const parts = c.v.split('\n');
        parts.forEach((part, i) => {
            if (i) frag.appendChild(document.createElement('br'));
            if (part) frag.appendChild(document.createTextNode(part));
        });
    }
    return frag;
}

function splitLines(children) {
    const lines = [[]];
    for (const c of children || []) {
        if (c.t === 'text') {
            const parts = c.v.split('\n');
            parts.forEach((part, i) => {
                if (i) lines.push([]);
                if (part) lines[lines.length - 1].push({ t: 'text', v: part });
            });
        } else if (c.t === 'node' && c.v.tagName === 'BR') {
            lines.push([]);
        } else {
            lines[lines.length - 1].push(c);
        }
    }
    return lines.filter(line => textOf(line).trim());
}

function stripKeyPrefix(line) {
    const full = textOf(line);
    const m = full.match(/^([A-Ga-g])\s*[).、．:：\-]?\s*/);
    if (!m) return null;
    let remove = m[0].length;
    const out = [];
    for (const c of line) {
        if (remove <= 0) { out.push(c); continue; }
        if (c.t !== 'text') { out.push(c); continue; }
        if (c.v.length <= remove) { remove -= c.v.length; continue; }
        out.push({ t: 'text', v: c.v.slice(remove) });
        remove = 0;
    }
    return { key: m[1].toUpperCase(), nodes: out };
}

function parseOptions(section) {
    const lines = splitLines(section.children);
    const items = [];
    let auto = 0;
    for (const line of lines) {
        const stripped = stripKeyPrefix(line);
        const key = stripped ? stripped.key : String.fromCharCode(65 + auto);
        const nodes = trimNodes(stripped ? stripped.nodes : line);
        auto++;
        if (!textOf(nodes).trim() && !nodes.some(c => c.t === 'node')) continue;
        items.push({ key, nodes });
    }
    return items;
}

function extractAnswerKeys(text) {
    const raw = String(text || '').replace(/\s+/g, ' ').trim();
    if (!raw) return null;
    let m = raw.match(/^(?:答案|结论|Answer)\s*[:：]?\s*([A-G](?:\s*[,，、;；]?\s*[A-G])*)$/i);
    if (!m) m = raw.match(/^([A-G](?:\s*[,，、;；]?\s*[A-G])*)$/i);
    if (!m) return null;
    const keys = m[1].toUpperCase().replace(/[^A-G]/g, '').split('').filter(Boolean);
    return keys.length ? keys : null;
}

function isBlankSection(sec) {
    if (!sec || !sec.children) return true;
    return !textOf(sec.children).trim() && !sec.children.some(c => c.t === 'node');
}

function isBlankEntry(entry) {
    if (!entry) return true;
    if (entry.children) return isBlankSection(entry);
    if (entry.t === 'text') return !String(entry.v || '').trim();
    return false;
}

function renderQuestion(sec) {
    const el = document.createElement('div');
    el.className = 'yb-question';
    el.appendChild(nodesToFragment(sec.children));
    return el;
}

function renderOptions(items) {
    const wrap = document.createElement('div');
    wrap.className = 'yb-options';
    wrap.dataset.count = String(items.length);
    for (const item of items) {
        const opt = document.createElement('div');
        opt.className = 'yb-option';
        const key = document.createElement('span');
        key.className = 'yb-option-key';
        key.textContent = item.key;
        const txt = document.createElement('div');
        txt.className = 'yb-option-text';
        txt.appendChild(nodesToFragment(item.nodes));
        opt.append(key, txt);
        wrap.appendChild(opt);
    }
    return wrap;
}

function renderAnswer(answerSec, analysisSec) {
    const wrap = document.createElement('div');
    wrap.className = 'yb-answer';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'yb-answer-toggle';
    btn.setAttribute('aria-expanded', 'false');
    const defaultLabel = answerSec ? '查看答案' : '查看解析';
    btn.dataset.label = defaultLabel;
    const label = document.createElement('span');
    label.className = 'yb-toggle-label';
    label.textContent = defaultLabel;
    const icon = document.createElement('span');
    icon.className = 'yb-toggle-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '▾';
    btn.append(label, icon);

    const content = document.createElement('div');
    content.className = 'yb-answer-content';
    content.hidden = true;

    if (answerSec) {
        const keys = extractAnswerKeys(textOf(answerSec.children));
        const head = document.createElement('div');
        head.className = 'yb-answer-head';
        const hlabel = document.createElement('span');
        hlabel.className = 'yb-answer-label';
        hlabel.textContent = '答案';
        head.appendChild(hlabel);
        if (keys) {
            const keyEl = document.createElement('span');
            keyEl.className = 'yb-answer-key';
            keyEl.textContent = keys.join(', ');
            head.appendChild(keyEl);
        }
        content.appendChild(head);
        if (!keys) {
            const body = document.createElement('div');
            body.className = 'yb-answer-body';
            body.appendChild(nodesToFragment(answerSec.children));
            content.appendChild(body);
        }
    }

    if (analysisSec) {
        const analysis = document.createElement('div');
        analysis.className = 'yb-analysis';
        const alabel = document.createElement('div');
        alabel.className = 'yb-analysis-label';
        alabel.textContent = '解析';
        analysis.appendChild(alabel);
        const abody = document.createElement('div');
        abody.className = 'yb-analysis-body';
        abody.appendChild(nodesToFragment(analysisSec.children));
        analysis.appendChild(abody);
        content.appendChild(analysis);
    }

    btn.addEventListener('click', (e) => {
        e.preventDefault();
        const open = content.hasAttribute('hidden');
        if (open) content.removeAttribute('hidden');
        else content.setAttribute('hidden', '');
        btn.setAttribute('aria-expanded', String(open));
        btn.classList.toggle('is-open', open);
        const lbl = btn.querySelector('.yb-toggle-label');
        if (lbl) lbl.textContent = open ? (btn.dataset.label || '查看答案').replace('查看', '收起') : (btn.dataset.label || '查看答案');
    });

    wrap.append(btn, content);
    return wrap;
}

function restoreBlanks(root) {
    root.querySelectorAll('strong').forEach((s) => {
        const raw = s.textContent || '';
        if (!raw.trim()) return;
        if (!/^\s/.test(raw) && !/\s$/.test(raw)) return;
        const before = document.createElement('span');
        before.className = 'yb-blank';
        const after = document.createElement('span');
        after.className = 'yb-blank';
        s.replaceWith(before, document.createTextNode(raw), after);
    });
}

function blankifyText(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            const p = node.parentElement;
            if (!p) return NodeFilter.FILTER_REJECT;
            if (p.closest('code, pre, a, .math, mjx-container, .yb-blank')) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        }
    });
    const targets = [];
    while (walker.nextNode()) {
        if (/_{2,}/.test(walker.currentNode.nodeValue || '')) targets.push(walker.currentNode);
    }
    for (const node of targets) {
        const frag = document.createDocumentFragment();
        const parts = String(node.nodeValue).split(/(_{2,})/);
        for (const part of parts) {
            if (!part) continue;
            if (/^_{2,}$/.test(part)) {
                const s = document.createElement('span');
                s.className = 'yb-blank';
                frag.appendChild(s);
            } else {
                frag.appendChild(document.createTextNode(part));
            }
        }
        node.replaceWith(frag);
    }
}

function renderTaskGroup(group, view) {
    const parsed = parseTokens(flattenGroup(group));
    const taskSec = parsed.children.find(c => c.type === 'task');
    if (!taskSec) return;

    const el = document.createElement('div');
    el.className = 'yb-task';
    el.dataset.ybTask = '1';

    const head = document.createElement('div');
    head.className = 'yb-task-head';
    const tag = document.createElement('span');
    tag.className = 'yb-task-tag';
    tag.textContent = '例题';
    head.append(tag);

    const body = document.createElement('div');
    body.className = 'yb-task-body';

    let hasOptions = false;
    const children = taskSec.children.filter(c => !(c.t === 'text' && !String(c.v || '').trim()));
    let i = 0;
    while (i < children.length) {
        const c = children[i];
        if (c.type === 'question') {
            body.appendChild(renderQuestion(c));
            i++;
            continue;
        }
        if (c.type === 'options') {
            const items = [];
            while (i < children.length && children[i].type === 'options') {
                items.push(...parseOptions(children[i]));
                i++;
            }
            if (items.length) { body.appendChild(renderOptions(items)); hasOptions = true; }
            continue;
        }
        if (c.type === 'answer') {
            let analysis = null;
            let j = i + 1;
            while (j < children.length && children[j].type !== 'analysis' && isBlankEntry(children[j])) j++;
            if (j < children.length && children[j].type === 'analysis') { analysis = children[j]; i = j; }
            body.appendChild(renderAnswer(c, analysis));
            i++;
            continue;
        }
        if (c.type === 'analysis') {
            body.appendChild(renderAnswer(null, c));
            i++;
            continue;
        }
        i++;
    }

    const answerSec = taskSec.children.find(c => c.type === 'answer');
    const keys = answerSec ? extractAnswerKeys(textOf(answerSec.children)) : null;
    const typeLabel = hasOptions ? (keys && keys.length > 1 ? '多选' : '单选') : '简答';
    const type = document.createElement('span');
    type.className = 'yb-task-type';
    type.textContent = typeLabel;
    head.appendChild(type);

    el.append(head, body);
    restoreBlanks(el);
    blankifyText(el);
    group[0].parentNode.insertBefore(el, group[0]);
    group.forEach(g => g.remove());
}

function blockOf(p) {
    let el = p;
    while (el.parentElement && !el.parentElement.classList.contains('markdown-preview-sizer') && !el.parentElement.classList.contains('markdown-preview-section')) {
        el = el.parentElement;
    }
    return el;
}

function scan(root) {
    const view = root.closest('.markdown-preview-view') || root;
    if (!view) return;
    const ps = Array.from(view.querySelectorAll('p'));
    for (const p of ps) {
        if (!p.isConnected) continue;
        const block = blockOf(p);
        if (!block || !block.isConnected) continue;
        if (block.closest('pre, code, .yb-task')) continue;
        if (block.closest('li')) continue;
        if (!OPEN_TASK_RE.test(block.textContent)) continue;
        const group = [block];
        let closed = CLOSE_TASK_RE.test(block.textContent);
        let cur = block.nextElementSibling;
        while (!closed && cur) {
            if (cur.matches('pre, code')) break;
            group.push(cur);
            if (CLOSE_TASK_RE.test(cur.textContent)) { closed = true; break; }
            cur = cur.nextElementSibling;
        }
        if (!closed) continue;
        try { renderTaskGroup(group, view); } catch (e) { if (typeof window !== 'undefined') window.__ybErr = String(e && e.stack || e); console.error('[yb-task]', e); }
    }
}

function renderTaskBlocks(root) {
    scan(root);
}

class YBTaskBlocks extends PluginBase {
    onload() {
        const scheduleView = (view) => {
            if (!view || view.__ybTimer) return;
            view.__ybTimer = setTimeout(() => {
                view.__ybTimer = null;
                if (view.isConnected) renderTaskBlocks(view);
            }, 80);
        };

        this.registerMarkdownPostProcessor((el) => {
            const view = el.closest('.markdown-preview-view') || el;
            if (!view) return;
            if (!view.__ybObserved) {
                view.__ybObserved = true;
                const mo = new MutationObserver(() => scheduleView(view));
                mo.observe(view, { childList: true, subtree: true });
                this.register(() => mo.disconnect());
            }
            scheduleView(view);
        });

        this.registerDomEvent(document, 'scroll', () => {
            document.querySelectorAll('.markdown-preview-view').forEach(scheduleView);
        }, true);
    }
}

if (typeof module !== 'undefined' && module.exports) module.exports = YBTaskBlocks;
if (typeof window !== 'undefined') window.__ybRenderTaskBlocks = renderTaskBlocks;
