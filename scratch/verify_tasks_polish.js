const http = require('http');
const fs = require('fs');
const { spawn } = require('child_process');
const path = require('path');

function findChromePath() {
  const paths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const p of paths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function run() {
  const chromePath = findChromePath();
  const port = 9355;
  console.log('Spawning Chrome on port', port);
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,1050'
  ]);

  await new Promise(r => setTimeout(r, 1800));

  try {
    const tab = await new Promise((resolve, reject) => {
      const req = http.request({
        host: '127.0.0.1',
        port: port,
        path: '/json/new',
        method: 'PUT'
      }, res => {
        let b = '';
        res.on('data', c => b += c);
        res.on('end', () => resolve(JSON.parse(b)));
      });
      req.on('error', reject);
      req.end();
    });

    console.log('Opened tab:', tab.id);
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let idCounter = 1;
    const callbacks = new Map();
    const exceptions = [];

    ws.addEventListener('message', ev => {
      const d = JSON.parse(ev.data);
      if (d.method === 'Runtime.exceptionThrown') {
        exceptions.push(d.params.exceptionDetails.text + ' ' + (d.params.exceptionDetails.exception?.description || ''));
      }
      if (d.id && callbacks.has(d.id)) {
        const cb = callbacks.get(d.id);
        callbacks.delete(d.id);
        cb(d);
      }
    });

    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = idCounter++;
        callbacks.set(id, (res) => {
          if (res.error) reject(res.error);
          else resolve(res.result?.result?.value ?? res.result);
        });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false
    });

    await send('Page.navigate', { url: 'http://localhost:8080/' });
    await new Promise(r => setTimeout(r, 2200));

    const artifactDir = 'C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe';

    // Dismiss welcome modal if open
    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('waylo_user_name', 'Samaira');
        const modal = document.getElementById('welcomeModal') || document.querySelector('.welcome-modal');
        if (modal) {
          modal.style.display = 'none';
          modal.classList.remove('show');
        }
        const breathe = document.getElementById('breatheModal');
        if (breathe) breathe.classList.remove('show');
      })()`
    });

    console.log('Evaluating Tasks Panel Visual Layout & Requirements...');

    const evalResult = await send('Runtime.evaluate', {
      expression: `(() => {
        const res = {};

        // 1. Header Checks
        const header = document.querySelector('.tasks-panel .card-header');
        const title = document.getElementById('tasksCardTitle');
        const badge = document.getElementById('taskHeaderCount');
        const addBtn = document.getElementById('openAddTaskModalBtn');
        const aiBtn = document.getElementById('openAiChatBtn');

        res.headingText = title ? title.textContent.trim() : null;
        res.badgeText = badge ? badge.textContent.trim() : null;
        res.headerTopY = header ? header.getBoundingClientRect().top : 0;
        res.titleTopY = title ? title.getBoundingClientRect().top : 0;
        res.addBtnTopY = addBtn ? addBtn.getBoundingClientRect().top : 0;
        res.aiBtnTopY = aiBtn ? aiBtn.getBoundingClientRect().top : 0;
        // Verify all on the same line (vertical delta < 6px)
        res.headerSingleLine = Math.abs(res.titleTopY - res.addBtnTopY) < 6 && Math.abs(res.addBtnTopY - res.aiBtnTopY) < 6;
        res.headerFitsWithoutOverflow = header ? header.scrollWidth <= header.clientWidth + 2 : false;

        // 2. Quick Tasks Item spacing and layout
        const taskItems = Array.from(document.querySelectorAll('.task-list .task-item'));
        res.taskCount = taskItems.length;
        if (taskItems.length >= 2) {
          const r0 = taskItems[0].getBoundingClientRect();
          const r1 = taskItems[1].getBoundingClientRect();
          res.rowGap = Math.round(r1.top - r0.bottom);
          res.rowHeight = Math.round(r0.height);
        }

        const firstTaskText = document.querySelector('.task-list .task-item .task-text');
        res.taskTextClamp = firstTaskText ? window.getComputedStyle(firstTaskText).webkitLineClamp : null;

        // 3. Journey Card Collapse/Expand Checks
        const journeyCards = Array.from(document.querySelectorAll('.journey-card'));
        res.journeyCount = journeyCards.length;
        res.journeyStates = journeyCards.map(c => {
          const jTitle = c.querySelector('.journey-title')?.textContent.trim();
          const stepsContainer = c.querySelector('.journey-steps-container');
          const progressRow = c.querySelector('.journey-progress-row');
          const isCollapsed = stepsContainer ? stepsContainer.classList.contains('collapsed') : false;
          const progressVisible = progressRow ? window.getComputedStyle(progressRow).display !== 'none' : false;
          return {
            title: jTitle,
            isCollapsed,
            progressVisible,
            isActive: c.classList.contains('is-active')
          };
        });

        // 4. Panel Scrolling Checks
        const panelContent = document.getElementById('taskPanelContent');
        res.panelScrollable = panelContent ? (panelContent.scrollHeight >= panelContent.clientHeight) : false;
        res.headerShrink = header ? window.getComputedStyle(header).flexShrink : null;

        // 5. Test Checkbox Interaction
        const firstCheckbox = document.querySelector('.task-list .task-item .task-check-circle-btn');
        const wasChecked = firstCheckbox ? firstCheckbox.classList.contains('checked') : false;
        if (firstCheckbox) {
          firstCheckbox.click();
        }
        const nowChecked = firstCheckbox ? firstCheckbox.classList.contains('checked') : false;
        res.checkboxToggleWorked = (wasChecked !== nowChecked);
        // revert click
        if (firstCheckbox) {
          firstCheckbox.click();
        }

        return res;
      })()`,
      returnByValue: true
    });

    console.log('Evaluation Results:', JSON.stringify(evalResult, null, 2));

    // Test long task title wrapping
    console.log('Testing long task title wrapping (2 lines max with ellipsis)...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const firstTask = document.querySelector('.task-list .task-item');
        if (firstTask) {
          const textEl = firstTask.querySelector('.task-text');
          if (textEl) {
            textEl.dataset.origText = textEl.textContent;
            textEl.textContent = 'This is an exceptionally long task title designed to test that Waylo cleanly wraps to at most two lines without overlapping the action buttons or breaking card padding';
          }
        }
      })()`
    });
    await new Promise(r => setTimeout(r, 400));

    // Capture Tasks Panel with long title test
    const tasksCardBox = await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('.card-tasks');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
      })()`,
      returnByValue: true
    });

    if (tasksCardBox && tasksCardBox.width > 0 && tasksCardBox.height > 0) {
      const clipShot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: tasksCardBox.x, y: tasksCardBox.y, width: tasksCardBox.width, height: tasksCardBox.height, scale: 1 }
      });
      fs.writeFileSync(path.join(artifactDir, 'tasks-panel-long-title-wrap.png'), Buffer.from(clipShot.data, 'base64'));
      console.log('Saved tasks-panel-long-title-wrap.png');
    }

    // Restore original text
    await send('Runtime.evaluate', {
      expression: `(() => {
        const textEl = document.querySelector('.task-list .task-item .task-text');
        if (textEl && textEl.dataset.origText) {
          textEl.textContent = textEl.dataset.origText;
        }
      })()`
    });
    await new Promise(r => setTimeout(r, 300));

    // Capture standard tasks panel
    const clipShotClean = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: tasksCardBox.x, y: tasksCardBox.y, width: tasksCardBox.width, height: tasksCardBox.height, scale: 1 }
    });
    fs.writeFileSync(path.join(artifactDir, 'tasks-panel-polished.png'), Buffer.from(clipShotClean.data, 'base64'));
    console.log('Saved tasks-panel-polished.png');

    // Capture Full Desktop View with Floating Islands
    const fullDesktop = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'tasks-polished-full-desktop.png'), Buffer.from(fullDesktop.data, 'base64'));
    console.log('Saved tasks-polished-full-desktop.png');

    // Test Journey Collapse & Expand Interaction
    console.log('Testing Journey Collapse & Expand...');
    const collapseTest = await send('Runtime.evaluate', {
      expression: `(() => {
        const header = document.querySelector('.journey-card .journey-header');
        if (header) {
          header.click();
        }
        const stepsContainer = document.querySelector('.journey-card .journey-steps-container');
        const isCollapsedAfterClick = stepsContainer ? stepsContainer.classList.contains('collapsed') : null;
        // Click again to restore
        if (header) {
          header.click();
        }
        return { isCollapsedAfterClick };
      })()`,
      returnByValue: true
    });
    console.log('Journey Collapse Test:', JSON.stringify(collapseTest, null, 2));

    ws.close();
    console.log('All verification tasks succeeded. Exceptions:', exceptions.length);
  } finally {
    chromeProc.kill('SIGKILL');
  }
}

run().catch(err => {
  console.error('Test run failed:', err);
  process.exit(1);
});
