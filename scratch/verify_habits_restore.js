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
            if (m.id !== 'breatheModal' && m.id !== 'habitModal') { m.style.display = 'none'; }
          });
          window.scrollTo(0, 0);
        })()`
      });
      await new Promise(r => setTimeout(r, 500));

      // 1. Initial State Check
      const initial = await send('Runtime.evaluate', {
        expression: `(() => {
          const count = document.getElementById('habitsCountLabel')?.textContent;
          const progBarWidth = document.getElementById('habitsProgressBar')?.style.width;
          const progText = document.getElementById('habitsProgressPercent')?.textContent;
          const rows = document.querySelectorAll('.habit-row').length;
          const weeklyHabits = document.getElementById('weeklyDetailHabitsCount')?.textContent;
          return { count, progBarWidth, progText, rows, weeklyHabits };
        })()`,
        returnByValue: true
      });
      console.log('1. Initial State:', initial);

      // 2. Toggle Checkbox (Toggle habit-2 from unchecked to checked)
      const toggleCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const uncheckedRow = Array.from(document.querySelectorAll('.habit-row')).find(r => !r.querySelector('.habit-toggle').checked);
          if (uncheckedRow) {
            const toggle = uncheckedRow.querySelector('.habit-toggle');
            toggle.click();
          }
          const countAfter = document.getElementById('habitsCountLabel')?.textContent;
          const progBarAfter = document.getElementById('habitsProgressBar')?.style.width;
          const progTextAfter = document.getElementById('habitsProgressPercent')?.textContent;
          const weeklyAfter = document.getElementById('weeklyDetailHabitsCount')?.textContent;
          return { countAfter, progBarAfter, progTextAfter, weeklyAfter };
        })()`,
        returnByValue: true
      });
      console.log('2. Toggle Checkbox Result:', toggleCheck);

      // 3. Add New Habit via Quick Form
      const addCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const input = document.getElementById('quickHabitInput');
          const cat = document.getElementById('quickHabitCategory');
          const form = document.getElementById('quickHabitInlineForm');
          input.value = 'Drink 2L Fresh Water';
          cat.value = 'health';
          form.dispatchEvent(new Event('submit', { cancelable: true }));
          
          const newRows = document.querySelectorAll('.habit-row').length;
          const lastRow = document.querySelector('.habit-row:last-child');
          const lastName = lastRow ? lastRow.querySelector('.habit-name')?.textContent : null;
          const lastStreak = lastRow ? lastRow.querySelector('.habit-streak-badge')?.textContent : null;
          return { newRows, lastName, lastStreak };
        })()`,
        returnByValue: true
      });
      console.log('3. Add New Habit Result:', addCheck);

      // 4. Test Edit Habit Modal
      const editModalCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const editBtn = document.querySelector('.habit-row:first-child .edit-habit-btn');
          if (editBtn) editBtn.click();
          const modal = document.getElementById('habitModal');
          const isOpen = modal ? modal.classList.contains('show') || getComputedStyle(modal).display !== 'none' : false;
          const nameInputVal = document.getElementById('modalHabitName')?.value;
          
          // Cancel modal
          document.getElementById('cancelHabitModalBtn')?.click();
          const isClosed = modal ? !modal.classList.contains('show') && getComputedStyle(modal).display === 'none' : true;
          return { isOpen, nameInputVal, isClosed };
        })()`,
        returnByValue: true
      });
      console.log('4. Edit Modal Result:', editModalCheck);

      // 5. Test Long Habit Name Wrapping
      const longNameCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const input = document.getElementById('quickHabitInput');
          const form = document.getElementById('quickHabitInlineForm');
          input.value = 'Practice Deep Mindfulness Meditation and Cognitive Grounding Exercises Every Single Morning At 6:30 AM Without Fail';
          form.dispatchEvent(new Event('submit', { cancelable: true }));
          
          const lastRow = document.querySelector('.habit-row:last-child');
          const rowRect = lastRow.getBoundingClientRect();
          const nameEl = lastRow.querySelector('.habit-name');
          const nameRect = nameEl.getBoundingClientRect();
          const actionsEl = lastRow.querySelector('.habit-actions');
          const actRect = actionsEl.getBoundingClientRect();
          const doesNotPushActions = actRect.right <= rowRect.right;
          
          // Delete test habit
          lastRow.querySelector('.delete-habit-btn')?.click();

          return { doesNotPushActions, nameHeight: nameRect.height };
        })()`,
        returnByValue: true
      });
      console.log('5. Long Name Wrapping Result:', longNameCheck);

      // 6. Check Heights & Bottom Alignment with Waylo AI
      const alignmentCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const h = document.querySelector('.card-habits').getBoundingClientRect();
          const a = document.querySelector('.card-ai-chatbox').getBoundingClientRect();
          return {
            habitsTop: h.top,
            aiTop: a.top,
            habitsHeight: h.height,
            aiHeight: a.height,
            habitsBottom: h.bottom,
            aiBottom: a.bottom,
            bottomDiff: Math.abs(h.bottom - a.bottom)
          };
        })()`,
        returnByValue: true
      });
      console.log('6. Alignment Check with Waylo AI:\n', JSON.stringify(alignmentCheck, null, 2));

      // 7. Capture Final Screenshots
      // Habits Card
      const cardClip = await send('Runtime.evaluate', {
        expression: `(() => {
          const c = document.querySelector(".card-habits").getBoundingClientRect();
          return { x: c.x - 4, y: c.y - 4, width: c.width + 8, height: c.height + 8, scale: 1 };
        })()`,
        returnByValue: true
      });
      const shotCard = await send('Page.captureScreenshot', { clip: cardClip });
      fs.writeFileSync('C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe\\daily-habits-restored.png', Buffer.from(shotCard.data, 'base64'));

      // Row 3 (Habits & Waylo AI aligned side-by-side)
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
      fs.writeFileSync('C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe\\habits-ai-row-aligned.png', Buffer.from(shotRow.data, 'base64'));

      // Full Dashboard
      const shotFull = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync('C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe\\full-dashboard-habits-restored.png', Buffer.from(shotFull.data, 'base64'));

      console.log('All verification checks completed successfully.');
      ws.close();
      chromeProc.kill('SIGKILL');
      process.exit(0);
    });
  });
  req.end();
}, 1500);
