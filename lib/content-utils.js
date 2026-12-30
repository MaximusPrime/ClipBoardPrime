'use strict';

// Use an inert template in Chromium and the HTML5 parser in Node.
// Walk both trees identically so preview, notes and plain paste agree.
function htmlToPlainText(value) {
  const html = String(value || '');
  let root;
  if (typeof document === 'undefined') {
    root = require('parse5').parseFragment(html);
  } else {
    const template = document.createElement('template');
    template.innerHTML = html;
    root = template.content;
  }
  const lists = [];
  const blocks = new Set('address article aside blockquote dd div dl dt figcaption figure footer header h1 h2 h3 h4 h5 h6 hr main nav p pre section tr ul ol li'.split(' '));
  const skip = new Set(['script', 'style', 'template', 'noscript', 'title', 'head']);
  const attr = (node, key) => node.getAttribute
    ? node.getAttribute(key)
    : node.attrs?.find(a => a.name === key)?.value;
  let output = '';
  let space = false;
  let marker = '';
  function line() {
    space = false;
    if (output && !output.endsWith('\n') && !output.endsWith('\t')) output += '\n';
  }
  function visit(node, pre = false) {
    const tag = node.tagName?.toLowerCase();
    if (node.nodeName === '#text') {
      const raw = (node.nodeValue ?? node.value).replace(/\u00a0/g, ' ');
      const text = pre ? raw : raw.replace(/\s+/g, ' ').trim();
      if (text) {
        if (!pre && (space || /^\s/.test(raw)) && /\S$/.test(output)) output += ' ';
        output += marker + text;
        marker = '';
        space = !pre && /\s$/.test(raw);
      } else if (raw) space = true;
      return;
    }
    if (skip.has(tag) || attr(node, 'hidden') != null) return;
    if (tag === 'br') {
      output += '\n';
      space = false;
      return;
    }
    if (blocks.has(tag)) line();
    if (tag === 'ul' || tag === 'ol') {
      lists.push({ ordered: tag === 'ol', next: parseInt(attr(node, 'start') ?? '1', 10) || 0 });
    }
    if (tag === 'li') {
      const list = lists.at(-1);
      const number = parseInt(attr(node, 'value'), 10);
      if (list && Number.isFinite(number)) list.next = number;
      marker = '  '.repeat(Math.max(0, lists.length - 1)) + (list?.ordered ? list.next++ + '. ' : '• ');
    }
    const preserve = pre || tag === 'pre' || /white-space\s*:\s*pre/i.test(attr(node, 'style') || '');
    let cells = 0;
    for (const child of node.childNodes || []) {
      if (/^(td|th)$/i.test(child.tagName) && cells++) {
        if (output.endsWith('\n')) output = output.slice(0, -1);
        output += '\t';
      }
      visit(child, preserve);
    }
    if (tag === 'ul' || tag === 'ol') lists.pop();
    if (tag === 'li') marker = '';
    if (blocks.has(tag)) line();
  }
  visit(root);
  return output.replace(/^\n+/, '').trimEnd();
}

function areFormatsEqual(first, second) {
  if (!Array.isArray(first) || !Array.isArray(second) || first.length !== second.length) {
    return false;
  }
  const sortedFirst = [...first].sort();
  const sortedSecond = [...second].sort();
  return sortedFirst.every((value, index) => value === sortedSecond[index]);
}

if (typeof module !== 'undefined') module.exports = { htmlToPlainText, areFormatsEqual };
else window.ContentUtils = { htmlToPlainText };
