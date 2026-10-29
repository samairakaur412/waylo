const http = require('http');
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
            if (m.id !== 'breatheModal' && m.id !== 'habitModal') { m.style.display = 'none'; }
          });
        })()`
      });
      await new Promise(r => setTimeout(r, 500));

      const testHabitFunctionality = await send('Runtime.evaluate', {
        expression: `(() => {
          const tc = document.getElementById('toastContainer');
          tc.innerHTML = '';
          
          const firstHabit = document.querySelector('.habit-row');
          const toggle = firstHabit.querySelector('.habit-toggle');
          const nameEl = firstHabit.querySelector('.habit-name');
          const wasChecked = toggle.checked;
          
          // Toggle it
          toggle.click();
          const isNowChecked = toggle.checked;
          const hasStrikethrough = nameEl.classList.contains('completed');
          const toastsDuringToggle = tc.children.length;
          
          // Toggle it back
          toggle.click();
          const toastsAfterUncheck = tc.children.length;
          
          return {
            toggledSuccessfully: wasChecked !== isNowChecked,
            strikethroughApplied: hasStrikethrough,
            toastsDuringToggle,
            toastsAfterUncheck
          };
        })()`,
        returnByValue: true
      });
      console.log('Habit Toggle & Zero Toasts Check:', testHabitFunctionality);

      ws.close();
      chromeProc.kill('SIGKILL');
      process.exit(0);
    });
  });
  req.end();
}, 1500);
