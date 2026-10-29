const http = require('http');
const fs = require('fs');
const { spawn } = require('child_process');

const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--remote-debugging-port=9366', '--disable-gpu', '--no-sandbox', '--window-size=1440,1600'
]);

setTimeout(async () => {
  const req = http.request({ host: '127.0.0.1', port: 9366, path: '/json/new', method: 'PUT' }, res => {
    let b = '';
    res.on('data', c => b += c);
    res.on('end', async () => {
      const tab = JSON.parse(b);
      const ws = new WebSocket(tab.webSocketDebuggerUrl);
      await new Promise(r => ws.onopen = r);
      let id = 1;
      function send(method, params = {}) {
        return new Promise((resolve) => {
          const mid = id++;
          function onMsg(e) {
            const d = JSON.parse(e.data);
            if (d.id === mid) {
              ws.removeEventListener('message', onMsg);
              resolve(d.result?.result?.value !== undefined ? d.result.result.value : d.result);
            }
          }
          ws.addEventListener('message', onMsg);
          ws.send(JSON.stringify({ id: mid, method, params }));
        });
      }
      await send('Page.navigate', { url: 'http://localhost:8080/' });
      await new Promise(r => setTimeout(r, 1500));

      // Dismiss onboarding modal if open
      await send('Runtime.evaluate', {
        expression: `(() => {
          localStorage.setItem('waylo_user_name', 'Samaira');
          const wm = document.getElementById('welcomeModal');
          if (wm) {
            wm.classList.remove('show', 'open', 'is-open');
            wm.style.display = 'none';
          }
          document.querySelectorAll('.modal-backdrop').forEach(m => {
            if (m.id !== 'breatheModal') {
              m.style.display = 'none';
            }
          });
          window.scrollTo(0, 0);
        })()`
      });
      await new Promise(r => setTimeout(r, 500));

      const habitsInfo = await send('Runtime.evaluate', {
        expression: `(() => {
          const card = document.querySelector('.card-habits');
          const header = card ? card.querySelector('.card-header') : null;
          const title = card ? card.querySelector('.card-title') : null;
          const badge = card ? card.querySelector('.card-badge') : null;
          const actions = card ? card.querySelector('.habits-header-actions') : null;
          const progWrap = card ? card.querySelector('.habits-progress-wrap') : null;
          const progTrack = card ? card.querySelector('.habits-progress-track') : null;
          const progFill = card ? card.querySelector('.habits-progress-fill') : null;
          const progPercent = card ? card.querySelector('.habits-progress-percent') : null;
          const form = card ? card.querySelector('.quick-habit-inline-form') : null;
          const list = card ? card.querySelector('.habits-list') : null;
          const rows = Array.from(card ? card.querySelectorAll('.habit-row') : []);
          const aiCard = document.querySelector('.card-ai-chatbox');

          return {
            cardRect: card ? card.getBoundingClientRect() : null,
            aiRect: aiCard ? aiCard.getBoundingClientRect() : null,
            header: header ? {
              h: header.offsetHeight,
              display: getComputedStyle(header).display,
              alignItems: getComputedStyle(header).alignItems,
              justifyContent: getComputedStyle(header).justifyContent
            } : null,
            badge: badge ? {
              text: badge.textContent,
              display: getComputedStyle(badge).display,
              bg: getComputedStyle(badge).backgroundColor,
              color: getComputedStyle(badge).color
            } : null,
            progress: {
              wrapDisplay: progWrap ? getComputedStyle(progWrap).display : null,
              wrapHeight: progWrap ? progWrap.offsetHeight : null,
              trackHeight: progTrack ? progTrack.offsetHeight : null,
              trackBg: progTrack ? getComputedStyle(progTrack).backgroundColor : null,
              fillWidth: progFill ? progFill.style.width : null,
              fillBg: progFill ? getComputedStyle(progFill).backgroundColor : null,
              percentText: progPercent ? progPercent.textContent : null,
              percentDisplay: progPercent ? getComputedStyle(progPercent).display : null
            },
            form: form ? {
              display: getComputedStyle(form).display,
              height: form.offsetHeight
            } : null,
            list: list ? {
              overflowY: getComputedStyle(list).overflowY,
              maxHeight: getComputedStyle(list).maxHeight,
              height: list.offsetHeight
            } : null,
            rowCount: rows.length,
            sampleRow: rows.length > 0 ? {
              h: rows[0].offsetHeight,
              streak: rows[0].querySelector('.habit-streak-badge')?.textContent,
              streakFont: rows[0].querySelector('.habit-streak-badge') ? getComputedStyle(rows[0].querySelector('.habit-streak-badge')).fontSize : null,
              metaGroup: rows[0].querySelector('.habit-meta-group')?.textContent
            } : null
          };
        })()`,
        returnByValue: true
      });
      console.log('Habits Info:\n', JSON.stringify(habitsInfo, null, 2));

      // Capture Habits Card screenshot
      const cardClip = await send('Runtime.evaluate', {
        expression: `(() => {
          const c = document.querySelector(".card-habits").getBoundingClientRect();
          return { x: c.x - 4, y: c.y - 4, width: c.width + 8, height: c.height + 8, scale: 1 };
        })()`,
        returnByValue: true
      });
      const shot = await send('Page.captureScreenshot', { clip: cardClip });
      fs.writeFileSync('C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe\\habits-card-current.png', Buffer.from(shot.data, 'base64'));

      // Capture Row 3 (Habits & AI Chatbox side by side)
      const rowClip = await send('Runtime.evaluate', {
        expression: `(() => {
          const h = document.querySelector(".card-habits").getBoundingClientRect();
          const a = document.querySelector(".card-ai-chatbox").getBoundingClientRect();
          const minX = Math.min(h.x, a.x) - 8;
          const minY = Math.min(h.y, a.y) - 8;
          const maxX = Math.max(h.right, a.right) + 8;
          const maxY = Math.max(h.bottom, a.bottom) + 8;
          return { x: minX, y: minY, width: maxX - minX, height: maxY - minY, scale: 1 };
        })()`,
        returnByValue: true
      });
      const shotRow = await send('Page.captureScreenshot', { clip: rowClip });
      fs.writeFileSync('C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe\\habits-row-current.png', Buffer.from(shotRow.data, 'base64'));

      ws.close();
      chromeProc.kill('SIGKILL');
      process.exit(0);
    });
  });
  req.end();
}, 1500);
