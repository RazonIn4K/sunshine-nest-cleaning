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

function setLanguage(lang) {
  body.dataset.lang = lang;
  document.documentElement.lang = lang === 'es' ? 'es' : 'en';
  try {
    localStorage.setItem('sunshineNestLanguage', lang);
  } catch {
    // Storage may be disabled; language switching still works on this page.
  }
  if (toggle) {
    toggle.setAttribute('aria-pressed', lang === 'es' ? 'true' : 'false');
    toggle.setAttribute('aria-label', lang === 'es' ? 'Cambiar a inglés' : 'Switch to Spanish');
    toggle.innerHTML = lang === 'es'
      ? '<span lang="en">English</span>'
      : '<span lang="es">Español</span>';
  }
  if (preferredLanguage && !preferredLanguageChosen) {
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
    document.documentElement.style.setProperty('--sticky-header-height', header.offsetHeight + 'px');
  };
  updateHeaderOffset();
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(updateHeaderOffset).observe(header);
  } else {
    window.addEventListener('resize', updateHeaderOffset);
  }
}

// The date picker uses a local calendar day, whereas toISOString() uses UTC.
const preferredDate = document.getElementById('preferred-date');
if (preferredDate) {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  preferredDate.min = today.getFullYear() + '-' + month + '-' + day;
}
