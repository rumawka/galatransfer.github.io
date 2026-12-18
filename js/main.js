/* GALA TRANSFER — main site logic
   Moved out of index.html. */
const _utm = (function() {
  const p = new URLSearchParams(window.location.search);
  return {
    source:   p.get('utm_source')   || '—',
    medium:   p.get('utm_medium')   || '—',
    campaign: p.get('utm_campaign') || '—',
    term:     p.get('utm_term')     || '—'
  };
})();
if (_utm.source !== '—') {
  try { sessionStorage.setItem('utm_data', JSON.stringify(_utm)); } catch (e) {}
}
function getUtm() {
  try {
    const saved = sessionStorage.getItem('utm_data');
    const parsed = saved ? JSON.parse(saved) : null;
    return parsed && typeof parsed === 'object' ? parsed : _utm;
  } catch(e) { return _utm; }
}
  
let lang = document.documentElement.lang === 'en' ? 'en' : 'ru';
function setLang(l) {
  lang = l;
  document.body.classList.remove('lang-ru', 'lang-en');
  document.body.classList.add('lang-' + l);
  ['ru','en'].forEach(code => {
    ['btn-','mob-btn-'].forEach(prefix => {
      const btn = document.getElementById(prefix + code);
      if (btn) btn.classList.toggle('active', code === l);
    });
  });
  // Translate w-route options
  const routeSel = document.getElementById('w-route');
  if (routeSel) Array.from(routeSel.options).forEach(opt => {
    const t = opt.getAttribute('data-' + l);
    if (t) opt.textContent = t;
  });
  recalc(); recalcWidget();
}

window.addEventListener('scroll', () => {
  const header = document.getElementById('siteHeader');
  if (header) header.classList.toggle('scrolled', window.scrollY > 60);
});

// The quick planner and the booking form keep independent selected controls.
let widgetType = 'shared';
function setWidgetTab(type, btn) {
  widgetType = type === 'private' ? 'private' : 'shared';
  document.querySelectorAll('.quick-planner .widget-tab').forEach(tab => {
    tab.classList.toggle('active', tab === btn);
    tab.setAttribute('aria-pressed', String(tab === btn));
  });
  recalcWidget();
}

function selectCar(btn, source) {
  if (!btn) return false;
  const pax = Number(document.getElementById('f-pax').value) || 1;
  const capacity = Number(btn.dataset.maxpax || 8);
  if (pax > capacity) {
    const message = lang === 'ru'
      ? btn.dataset.model + ' — до ' + capacity + ' пассажиров. Для группы из ' + pax + ' человек выберите более вместительный автомобиль.'
      : btn.dataset.model + ' seats up to ' + capacity + '. For your group of ' + pax + ', please choose a larger vehicle.';
    setFieldError('fcarGrid', message);
    return false;
  }
  const grid = document.getElementById('fcarGrid');
  grid.querySelectorAll('.wcar-card').forEach(card => {
    card.classList.toggle('active', card === btn);
    card.setAttribute('aria-pressed', String(card === btn));
  });
  document.getElementById('f-class-val').value = btn.dataset.classval || '1';
  document.getElementById('f-class-model').value = btn.dataset.model || '';
  document.getElementById('f-class-name-ru').value = btn.dataset.ru || '';
  document.getElementById('f-class-name-en').value = btn.dataset.en || '';
  recalc();
  return true;
}

function recalcWidget() {
  // The coordinator confirms prices; the planner does not estimate a fare.
}

let formType = 'shared';
function setFormTab(type, btn) {
  formType = type === 'private' ? 'private' : 'shared';
  ['shared', 'private'].forEach(name => {
    const tab = document.getElementById('f-tab-' + name);
    if (!tab) return;
    tab.classList.toggle('active', formType === name);
    tab.setAttribute('aria-pressed', String(formType === name));
  });
  document.getElementById('f-type').value = formType === 'shared' ? '0.55' : '1';
  const classRow = document.getElementById('class-row');
  if (classRow) classRow.hidden = formType === 'shared';
  const help = document.getElementById('trip-type-help');
  if (help) help.textContent = formType === 'shared'
    ? (lang === 'ru' ? 'Место в общей машине. Автомобиль и время выезда подтвердит координатор.' : 'A seat in a shared vehicle. Your coordinator confirms the car and departure time.')
    : (lang === 'ru' ? 'Автомобиль только для вашей компании. Выберите модель; место для багажа подтвердим отдельно.' : 'A vehicle for your group only. Choose a model; we will confirm luggage capacity separately.');
  // A format switch never changes a passenger count or silently replaces a model.
  Array.from(document.getElementById('f-pax').options).forEach(option => { option.disabled = false; });
  recalc();
}

function recalc() {
  const route = document.getElementById('f-route');
  const pax = document.getElementById('f-pax');
  if (!route || !pax) return;
  const selectedRoute = route.options[route.selectedIndex];
  const routeName = (selectedRoute.dataset[lang] || selectedRoute.text).trim();
  const count = Number(pax.value) || 1;
  const model = document.getElementById('f-class-model').value || '';
  const total = document.getElementById('p-total');
  if (total) total.textContent = '';
  document.getElementById('p-route').textContent = routeName;
  document.getElementById('p-class').textContent = formType === 'shared'
    ? (lang === 'ru' ? 'Место с попутчиками' : 'Shared ride')
    : model + (lang === 'ru' ? ' · Индивидуальный' : ' · Private');
  const details = document.getElementById('p-details');
  const datetime = document.getElementById('f-datetime');
  if (details) {
    const date = datetime && datetime.value ? new Date(datetime.value) : null;
    const dateText = date && !Number.isNaN(date.getTime())
      ? date.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-GB', {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'})
      : (lang === 'ru' ? 'Дата уточняется' : 'Date to be confirmed');
    details.textContent = dateText + ' · ' + count + (lang === 'ru' ? ' пасс.' : ' passengers');
  }
  validateVehicleCapacity();
}

function syncWidgetToForm() {
  const widgetRoute = document.getElementById('w-route');
  const formRoute = document.getElementById('f-route');
  const widgetDate = document.getElementById('w-datetime');
  const widgetPax = document.getElementById('w-pax');
  if (!widgetRoute || !formRoute || !widgetPax) return false;
  if (widgetDate && !validateTravelDate(widgetDate)) {
    focusBookingField(widgetDate);
    return false;
  }
  const option = widgetRoute.options[widgetRoute.selectedIndex];
  const normalize = value => String(value || '').trim();
  const ru = normalize(option.dataset.ru || option.text);
  const en = normalize(option.dataset.en || option.text);
  const index = Array.from(formRoute.options).findIndex(item =>
    (ru && normalize(item.dataset.ru) === ru) || (en && normalize(item.dataset.en) === en));
  if (index === -1) return false;
  formRoute.selectedIndex = index;
  document.getElementById('f-pax').value = widgetPax.value;
  // Keep a manually entered booking date when the planner date is left blank.
  if (widgetDate && widgetDate.value) document.getElementById('f-datetime').value = widgetDate.value;
  setFormTab(widgetType, document.getElementById('f-tab-' + widgetType));
  recalc();
  document.getElementById('booking').scrollIntoView({behavior:'smooth', block:'start'});
  return true;
}

// called from route cards in routes section
function fillForm(routeIndex) {
  const route = document.getElementById('f-route');
  if (!route || routeIndex < 0 || routeIndex >= route.options.length) return;
  route.selectedIndex = routeIndex;
  recalc();
  document.querySelector('#booking').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

let selectedMessenger = 'whatsapp';
function selectMsg(btn) {
  document.querySelectorAll('.msg-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedMessenger = btn.dataset.messenger;
  const ph = document.getElementById('f-phone');
  const p = { phone:'+7 / +359 / +90 ...', telegram:'@username или +7 ...', whatsapp:'+7 / +359 / +90 ...', viber:'+7 / +359 / +90 ...', imo:'+7 / +359 / +90 ...', max:'+7 9xx xxx xx xx', email:'your@email.com' };
  ph.placeholder = p[selectedMessenger] || '+7 / +359 / +90 ...';
  ph.type = selectedMessenger === 'email' ? 'email' : 'text';
  ph.inputMode = selectedMessenger === 'telegram' ? 'text' : selectedMessenger === 'email' ? 'email' : 'tel';
  ph.autocomplete = selectedMessenger === 'telegram' ? 'off' : selectedMessenger === 'email' ? 'email' : 'tel';
  document.querySelectorAll('.msg-tab').forEach(tab => tab.setAttribute('aria-pressed', String(tab === btn)));
}

function formatDateRu(dt) {
  const months = ['января','февраля','марта','апреля','мая','июня',
                  'июля','августа','сентября','октября','ноября','декабря'];
  const [datePart, timePart] = dt.split('T');
  const [y, m, d] = datePart.split('-');
  return `${parseInt(d)} ${months[parseInt(m)-1]} ${y}, ${timePart}`;
}

// Escape Telegram legacy-Markdown reserved characters in user-typed text
// so a name/comment/phone can't break formatting or inject a fake link.
function escapeTgMarkdown(str) {
  return String(str).replace(/([_*`\[])/g, '\\$1');
}

function setFieldError(id, message) {
  const field = document.getElementById(id);
  if (!field) return;
  if (message) {
    field.classList.add('field-error');
    field.setAttribute('aria-invalid', 'true');
  } else {
    field.classList.remove('field-error');
    field.removeAttribute('aria-invalid');
  }
  const errorId = id === 'fcarGrid' ? 'f-car-error' : id + '-error';
  let feedback = document.getElementById(errorId);
  if (!feedback && message) {
    feedback = document.createElement('p');
    feedback.id = errorId;
    feedback.className = 'field-error-message';
    feedback.setAttribute('aria-live', 'polite');
    field.insertAdjacentElement('afterend', feedback);
    const previous = field.getAttribute('aria-describedby') || '';
    field.setAttribute('aria-describedby', (previous + ' ' + feedback.id).trim());
  }
  if (feedback) feedback.textContent = message || '';
}

function focusBookingField(field) {
  if (!field) return;
  if (field.id === 'fcarGrid') field.setAttribute('tabindex', '-1');
  if (typeof field.focus === 'function') field.focus({preventScroll:true});
  field.scrollIntoView({behavior:'smooth', block:'center'});
}

function validateTravelDate(field) {
  if (!field) return true;
  const date = field.value ? new Date(field.value) : null;
  const invalid = date && (Number.isNaN(date.getTime()) || date.getTime() < Date.now() - 60000);
  setFieldError(field.id || 'f-datetime', invalid
    ? (lang === 'ru' ? 'Выберите дату и время в будущем или оставьте поле пустым, чтобы согласовать их с координатором.' : 'Choose a future date and time, or leave this blank to arrange it with your coordinator.')
    : '');
  return !invalid;
}

function validateVehicleCapacity() {
  const pax = document.getElementById('f-pax');
  if (formType !== 'private') {
    setFieldError('fcarGrid', '');
    return true;
  }
  const card = document.querySelector('#fcarGrid .wcar-card.active');
  if (!pax || !card) {
    setFieldError('fcarGrid', '');
    return true;
  }
  const count = Number(pax.value) || 1;
  const capacity = Number(card.dataset.maxpax || 8);
  const message = count > capacity
    ? (lang === 'ru'
      ? 'Выбрана ' + card.dataset.model + ' — до ' + capacity + ' пассажиров. Для группы из ' + count + ' человек выберите более вместительную модель.'
      : card.dataset.model + ' seats up to ' + capacity + '. Your group has ' + count + ' passengers; please choose a larger model.')
    : '';
  setFieldError('fcarGrid', message);
  return !message;
}

async function sendBooking() {
  const submitButton = document.getElementById('btn-book');
  if (submitButton.disabled) return;
  // Honeypot check: this field is invisible to humans; if it's filled, it's a bot — silently drop.
  const honeypotEl = document.getElementById('f-website');
  if (honeypotEl && honeypotEl.value.trim() !== '') {
    return;
  }

  const phone   = document.getElementById('f-phone').value.trim();
  const name    = document.getElementById('f-name').value.trim();
  const city    = document.getElementById('f-city').value.trim();
  const dt      = document.getElementById('f-datetime').value;
  const pax     = document.getElementById('f-pax').value;
  const comment = document.getElementById('f-comment').value.trim();

  // Only contact and name are required; optional date is checked when supplied.
  const phoneEl = document.getElementById('f-phone');
  const nameEl = document.getElementById('f-name');
  const dateEl = document.getElementById('f-datetime');
  const phoneInvalid = phone.length < 3;
  const nameInvalid = name.length < 1;
  setFieldError('f-phone', phoneInvalid ? (lang === 'ru' ? 'Укажите телефон или контакт в выбранном мессенджере.' : 'Enter your phone number or contact for the selected messenger.') : '');
  setFieldError('f-name', nameInvalid ? (lang === 'ru' ? 'Укажите, как к вам обращаться.' : 'Enter your name.') : '');
  const dateValid = validateTravelDate(dateEl);
  const capacityValid = validateVehicleCapacity();
  if (phoneInvalid || nameInvalid || !dateValid || !capacityValid) {
    showToast(lang === 'ru' ? 'Проверьте отмеченные поля — заявка ещё не отправлена.' : 'Check the highlighted fields — your request has not been sent.', 'error');
    focusBookingField(phoneInvalid ? phoneEl : nameInvalid ? nameEl : !dateValid ? dateEl : document.getElementById('fcarGrid'));
    return;
  }
  const routeSel = document.getElementById('f-route');
  const typeVal  = document.getElementById('f-type').value; // '0.55' = shared, '1' = private
  const mLabels  = { phone:'📞 Телефон', telegram:'✈️ Telegram', whatsapp:'💬 WhatsApp', viber:'📲 Viber', imo:'📱 IMO', max:'🟡 MAX', email:'📧 Email' };
  const routeRu = routeSel.options[routeSel.selectedIndex].dataset.ru || routeSel.options[routeSel.selectedIndex].text;
  const routeEn = routeSel.options[routeSel.selectedIndex].dataset.en || routeSel.options[routeSel.selectedIndex].text;
  const typeRu  = formType === 'shared' ? 'С попутчиками / Shared' : 'Индивидуальный / Private';
  const classRu = formType === 'shared' ? 'Автомобиль по согласованию' : document.getElementById('f-class-name-ru').value;
  const model   = formType === 'shared' ? 'место с попутчиками' : document.getElementById('f-class-model').value;
  const utm = getUtm();
  const msg = `🌟 *НОВЫЙ ЗАКАЗ — Gala Transfer*
━━━━━━━━━━━━━━━━━━━━━━
📍 *Маршрут:* ${routeRu} / ${routeEn}
🏢 *В какой город:* ${escapeTgMarkdown(city) || '—'}
🚗 *Тип:* ${typeRu}
🚙 *Автомобиль:* ${classRu} (${model})
👥 *Пассажиров:* ${pax}
📅 *Дата/время:* ${dt ? formatDateRu(dt) : '—'}
━━━━━━━━━━━━━━━━━━━━━━
👤 *Имя:* ${escapeTgMarkdown(name) || '—'}
${mLabels[selectedMessenger] || '📱'}: ${escapeTgMarkdown(phone)}
💬 *Доп. инфо:* ${escapeTgMarkdown(comment) || '—'}
━━━━━━━━━━━━━━━━━━━━━━
📊 *Источник:* ${utm.source} / ${utm.medium}
🎯 *Кампания:* ${utm.campaign}
🔑 *Ключ:* ${utm.term}`;
  const btn = document.getElementById('btn-book');
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  const buttonMarkup = btn.innerHTML;
  btn.textContent = lang === 'ru' ? 'Отправляем заявку…' : 'Sending your request…';
  showToast(lang === 'ru' ? 'Пожалуйста, дождитесь подтверждения отправки.' : 'Please wait for confirmation.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch('/api/send', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msg, website: honeypotEl ? honeypotEl.value : '' })
    });
    const ok = { ru:'Заявка отправлена. Координатор свяжется с вами, чтобы согласовать поездку и стоимость.', en:'Your request has been sent. Your coordinator will contact you to confirm the trip and quote.' };
    const fail = { ru:'Не удалось отправить заявку. Данные сохранены — попробуйте ещё раз или напишите нам в WhatsApp.', en:'Your request could not be sent. Your details are saved — please try again or contact us on WhatsApp.' };
    const result = await res.json().catch(() => null);
    const success = res.ok && result?.ok === true;
    showToast(success ? ok[lang] : fail[lang], success ? 'success' : 'error');
    if (typeof trackGoal === 'function') {
      trackGoal(success ? 'form_submit' : 'form_error', { route: routeRu });
    }
    if (success) ['f-phone','f-name','f-comment'].forEach(id => document.getElementById(id).value = '');
  } catch(e) {
    showToast({ ru:'Ошибка сети. Свяжитесь с нами через WhatsApp или Telegram.', en:'Network error. Please contact us on WhatsApp or Telegram.' }[lang], 'error');
    if (typeof trackGoal === 'function') trackGoal('form_error');
  } finally {
    clearTimeout(timeout);
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    btn.innerHTML = buttonMarkup;
  }
}

function showToast(msg, state = 'info') {
  let status = document.getElementById('booking-status');
  if (!status) {
    status = document.createElement('p');
    status.id = 'booking-status';
    status.className = 'booking-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    document.getElementById('btn-book').insertAdjacentElement('afterend', status);
  }
  status.textContent = msg;
  status.dataset.state = state;
}

function chooseFleetCar(model) {
  const card = Array.from(document.querySelectorAll('#fcarGrid .wcar-card')).find(item => item.dataset.model === model);
  if (!card) return false;
  setFormTab('private', document.getElementById('f-tab-private'));
  const selected = selectCar(card, 'form');
  if (!selected) {
    const row = document.getElementById('class-row');
    if (row) row.scrollIntoView({behavior:'smooth', block:'center'});
    return false;
  }
  document.getElementById('booking').scrollIntoView({behavior:'smooth', block:'start'});
  return true;
}

let slideIdx = 0;
const track  = document.getElementById('sliderTrack');
const slides = track.querySelectorAll('.review-slide');
const dotsEl = document.getElementById('sliderDots');
slides.forEach((_, i) => {
  const d = document.createElement('button');
  d.className = 'slider-dot' + (i===0?' active':'');
  d.setAttribute('aria-label', (lang === 'ru' ? 'Отзыв ' : 'Review ') + (i+1));
  d.onclick = () => goSlide(i);
  dotsEl.appendChild(d);
});
function goSlide(n) {
  slideIdx = (n + slides.length) % slides.length;
  track.style.transform = `translateX(-${slideIdx * 100}%)`;
  document.querySelectorAll('.slider-dot').forEach((d,i) => d.classList.toggle('active', i===slideIdx));
}
function slideMove(dir) { goSlide(slideIdx + dir); }
// Manual navigation keeps a review readable for as long as needed.

function setMenuOpen(open) {
  const burger = document.getElementById('burger');
  const drawer = document.getElementById('mobileDrawer');
  if (!burger || !drawer) return;
  const restoreFocus = !open && drawer.contains(document.activeElement);
  burger.classList.toggle('open', open);
  drawer.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', String(open));
  drawer.setAttribute('aria-hidden', String(!open));
  drawer.inert = !open;
  if (open) {
    const firstLink = drawer.querySelector('a[href],button:not([disabled])');
    if (firstLink) firstLink.focus();
  } else if (restoreFocus) burger.focus();
}
function toggleMenu() {
  const drawer = document.getElementById('mobileDrawer');
  if (drawer) setMenuOpen(!drawer.classList.contains('open'));
}
function closeMenu() { setMenuOpen(false); }
document.addEventListener('keydown', event => {
  const drawer = document.getElementById('mobileDrawer');
  if (!drawer || !drawer.classList.contains('open')) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeMenu();
    document.getElementById('burger').focus();
  } else if (event.key === 'Tab') {
    const focusable = [document.getElementById('burger'), ...drawer.querySelectorAll('a[href],button:not([disabled])')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});

// Do not silently put today's date in a customer's booking.
(function() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  const min = now.toISOString().slice(0, 16);
  ['w-datetime', 'f-datetime'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.min = min;
  });
})();

// Language is determined by the crawlable URL, never by visitor IP.
setLang(lang);
const requestedRoute = new URLSearchParams(location.search).get('route');
if (requestedRoute && /^\d+$/.test(requestedRoute)) {
  const route = document.getElementById('f-route');
  const index = Number(requestedRoute);
  if (route && index < route.options.length) { route.selectedIndex = index; recalc(); }
}

  
recalcWidget();

setFormTab('shared', document.getElementById('f-tab-shared'));

document.querySelectorAll('.mobile-drawer a, .mobile-contact-bar a[href="#booking"]').forEach(a => a.addEventListener('click', closeMenu));

// Defer scripts run after markup exists: no load-time reset can overwrite a user's channel.
const defaultMessenger = document.querySelector('.msg-tab.active') || document.querySelector('.msg-tab[data-messenger="whatsapp"]');
if (defaultMessenger) selectMsg(defaultMessenger);
closeMenu();
['f-phone', 'f-name'].forEach(id => {
  const field = document.getElementById(id);
  if (field) field.addEventListener('input', () => setFieldError(id, ''));
});
['f-datetime', 'w-datetime'].forEach(id => {
  const field = document.getElementById(id);
  if (field) field.addEventListener('change', () => { validateTravelDate(field); recalc(); });
});

// Legal dialogs keep keyboard focus inside and restore the current form afterwards.
(function () {
  let activeModal = null;
  let returnFocus = null;
  const background = ['main-content','siteHeader','mobileDrawer'].map(id => document.getElementById(id));
  background.push(document.querySelector('footer'), document.querySelector('.mobile-contact-bar'));
  function updateDialog() {
    const id = location.hash.slice(1);
    const next = ['privacy','terms'].includes(id) ? document.getElementById(id) : null;
    if (next === activeModal) return;
    if (next && !activeModal && !returnFocus) returnFocus = document.activeElement;
    document.querySelectorAll('.legal-modal').forEach(modal => { modal.hidden = modal !== next; });
    const previous = activeModal;
    activeModal = next;
    background.forEach(element => { if (element) element.inert = Boolean(next); });
    // A closed drawer remains unavailable to keyboard users.
    const drawer = document.getElementById('mobileDrawer');
    if (drawer && !drawer.classList.contains('open')) drawer.inert = true;
    document.body.classList.toggle('modal-open', Boolean(next));
    if (next) next.querySelector('.legal-modal__close')?.focus({preventScroll:true});
    else if (previous && returnFocus && returnFocus.isConnected) returnFocus.focus({preventScroll:true});
  }
  document.querySelectorAll('a[href="#privacy"], a[href="#terms"]').forEach(link => link.addEventListener('click', function() { returnFocus = link; }));
  function closeDialog() {
    history.replaceState(null, '', location.pathname + location.search);
    updateDialog();
  }
  document.querySelectorAll('.legal-modal__close, .legal-modal__backdrop').forEach(link => link.addEventListener('click', function(event) {
    event.preventDefault();
    closeDialog();
  }));
  window.addEventListener('hashchange', updateDialog);
  document.addEventListener('keydown', function (event) {
    if (!activeModal) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDialog();
    } else if (event.key === 'Tab') {
      const items = Array.from(activeModal.querySelectorAll('a[href]:not([tabindex="-1"]), button:not([disabled])'));
      const first = items[0], last = items[items.length-1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  });
  updateDialog();
})();
