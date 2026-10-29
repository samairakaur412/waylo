const http = require('http');
const fs = require('fs');
const { spawn } = require('child_process');

const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--remote-debugging-port=9366', '--disable-gpu', '--no-sandbox', '--window-size=1440,1100'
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

      const shotFull = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync('C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe\\dashboard-polished-focus-timer.png', Buffer.from(shotFull.data, 'base64'));

      console.log('Full dashboard screenshot captured.');
      ws.close();
      chromeProc.kill('SIGKILL');
      process.exit(0);
    });
  });
  req.end();
}, 1500);
