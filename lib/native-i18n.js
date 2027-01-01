'use strict';

const locales = {
  en: require('../src/locales/en.json'),
  tr: require('../src/locales/tr.json'),
  zh: require('../src/locales/zh.json'),
  'pt-BR': require('../src/locales/pt-BR.json'),
};

function nativeText(key, language) {
  const base = String(language).toLowerCase().split(/[-_]/)[0];
  const locale = locales[base === 'pt' ? 'pt-BR' : base];
  const lookup = data => key.split('.').reduce((value, part) => value?.[part], data);
  return lookup(locale) || lookup(locales.en) || key;
}

module.exports = { nativeText };
