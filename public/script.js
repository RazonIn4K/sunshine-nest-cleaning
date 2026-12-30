const body = document.body;
const toggle = document.querySelector('[data-language-toggle]');
const preferredLanguage = document.getElementById('language');
let preferredLanguageChosen = false;

if (preferredLanguage) {
  // Once a visitor picks a contact language, it is theirs, not the page's.
  preferredLanguage.addEventListener('change', () => {
    preferredLanguageChosen = true;
  });
}

function setLanguage(lang, { remember = true, syncPreference = true } = {}) {
  body.dataset.lang = lang;
  document.documentElement.lang = lang === 'es' ? 'es' : 'en';
  if (remember) {
    try {
      localStorage.setItem('sunshineNestLanguage', lang);
    } catch {
      // Storage may be disabled; language switching still works on this page.
    }
  }
  if (toggle) {
    toggle.setAttribute('aria-pressed', lang === 'es' ? 'true' : 'false');
    toggle.setAttribute('aria-label', lang === 'es' ? 'English: cambiar a inglés' : 'Español: switch to Spanish');
    toggle.innerHTML = lang === 'es'
      ? '<span lang="en">English</span>'
      : '<span lang="es">Español</span>';
  }
  // Keep visible text and accessible landmark names in the selected language.
  for (const element of document.querySelectorAll('[data-label-en][data-label-es]')) {
    element.setAttribute('aria-label', lang === 'es' ? element.dataset.labelEs : element.dataset.labelEn);
  }
  for (const option of document.querySelectorAll('option[data-text-en][data-text-es]')) {
    option.textContent = lang === 'es' ? option.dataset.textEs : option.dataset.textEn;
  }
  if (syncPreference && preferredLanguage && !preferredLanguageChosen) {
    preferredLanguage.value = lang === 'es' ? 'Español' : 'English';
  }
}

let savedLanguage;
try {
  savedLanguage = localStorage.getItem('sunshineNestLanguage');
} catch {
  // Continue with the default language if the browser denies storage access.
}
if (savedLanguage === 'es' || savedLanguage === 'en') {
  setLanguage(savedLanguage);
} else {
  // Localize the default display without writing storage or overwriting restored input.
  setLanguage('en', { remember: false, syncPreference: false });
}

if (toggle) {
  toggle.addEventListener('click', () => {
    const next = body.dataset.lang === 'es' ? 'en' : 'es';
    setLanguage(next);
  });
  // Only hide the working HTML fallback once the JS control is ready.
  document.documentElement.dataset.languageReady = 'true';
}

// Allow native fragment navigation (focus, URL and browser history) while
// accounting for the sticky header's actual height as navigation wraps.
const header = document.querySelector('.site-header');
if (header) {
  const updateHeaderOffset = () => {
    const root = document.documentElement;
    root.style.setProperty('--sticky-header-height', header.offsetHeight + 'px');
    // Keep a usable reading area when enlarged text or a short viewport makes
    // the header unusually tall. The header stays in normal document flow then.
    root.dataset.headerTall = String(header.offsetHeight > window.innerHeight * 0.4);
  };
  updateHeaderOffset();
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(updateHeaderOffset).observe(header);
  }
  window.addEventListener('resize', updateHeaderOffset);
}

// The date picker uses a local calendar day, whereas toISOString() uses UTC.
const preferredDate = document.getElementById('preferred-date');
if (preferredDate) {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  preferredDate.min = today.getFullYear() + '-' + month + '-' + day;
}
