/* Cookie consent: persist Accept/Decline and gate marketing trackers. */
(function () {
  var KEY = 'hsp-cookie-consent';
  function read() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === 'accepted' || v === 'declined') return v;
      if (localStorage.getItem('hsp-cookie') === '1' || localStorage.getItem('hsp_cookie_ok') === '1') {
        localStorage.setItem(KEY, 'accepted');
        return 'accepted';
      }
    } catch (e) {}
    return null;
  }
  function write(v) {
    try {
      localStorage.setItem(KEY, v);
      localStorage.setItem('hsp-cookie', v === 'accepted' ? '1' : '0');
      localStorage.setItem('hsp_cookie_ok', v === 'accepted' ? '1' : '0');
    } catch (e) {}
    window.HSP_CONSENT = v;
  }
  window.HSP_CONSENT = read();
  window.HSPConsent = {
    get: read,
    set: write,
    accepted: function () { return read() === 'accepted'; }
  };
  if (window.HSP_CONSENT === 'declined') {
    window['ga-disable-G-XH3NT91CM4'] = true;
    window['ga-disable-AW-18074194681'] = true;
  }
})();
