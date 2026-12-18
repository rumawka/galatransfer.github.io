/* Gala Transfer analytics. No names, contact details, comments or full query URLs in custom goals. */
(function () {
  'use strict';
  if (window.__galaAnalyticsInstalled) return;
  window.__galaAnalyticsInstalled = true;
  const METRIKA_ID = 108438752;
  const ADS_ID = 'AW-18077938386';
  const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  if (!localPreview) {
    (function (m,e,t,r,i,k,a) {
      m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments);};
      m[i].l=+new Date();
      if (Array.from(e.scripts).some(s => s.src === r)) return;
      k=e.createElement(t);a=e.getElementsByTagName(t)[0];k.async=1;k.src=r;a.parentNode.insertBefore(k,a);
    })(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id='+METRIKA_ID,'ym');
    window.ym(METRIKA_ID,'init',{webvisor:true,clickmap:true,accurateTrackBounce:true,trackLinks:true});
    // Google Ads is not a replacement for a separately configured GA4 property.
    if (!Array.from(document.scripts).some(s => s.src.includes('googletagmanager.com/gtag/js'))) {
      const script=document.createElement('script');script.async=true;
      script.src='https://www.googletagmanager.com/gtag/js?id='+ADS_ID;document.head.appendChild(script);
    }
    window.gtag('js',new Date());
    window.gtag('config',ADS_ID);
  }

  window.trackGoal = function (goal, params = {}) {
    if (localPreview) return;
    try {
      if (typeof window.ym === 'function') window.ym(METRIKA_ID,'reachGoal',goal,params);
    } catch (e) { /* A blocked counter must never block booking. */ }
  };
  window.gtag_report_conversion = function () { return true; };

  // Route and about pages also retain campaign attribution for the booking form.
  // Keep the existing main.js format; never include these values in custom goals.
  try {
    const campaign = new URL(location.href).searchParams;
    if (campaign.get('utm_source')) {
      sessionStorage.setItem('utm_data', JSON.stringify({
        source: campaign.get('utm_source'),
        medium: campaign.get('utm_medium') || '—',
        campaign: campaign.get('utm_campaign') || '—',
        term: campaign.get('utm_term') || '—'
      }));
    }
  } catch (e) { /* Unavailable storage must never block booking or analytics. */ }

  // Recognizable AI referrals are visits, not confirmed sales or citations.
  const aiProviders = [
    ['chatgpt.com', 'ChatGPT'], ['chat.openai.com', 'ChatGPT'],
    ['perplexity.ai', 'Perplexity'], ['claude.ai', 'Claude'],
    ['copilot.microsoft.com', 'Copilot'], ['gemini.google.com', 'Gemini'],
    ['grok.com', 'Grok'], ['alice.yandex.ru', 'Alice']
  ];
  function providerForHost(host) {
    const normalized = String(host || '').toLowerCase().replace(/\.$/, '');
    return aiProviders.find(([domain]) => normalized === domain || normalized.endsWith('.' + domain))?.[1] || null;
  }
  let aiProvider = null;
  let attribution = 'referrer';
  try { aiProvider = providerForHost(new URL(document.referrer).hostname); } catch(e) {}
  if (!aiProvider) {
    const source = new URL(location.href).searchParams.get('utm_source');
    aiProvider = providerForHost(source);
    attribution = 'utm';
  }
  if (aiProvider) window.trackGoal('ai_referral', {provider:aiProvider, attribution, page:location.pathname});

  document.addEventListener('click',function(event) {
    const target=event.target && event.target.closest ? event.target : event.target?.parentElement;
    if (!target) return;
    const page={page:location.pathname};
    const link=target.closest('a[href]');
    if (link) {
      let u;
      try { u=new URL(link.href,location.href); } catch(e) { return; }
      if (link.classList?.contains('route-card')) window.trackGoal('click_route_card',{...page,route:u.pathname});
      let goal;
      if (u.hostname === 't.me') goal=u.pathname.replace(/\/$/,'').toLowerCase()==='/lifebulgaria' ? 'click_telegram_channel' : 'click_telegram';
      else if (u.hostname === 'wa.me' || u.hostname === 'api.whatsapp.com') goal='click_whatsapp';
      else if (u.protocol === 'tel:') goal='click_phone';
      else if (u.protocol === 'mailto:') goal='click_email';
      else if (/(^|\.)instagram\.com$/.test(u.hostname)) goal='click_instagram';
      else if (/(^|\.)facebook\.com$/.test(u.hostname)) goal='click_facebook';
      else if (u.protocol === 'viber:') goal='click_viber';
      else if (u.hostname === 'max.ru') goal='click_max';
      else if (u.origin === location.origin && u.hash === '#booking') goal='click_booking_anchor';
      if (goal) window.trackGoal(goal,page);
      if (goal === 'click_whatsapp' && !localPreview) {
        try { window.gtag('event','conversion',{send_to:ADS_ID+'/-ZgxCMqSvqAcENLlnaxD'}); } catch(e) {}
      }
      return;
    }
    const button=target.closest('button, .route-card');
    if (!button) return;
    if (button.id === 'btn-book') window.trackGoal('click_send_request',page);
    else if (button.matches('.btn-search')) window.trackGoal('start_booking',page);
    else if (button.matches('.route-card')) window.trackGoal('click_route_card',page);
    else if (button.matches('.msg-tab')) window.trackGoal('select_messenger_'+button.dataset.messenger,page);
    else if (button.matches('.fleet-select')) window.trackGoal('choose_vehicle',{...page,model:button.dataset.chooseModel});
    else if (button.matches('#fcarGrid .wcar-card.active')) window.trackGoal('select_vehicle',{...page,model:button.dataset.model});
    else if (button.matches('.widget-tab')) window.trackGoal('select_trip_type',{...page,private:button.id==='f-tab-private' || button.getAttribute('onclick')?.includes("'private'")});
  });
})();
