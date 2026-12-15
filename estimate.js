(() => {
  'use strict';

  const campaignKey = 'ghs:campaign:v1';
  const allowedTags = [
    'utm_id', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
    'utm_source_platform', 'utm_creative_format', 'utm_marketing_tactic', 'fbclid', 'gclid'
  ];

  function readTags(query) {
    const params = new URLSearchParams(query);
    const tags = {};
    for (const key of allowedTags) {
      const value = params.get(key)?.trim();
      if (value && value.length <= 512 && !/[\u0000-\u001f]/.test(value)) tags[key] = value;
    }
    return tags;
  }

  // An existing opt-in lasts only for this tab. Attribution never enters the message or events.
  function attribution(search, storage) {
    let tags = readTags(search);
    let allowed = false;
    try {
      const saved = JSON.parse(storage.getItem(campaignKey));
      if (saved?.consent === true && typeof saved.query === 'string') {
        allowed = true;
        if (!Object.keys(tags).length) tags = readTags(saved.query);
      }
    } catch { /* Storage may be unavailable in private browsers or on file URLs. */ }

    function remember(yes) {
      allowed = false;
      if (!storage) return false;
      try {
        if (yes) {
          storage.setItem(campaignKey, JSON.stringify({
            consent: true, query: new URLSearchParams(tags).toString()
          }));
        } else {
          storage.removeItem(campaignKey);
        }
        allowed = yes;
        return true;
      } catch {
        return false;
      }
    }
    if (allowed && Object.keys(tags).length) remember(true);
    return { tags, remember, get allowed() { return allowed; } };
  }

  function messengerLink(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.port || url.username || url.password) return '';
      const direct = /^(www\.)?facebook\.com$/.test(url.hostname) &&
        /^\/messages\/t\/[A-Za-z0-9._-]+\/?$/.test(url.pathname);
      const short = url.hostname === 'm.me' && /^\/[A-Za-z0-9._-]+\/?$/.test(url.pathname);
      return direct || short ? url.origin + url.pathname : '';
    } catch { return ''; }
  }

  function phoneDigits(raw) {
    // Accept a North American number with optional country code and common separators.
    const compact = raw.trim().replace(/[\s.\u2010-\u2013-]/g, '');
    const parts = compact.match(/^(?:\+?1)?(?:\(([2-9]\d{2})\)|([2-9]\d{2}))([2-9]\d{2})(\d{4})$/);
    return parts ? '(' + (parts[1] || parts[2]) + ') ' + parts[3] + '-' + parts[4] : '';
  }

  function validName(value) {
    const name = value.trim();
    return name.length <= 80 && /\p{L}/u.test(name) &&
      /^[\p{L}\p{M} .'\u2019\u02bc\u00b7\u2010\u2011-]+$/u.test(name);
  }

  function validEmail(value) {
    const email = value.trim();
    const [user, domain, extra] = email.split('@');
    return email.length <= 254 && user.length <= 64 && extra === undefined &&
      !!domain && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(user) && !/^\.|\.$|\.\./.test(user) &&
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain);
  }

  function validate(contact) {
    const errors = {};
    if (!phoneDigits(contact.phone)) errors.phone = 'Enter a 10-digit US number, with or without +1.';
    if (!validName(contact.first)) errors.first = 'Enter your first name.';
    if (!validName(contact.last)) errors.last = 'Enter your last name.';
    if (!validEmail(contact.email)) errors.email = 'Enter an email like name@example.com.';
    return errors;
  }

  function message(contact, kind = '') {
    return [
      'Hi! Could I get an estimate?',
      ...(kind ? [(kind.includes(', ') ? 'Jobs: ' : 'Service: ') + kind] : []),
      '',
      'Name: ' + contact.first.trim() + ' ' + contact.last.trim(),
      'Phone: ' + phoneDigits(contact.phone),
      'Email: ' + contact.email.trim()
    ].join('\n');
  }

  function funnel(layer) {
    const seen = new Set();
    return event => {
      if (!seen.has(event)) {
        seen.add(event);
        layer.push({ event });
      }
    };
  }

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') {
      module.exports = { readTags, attribution, messengerLink, validate, message, funnel };
    }
    return;
  }
  const dialog = document.getElementById('estimate');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const destination = messengerLink(dialog.dataset.messenger);
  const triggers = document.querySelectorAll('[data-estimate]');
  let service = '';
  let storage;
  try { storage = window.sessionStorage; } catch { /* Keep tags in memory only. */ }
  const campaign = attribution(location.search, storage);
  const track = funnel(window.dataLayer = window.dataLayer || []);
  dialog.setAttribute('aria-labelledby', 'estimate-title');
  dialog.innerHTML = [
    '<div class="est-wrap">',
      '<div class="est-top">',
        '<span class="est-step"></span>',
        '<button type="button" class="est-close" aria-label="Close estimate request">',
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>',
        '</button>',
      '</div>',
      '<h2 id="estimate-title" tabindex="-1"></h2>',
      '<form novalidate method="dialog" autocomplete="on">',
        '<p class="est-intro">Fill in all four fields. You’ll review the message before sending it in Messenger.</p>',
        '<div class="est-field">',
          '<label for="est-phone">Phone number</label>',
          '<input id="est-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(732) 555-0123" maxlength="24" aria-describedby="est-phone-error" required>',
          '<span class="est-error" id="est-phone-error" hidden></span>',
        '</div>',
        '<div class="est-row">',
          '<div class="est-field">',
            '<label for="est-first">First name</label>',
            '<input id="est-first" name="firstName" type="text" autocomplete="given-name" autocapitalize="words" maxlength="80" aria-describedby="est-first-error" required>',
            '<span class="est-error" id="est-first-error" hidden></span>',
          '</div>',
          '<div class="est-field">',
            '<label for="est-last">Last name</label>',
            '<input id="est-last" name="lastName" type="text" autocomplete="family-name" autocapitalize="words" maxlength="80" aria-describedby="est-last-error" required>',
            '<span class="est-error" id="est-last-error" hidden></span>',
          '</div>',
        '</div>',
        '<div class="est-field">',
          '<label for="est-email">Email</label>',
          '<input id="est-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" placeholder="name@example.com" aria-describedby="est-email-error" required>',
          '<span class="est-error" id="est-email-error" hidden></span>',
        '</div>',
        '<p id="est-hint">We’ll use these details to discuss your estimate.</p>',
        '<label class="est-consent" hidden><input type="checkbox"><span>Remember referral tags and ad click IDs in this tab to track the visit. Optional.</span></label>',
        '<button class="est-go" type="submit">Review message <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>',
      '</form>',
      '<div class="est-review" hidden>',
        '<p class="est-intro">This request hasn’t been sent. Copy the text, then <strong>paste it into Messenger and press Send</strong>. You can add photos there.</p>',
        '<label for="est-output">Your message</label>',
        '<textarea id="est-output" rows="6" spellcheck="false" readonly></textarea>',
        '<p role="status" class="est-status" aria-live="polite"></p>',
        '<a class="est-go" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Copy &amp; open Messenger',
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>',
        '</a>',
        '<button type="button" class="est-back">Edit details</button>',
      '</div>',
    '</div>'
  ].join('');

  const find = selector => dialog.querySelector(selector);
  const form = find('form');
  const review = find('.est-review');
  const heading = find('h2');
  const output = find('#est-output');
  const status = find('.est-status');
  const open = find('a.est-go');
  const fields = {
    phone: find('#est-phone'), first: find('#est-first'),
    last: find('#est-last'), email: find('#est-email')
  };
  if (destination) open.href = destination;
  else open.hidden = true;

  const consent = find('.est-consent');
  const checkbox = consent.querySelector('input');
  if (storage && Object.keys(campaign.tags).length) {
    consent.hidden = false;
    checkbox.checked = campaign.allowed;
    checkbox.addEventListener('change', () => {
      if (!campaign.remember(checkbox.checked)) {
        checkbox.checked = false;
        checkbox.disabled = true;
        consent.querySelector('span').textContent = 'This browser could not update session storage.';
      }
    });
  }

  function fieldError(key, error) {
    const label = find('#est-' + key + '-error');
    label.textContent = error || '';
    label.hidden = !error;
    if (error) fields[key].setAttribute('aria-invalid', 'true');
    else fields[key].removeAttribute('aria-invalid');
  }

  Object.entries(fields).forEach(([key, field]) => {
    field.addEventListener('input', () => fieldError(key));
  });

  function showStep(isReview) {
    form.hidden = isReview;
    review.hidden = !isReview;
    heading.textContent = isReview ? 'Review your message' : 'Request an estimate';
    find('.est-step').textContent = isReview ? 'Step 2 of 2' : 'Step 1 of 2';
    if (service) {
      const count = service.split(', ').length;
      find('.est-step').textContent += ' · ' + (count > 1 ? count + ' jobs' : service);
    }
    status.textContent = destination ? '' : 'Messenger is unavailable. Select and copy the message above.';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    heading.focus({ preventScroll: true });
    track(isReview ? 'estimate_review' : 'estimate_start');
  }

  let opener;
  triggers.forEach(trigger => {
    trigger.addEventListener('click', event => {
      event.preventDefault();
      opener = trigger;
      service = trigger.dataset.estimate.trim();
      Object.keys(fields).forEach(key => fieldError(key));
      showStep(false);
    });
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const contact = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value]));
    const errors = validate(contact);
    Object.keys(fields).forEach(key => fieldError(key, errors[key]));
    const first = Object.keys(errors)[0];
    if (first) return fields[first].focus();
    output.value = message(contact, service);
    showStep(true);
  });

  open.addEventListener('click', async () => {
    // Let the browser open the clean link directly while the click is still trusted.
    track('messenger_open');
    try {
      await navigator.clipboard.writeText(output.value);
      status.textContent = 'Copied. Paste the message in Messenger and press Send.';
    } catch {
      output.focus();
      output.select();
      status.textContent = 'Automatic copy was unavailable. Copy the selected text, then paste and send it in Messenger.';
    }
  });
  find('.est-back').addEventListener('click', () => showStep(false));
  find('.est-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  function clearContact() {
    for (const field of Object.values(fields)) field.value = '';
    output.value = '';
  }
  dialog.addEventListener('close', () => {
    clearContact();
    opener?.focus({ preventScroll: true });
  });
  window.addEventListener('pagehide', clearContact);
})();
