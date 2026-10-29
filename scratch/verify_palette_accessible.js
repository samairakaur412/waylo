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
  const port = 9345;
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

    console.log('Evaluating Accessibility Palette & Status Indicators...');

    const evalResult = await send('Runtime.evaluate', {
      expression: `(() => {
        function rgbToHex(rgbStr) {
          if (!rgbStr) return null;
          const m = rgbStr.match(/\\d+/g);
          if (!m || m.length < 3) return rgbStr;
          return '#' + [m[0], m[1], m[2]].map(x => parseInt(x).toString(16).padStart(2, '0')).join('').toUpperCase();
        }

        const out = {};

        // 1. Navbar
        const navbar = document.querySelector('.top-navbar');
        out.navbarBg = navbar ? rgbToHex(window.getComputedStyle(navbar).backgroundColor) : null;

        // 2. Body background
        out.bodyBg = rgbToHex(window.getComputedStyle(document.body).backgroundColor);

        // 3. Primary Button (+ Add Task)
        const addBtn = document.getElementById('openAddTaskModalBtn');
        out.primaryBtnBg = addBtn ? rgbToHex(window.getComputedStyle(addBtn).backgroundColor) : null;
        out.primaryBtnColor = addBtn ? rgbToHex(window.getComputedStyle(addBtn).color) : null;

        // 4. Timer Start Button
        const timerStart = document.getElementById('timerStartBtn');
        out.timerStartBg = timerStart ? rgbToHex(window.getComputedStyle(timerStart).backgroundColor) : null;

        // 5. Timer Mode Pill Active
        const modeActive = document.querySelector('.focus-modes .mode-pill.active');
        out.timerModeActiveBg = modeActive ? rgbToHex(window.getComputedStyle(modeActive).backgroundColor) : null;

        // 6. Timer Ring Progress
        const timerRing = document.getElementById('timerRingProgress');
        out.timerRingStroke = timerRing ? rgbToHex(window.getComputedStyle(timerRing).stroke) : null;

        // 7. Weekly Metric Tab Active
        const metricActive = document.querySelector('.weekly-metric-tabs .metric-tab.active');
        out.metricTabActiveBg = metricActive ? rgbToHex(window.getComputedStyle(metricActive).backgroundColor) : null;

        // 8. HUD Progress Fill
        const hudFill = document.querySelector('.hud-progress-fill');
        out.hudProgressFillBg = hudFill ? rgbToHex(window.getComputedStyle(hudFill).backgroundColor) : null;

        // 9. Floating Island Badges
        const compBadge = document.querySelector('.island-badge.completed');
        out.completedBadge = compBadge ? {
          bg: rgbToHex(window.getComputedStyle(compBadge).backgroundColor),
          hasSvg: !!compBadge.querySelector('svg'),
          text: compBadge.textContent.trim(),
          html: compBadge.innerHTML
        } : null;

        const nextBadge = document.querySelector('.island-badge.next-target');
        out.nextBadge = nextBadge ? {
          bg: rgbToHex(window.getComputedStyle(nextBadge).backgroundColor),
          hasSvg: !!nextBadge.querySelector('svg'),
          hasArrowIcon: !!nextBadge.querySelector('.badge-dir-icon') || !!nextBadge.querySelector('svg'),
          text: nextBadge.textContent.trim(),
          html: nextBadge.innerHTML
        } : null;

        const neutralBadge = document.querySelector('.island-badge.neutral');
        out.neutralBadge = neutralBadge ? {
          bg: rgbToHex(window.getComputedStyle(neutralBadge).backgroundColor),
          border: window.getComputedStyle(neutralBadge).border,
          text: neutralBadge.textContent.trim()
        } : null;

        // 10. Completed Task Checkbox
        const compTaskBtn = document.querySelector('.task-item.completed .task-check-circle-btn');
        out.completedTaskBtnBg = compTaskBtn ? rgbToHex(window.getComputedStyle(compTaskBtn).backgroundColor) : null;
        out.completedTaskHasCheckIcon = compTaskBtn ? !!compTaskBtn.querySelector('.check-tick-icon') : null;

        // 11. Next Task in Journey list
        const nextTaskItem = document.querySelector('.task-item.is-next-step');
        out.hasNextTaskItem = !!nextTaskItem;
        out.nextTaskItemBorderLeft = nextTaskItem ? rgbToHex(window.getComputedStyle(nextTaskItem).borderLeftColor) : null;

        // 12. Pending Task Checkbox
        const pendingTaskBtn = document.querySelector('.task-item:not(.completed):not(.is-next-step) .task-check-circle-btn') ||
                               document.querySelector('.task-item:not(.completed) .task-check-circle-btn');
        out.pendingTaskBorderColor = pendingTaskBtn ? rgbToHex(window.getComputedStyle(pendingTaskBtn).borderColor) : null;

        // 13. Habit Toggle Checked
        const habitToggle = document.querySelector('.habit-toggle');
        if (habitToggle && !habitToggle.checked) {
          habitToggle.checked = true;
          habitToggle.dispatchEvent(new Event('change', { bubbles: true }));
        }
        out.habitToggleCheckedBg = habitToggle ? rgbToHex(window.getComputedStyle(habitToggle).backgroundColor) : null;

        return out;
      })()`,
      returnByValue: true
    });

    console.log('Palette Check Results:', JSON.stringify(evalResult, null, 2));

    // 1. Capture Full Desktop
    console.log('Capturing accessible-palette-desktop.png...');
    const fullShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'accessible-palette-desktop.png'), Buffer.from(fullShot.data, 'base64'));

    // 2. Capture Floating Islands Card
    console.log('Capturing floating-islands-accessible-badges.png...');
    const islandsBox = await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('.card-floating-islands');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
      })()`,
      returnByValue: true
    });
    if (islandsBox && islandsBox.width > 0 && islandsBox.height > 0) {
      const clipShot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: islandsBox.x, y: islandsBox.y, width: islandsBox.width, height: islandsBox.height, scale: 1 }
      });
      fs.writeFileSync(path.join(artifactDir, 'floating-islands-accessible-badges.png'), Buffer.from(clipShot.data, 'base64'));
    }

    // 3. Capture Tasks/Journeys Card
    console.log('Capturing tasks-journeys-accessible-card.png...');
    const tasksBox = await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('.card-tasks');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
      })()`,
      returnByValue: true
    });
    if (tasksBox && tasksBox.width > 0 && tasksBox.height > 0) {
      const clipShot2 = await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: tasksBox.x, y: tasksBox.y, width: tasksBox.width, height: tasksBox.height, scale: 1 }
      });
      fs.writeFileSync(path.join(artifactDir, 'tasks-journeys-accessible-card.png'), Buffer.from(clipShot2.data, 'base64'));
    }

    // 4. Capture Focus Timer Card
    console.log('Capturing focus-timer-accessible-card.png...');
    const timerBox = await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('.card-timer');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
      })()`,
      returnByValue: true
    });
    if (timerBox && timerBox.width > 0 && timerBox.height > 0) {
      const clipShot3 = await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: timerBox.x, y: timerBox.y, width: timerBox.width, height: timerBox.height, scale: 1 }
      });
      fs.writeFileSync(path.join(artifactDir, 'focus-timer-accessible-card.png'), Buffer.from(clipShot3.data, 'base64'));
    }

    // 5. Simulate Deuteranopia
    console.log('Simulating Deuteranopia...');
    await send('Emulation.setEmulatedVisionDeficiency', { type: 'deuteranopia' });
    await new Promise(r => setTimeout(r, 600));
    const deutanShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'cvd-simulation-deuteranopia.png'), Buffer.from(deutanShot.data, 'base64'));

    // 6. Simulate Protanopia
    console.log('Simulating Protanopia...');
    await send('Emulation.setEmulatedVisionDeficiency', { type: 'protanopia' });
    await new Promise(r => setTimeout(r, 600));
    const protanShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'cvd-simulation-protanopia.png'), Buffer.from(protanShot.data, 'base64'));

    // Reset vision deficiency
    await send('Emulation.setEmulatedVisionDeficiency', { type: 'none' });

    // 7. Keyboard focus state on Start Button
    console.log('Testing keyboard focus state...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('timerStartBtn');
        if (btn) btn.focus();
      })()`
    });
    await new Promise(r => setTimeout(r, 400));
    const focusShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'keyboard-focus-state.png'), Buffer.from(focusShot.data, 'base64'));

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
