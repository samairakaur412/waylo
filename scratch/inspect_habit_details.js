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

      const rect = await send('Runtime.evaluate', {
        expression: `(() => {
          function toObj(r) { return r ? { x: r.x, y: r.y, width: r.width, height: r.height, left: r.left, right: r.right } : null; }
          const c = document.querySelector(".card-habits")?.getBoundingClientRect();
          const list = document.querySelector(".habits-list")?.getBoundingClientRect();
          const r = document.querySelector(".habit-row")?.getBoundingClientRect();
          const act = document.querySelector(".habit-actions")?.getBoundingClientRect();
          return { card: toObj(c), list: toObj(list), row: toObj(r), actions: toObj(act) };
        })()`,
        returnByValue: true
      });
      console.log('Bounding boxes:\n', JSON.stringify(rect, null, 2));
      ws.close();
      chromeProc.kill('SIGKILL');
      process.exit(0);
    });
  });
  req.end();
}, 1500);
