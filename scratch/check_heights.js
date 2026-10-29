const http = require('http');
const { spawn } = require('child_process');

const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--remote-debugging-port=9366', '--disable-gpu', '--no-sandbox', '--window-size=1440,1050'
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
      await new Promise(r => setTimeout(r, 2000));
      const metrics = await send('Runtime.evaluate', {
        expression: `(() => {
          const f = document.querySelector(".card-focus")?.getBoundingClientRect();
          const w = document.querySelector(".card-weekly")?.getBoundingClientRect();
          const pomo = document.querySelector("#modePomo")?.getBoundingClientRect();
          const deep = document.querySelector("#modeDeep")?.getBoundingClientRect();
          const custom = document.querySelector("#modeCustom")?.getBoundingClientRect();
          const start = document.querySelector("#timerStartBtn")?.getBoundingClientRect();
          const reset = document.querySelector("#timerResetBtn")?.getBoundingClientRect();
          const music = document.querySelector("#ambientMusicBtn")?.getBoundingClientRect();
          const breathe = document.querySelector("#breatheBtn")?.getBoundingClientRect();
          return {
            focus: f ? { top: f.top, height: f.height, bottom: f.bottom } : null,
            weekly: w ? { top: w.top, height: w.height, bottom: w.bottom } : null,
            bottomDiff: f && w ? Math.abs(f.bottom - w.bottom) : null,
            modes: {
              pomoWidth: pomo?.width,
              deepWidth: deep?.width,
              customWidth: custom?.width,
              pomoHeight: pomo?.height,
              deepHeight: deep?.height,
              customHeight: custom?.height,
              singleLine: pomo && deep && custom && Math.abs(pomo.top - deep.top) < 2 && Math.abs(deep.top - custom.top) < 2,
              equalWidths: pomo && deep && custom && Math.abs(pomo.width - deep.width) < 1 && Math.abs(deep.width - custom.width) < 1
            },
            controls: {
              startHeight: start?.height,
              resetHeight: reset?.height,
              startTop: start?.top,
              resetTop: reset?.top,
              alignedHorizontal: start && reset && Math.abs(start.top - reset.top) < 1
            },
            ambient: {
              musicTop: music?.top,
              breatheTop: breathe?.top,
              musicWidth: music?.width,
              breatheWidth: breathe?.width,
              musicHeight: music?.height,
              breatheHeight: breathe?.height
            }
          };
        })()`,
        returnByValue: true
      });
      console.log('Polished Metrics:\n', JSON.stringify(metrics, null, 2));
      ws.close();
      chromeProc.kill('SIGKILL');
      process.exit(0);
    });
  });
  req.end();
}, 1500);
