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
          if (wm) { wm.style.display = 'none'; }
          document.querySelectorAll('.modal-backdrop').forEach(m => {
            if (m.id !== 'breatheModal' && m.id !== 'habitModal' && m.id !== 'aiChatModal') { m.style.display = 'none'; }
          });
        })()`
      });
      await new Promise(r => setTimeout(r, 500));

      // 1. Verify Card Messages Branding
      const cardBranding = await send('Runtime.evaluate', {
        expression: `(() => {
          const container = document.getElementById('cardAiChatMessages');
          const text = container ? container.textContent : '';
          const html = container ? container.innerHTML : '';
          const hasWayloAI = html.includes('Waylo AI');
          const hasUnstuckAI = html.toLowerCase().includes('unstuck');
          return { text, hasWayloAI, hasUnstuckAI };
        })()`,
        returnByValue: true
      });
      console.log('1. Card Messages Branding Check:', cardBranding);

      // 2. Test Expand and Minimize
      const modalTest = await send('Runtime.evaluate', {
        expression: `(() => {
          const expandBtn = document.getElementById('expandCardAiChatBtn');
          expandBtn?.click();
          const modal = document.getElementById('aiChatModal');
          const isModalOpen = modal ? modal.classList.contains('show') && getComputedStyle(modal).display !== 'none' : false;
          
          const modalMessages = document.getElementById('aiChatMessages');
          const modalHtml = modalMessages ? modalMessages.innerHTML : '';
          const modalHasWayloAI = modalHtml.includes('Waylo AI');
          const modalHasUnstuckAI = modalHtml.toLowerCase().includes('unstuck');
          
          // Minimize back
          const minimizeBtn = document.getElementById('minimizeAiChatModal');
          minimizeBtn?.click();
          const isModalClosed = modal ? !modal.classList.contains('show') || getComputedStyle(modal).display === 'none' : true;

          return { isModalOpen, modalHasWayloAI, modalHasUnstuckAI, isModalClosed };
        })()`,
        returnByValue: true
      });
      console.log('2. Expand & Minimize Check:', modalTest);

      // 3. Capture Screenshot of Waylo AI Card
      const cardClip = await send('Runtime.evaluate', {
        expression: `(() => {
          const c = document.querySelector(".card-ai-chatbox").getBoundingClientRect();
          return { x: c.x - 4, y: c.y - 4, width: c.width + 8, height: c.height + 8, scale: 1 };
        })()`,
        returnByValue: true
      });
      const shotCard = await send('Page.captureScreenshot', { clip: cardClip });
      fs.writeFileSync('C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe\\waylo-ai-branding-card.png', Buffer.from(shotCard.data, 'base64'));

      // 4. Capture Row 3 (Habits & Waylo AI)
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
      fs.writeFileSync('C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe\\waylo-ai-habits-row-branded.png', Buffer.from(shotRow.data, 'base64'));

      console.log('Verification completed and screenshots captured.');
      ws.close();
      chromeProc.kill('SIGKILL');
      process.exit(0);
    });
  });
  req.end();
}, 1500);
