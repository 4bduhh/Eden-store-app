/* Eden Store - shoot reminders */
const PUSH_CFG = {
    url: 'https://egksrmfcxtqtfrirdtng.supabase.co',
    key: 'sb_publishable_oZi4Lkg5wehMNhSaHvGTWg_RCiMAJ7C',
    vapid: 'BCbHRVBvlhIXwzLWB2VPsKhbVXFws1aXseE-INKPIWXgHdIH1EbsWxB7BCaFR2zB_4QqglCKEqxgPaBjkE2kVyE'
  };
  
  async function pushRpc(fn, body) {
    const r = await fetch(PUSH_CFG.url + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: PUSH_CFG.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) throw new Error(await r.text());
  }
  
  async function enableReminders() {
    if (!BR) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window))
      return alert('Indha browser la push support illa. iPhone na "Add to Home Screen" panni open pannunga.');
    if (await Notification.requestPermission() !== 'granted') return alert('Notification Allow pannunga');
    try {
      const reg = await navigator.serviceWorker.ready;
      const s = PUSH_CFG.vapid.replace(/-/g, '+').replace(/_/g, '/') + '=';
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(s), c => c.charCodeAt(0))
      });
      await pushRpc('save_push_sub', { p_sub: sub.toJSON(), p_branch: BR.id });
      alert('Reminder ON aayiduchu ✅');
    } catch (e) { alert('Error: ' + e.message); }
  }
  
  /* shoots la edhavadhu maarinaa mattum Supabase ku anuppum (new, edit, cancel, delete) */
  let remBusy = false;
  async function syncReminders() {
    if (remBusy || !S || !BR || !navigator.onLine) return;
    remBusy = true;
    try {
      const store = 'eden_rem_' + BR.id;
      const old = JSON.parse(localStorage.getItem(store) || '{}'), now = {};
      (S.shoots || []).forEach(s => (s.days || []).forEach((d, i) => {
        if (!d.date) return;
        const time = /^\d\d:\d\d/.test(d.time || '') ? d.time.slice(0, 5) : '09:00';
        now[BR.id + ':' + s.id + ':' + i] = {
          p_event: (s.ev === 'Others' ? s.evo : s.ev) || 'Shoot',
          p_customer: s.name || '', p_place: d.venue || '',
          p_at: d.date + 'T' + time + ':00+05:30', p_branch: BR.id,
          p_cancelled: s.status === 'Cancelled'
        };
      }));
      // delete aana shoot / day -> cancel
      for (const id in old) if (!now[id]) now[id] = { ...JSON.parse(old[id]), p_cancelled: true };
      for (const id in now) {
        const v = JSON.stringify(now[id]);
        if (old[id] === v) continue;
        await pushRpc('save_shoot_reminder', { p_id: id, ...now[id] });
        old[id] = v;
        localStorage.setItem(store, JSON.stringify(old));
      }
    } catch (e) { console.warn('[reminder]', e.message); }
    finally { remBusy = false; }
  }
  setInterval(syncReminders, 15000);