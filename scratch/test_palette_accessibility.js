const http = require('http');
const fs = require('fs');
const path = require('path');

const CHROME_DEBUG_PORT = 9222;
const CHROME_HOST = '127.0.0.1';
const artifactDir = 'C:\\Users\\Samaira\\.gemini\\antigravity\\brain\\00221017-55dc-441e-b8de-7282d50bc0fe';

function createTab(url) {
  return new Promise((resolve, reject) => {
    http.get(`http://${CHROME_HOST}:${CHROME_DEBUG_PORT}/json/new?${encodeURIComponent(url)}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function closeTab(id) {
  return new Promise((resolve) => {
    http.get(`http://${CHROME_HOST}:${CHROME_DEBUG_PORT}/json/close/${id}`, () => resolve());
  });
}

async function run() {
  console.log('Connecting to Chrome...');
  const tab = await createTab('http://localhost:8080/');
  console.log('Created test tab:', tab.id);

  const ws = new WebSocket(tab.webSocketDebuggerUrl);

  let idCounter = 1;
  const pending = new Map();

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = idCounter++;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      console.error('Browser Exception:', msg.params.exceptionDetails);
    }
  };

  await new Promise(r => ws.onopen = r);

  await send('Page.enable');
  await send('Runtime.enable');
  await send('DOM.enable');
  await send('CSS.enable');

  // Set viewport to 1440x960
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 960,
    deviceScaleFactor: 1,
    mobile: false
  });

  // Navigate to ensure fresh load
  await send('Page.navigate', { url: 'http://localhost:8080/' });
  await new Promise(r => setTimeout(r, 2000));

  console.log('Evaluating accessibility palette and element styles...');

  const evalResult = await send('Runtime.evaluate', {
    expression: `(() => {
      const results = {};

      // Helper to rgb to hex
      function rgbToHex(rgbStr) {
        if (!rgbStr) return null;
        const m = rgbStr.match(/\\d+/g);
        if (!m || m.length < 3) return rgbStr;
        return '#' + [m[0], m[1], m[2]].map(x => parseInt(x).toString(16).padStart(2, '0')).join('').toUpperCase();
      }

      // 1. Top Navbar background
      const navbar = document.querySelector('.top-navbar');
      results.navbarBg = navbar ? rgbToHex(window.getComputedStyle(navbar).backgroundColor) : null;

      // 2. Body background
      results.bodyBg = rgbToHex(window.getComputedStyle(document.body).backgroundColor);

      // 3. Primary Button styles
      const addBtn = document.getElementById('openAddTaskModalBtn');
      results.addBtnBg = addBtn ? rgbToHex(window.getComputedStyle(addBtn).backgroundColor) : null;
      results.addBtnColor = addBtn ? rgbToHex(window.getComputedStyle(addBtn).color) : null;

      // 4. Timer mode active
      const activeMode = document.querySelector('.focus-modes .mode-pill.active');
      results.timerActiveModeBg = activeMode ? rgbToHex(window.getComputedStyle(activeMode).backgroundColor) : null;

      // 5. Timer Start button
      const timerStartBtn = document.getElementById('timerStartBtn');
      results.timerStartBtnBg = timerStartBtn ? rgbToHex(window.getComputedStyle(timerStartBtn).backgroundColor) : null;

      // 6. Timer ring progress stroke
      const timerRing = document.getElementById('timerRingProgress');
      results.timerRingStroke = timerRing ? rgbToHex(window.getComputedStyle(timerRing).stroke) : null;

      // 7. Weekly Metric active tab
      const activeMetricTab = document.querySelector('.weekly-metric-tabs .metric-tab.active');
      results.metricActiveTabBg = activeMetricTab ? rgbToHex(window.getComputedStyle(activeMetricTab).backgroundColor) : null;

      // 8. HUD Progress Fill
      const hudFill = document.querySelector('.hud-progress-fill');
      results.hudFillBg = hudFill ? rgbToHex(window.getComputedStyle(hudFill).backgroundColor) : null;

      // 9. Island badges: completed, next-target, neutral
      const completedBadge = document.querySelector('.island-badge.completed');
      results.completedBadge = completedBadge ? {
        bg: rgbToHex(window.getComputedStyle(completedBadge).backgroundColor),
        hasSvg: !!completedBadge.querySelector('svg'),
        text: completedBadge.textContent.trim()
      } : null;

      const nextBadge = document.querySelector('.island-badge.next-target');
      results.nextBadge = nextBadge ? {
        bg: rgbToHex(window.getComputedStyle(nextBadge).backgroundColor),
        hasSvg: !!nextBadge.querySelector('svg'),
        text: nextBadge.textContent.trim()
      } : null;

      const neutralBadge = document.querySelector('.island-badge.neutral');
      results.neutralBadge = neutralBadge ? {
        bg: rgbToHex(window.getComputedStyle(neutralBadge).backgroundColor),
        border: window.getComputedStyle(neutralBadge).border,
        text: neutralBadge.textContent.trim()
      } : null;

      // 10. Completed Task Checkbox in Tasks list
      const completedTaskBox = document.querySelector('.task-item.completed .task-check-circle-btn');
      results.completedTaskBoxBg = completedTaskBox ? rgbToHex(window.getComputedStyle(completedTaskBox).backgroundColor) : null;

      // 11. Next Task item in Tasks list
      const nextTaskItem = document.querySelector('.task-item.is-next-step');
      results.hasNextTaskItem = !!nextTaskItem;
      results.nextTaskItemBorderLeft = nextTaskItem ? rgbToHex(window.getComputedStyle(nextTaskItem).borderLeftColor) : null;

      // 12. Pending task checkbox
      const pendingTaskBox = document.querySelector('.task-item:not(.completed):not(.is-next-step) .task-check-circle-btn') ||
                             document.querySelector('.task-item:not(.completed) .task-check-circle-btn');
      results.pendingTaskBorder = pendingTaskBox ? rgbToHex(window.getComputedStyle(pendingTaskBox).borderColor) : null;

      // 13. Habit Toggle checked
      const habitToggle = document.querySelector('.habit-toggle');
      if (habitToggle && !habitToggle.checked) {
        habitToggle.checked = true;
        habitToggle.dispatchEvent(new Event('change', { bubbles: true }));
      }
      results.habitToggleCheckedBg = habitToggle ? rgbToHex(window.getComputedStyle(habitToggle).backgroundColor) : null;

      return results;
    })()`,
    returnByValue: true
  });

  console.log('DOM Evaluation Results:', JSON.stringify(evalResult.result.value, null, 2));

  // Take full desktop screenshot
  const screenshot1 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'accessible-palette-desktop.png'), Buffer.from(screenshot1.data, 'base64'));
  console.log('Saved accessible-palette-desktop.png');

  // Take screenshot of floating islands card
  const islandsBox = await send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.querySelector('.card-floating-islands');
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    })()`,
    returnByValue: true
  });

  if (islandsBox.result.value) {
    const clip = islandsBox.result.value;
    const clipScreenshot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 }
    });
    fs.writeFileSync(path.join(artifactDir, 'floating-islands-accessible-badges.png'), Buffer.from(clipScreenshot.data, 'base64'));
    console.log('Saved floating-islands-accessible-badges.png');
  }

  // Take screenshot of Tasks & Focus Timer cards
  const row1Box = await send('Runtime.evaluate', {
    expression: `(() => {
      const tasks = document.querySelector('.card-tasks');
      const islands = document.querySelector('.card-floating-islands');
      const r1 = tasks ? tasks.getBoundingClientRect() : null;
      const r2 = islands ? islands.getBoundingClientRect() : null;
      if (!r1 || !r2) return null;
      return {
        x: Math.min(r1.x, r2.x),
        y: Math.min(r1.y, r2.y),
        width: Math.max(r1.right, r2.right) - Math.min(r1.x, r2.x),
        height: Math.max(r1.bottom, r2.bottom) - Math.min(r1.y, r2.y)
      };
    })()`,
    returnByValue: true
  });

  if (row1Box.result.value) {
    const clip = row1Box.result.value;
    const row1Screenshot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 }
    });
    fs.writeFileSync(path.join(artifactDir, 'tasks-journeys-accessible-card.png'), Buffer.from(row1Screenshot.data, 'base64'));
    console.log('Saved tasks-journeys-accessible-card.png');
  }

  // Simulate Deuteranopia via Emulation.setEmulatedVisionDeficiency
  console.log('Simulating Deuteranopia...');
  await send('Emulation.setEmulatedVisionDeficiency', { type: 'deuteranopia' });
  await new Promise(r => setTimeout(r, 600));
  const deutanScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'cvd-simulation-deuteranopia.png'), Buffer.from(deutanScreenshot.data, 'base64'));
  console.log('Saved cvd-simulation-deuteranopia.png');

  // Simulate Protanopia
  console.log('Simulating Protanopia...');
  await send('Emulation.setEmulatedVisionDeficiency', { type: 'protanopia' });
  await new Promise(r => setTimeout(r, 600));
  const protanScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'cvd-simulation-protanopia.png'), Buffer.from(protanScreenshot.data, 'base64'));
  console.log('Saved cvd-simulation-protanopia.png');

  // Reset vision deficiency
  await send('Emulation.setEmulatedVisionDeficiency', { type: 'none' });

  // Test Keyboard focus state
  console.log('Testing keyboard focus state...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = document.getElementById('timerStartBtn');
      if (btn) btn.focus();
    })()`
  });
  await new Promise(r => setTimeout(r, 400));
  const focusScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'keyboard-focus-state.png'), Buffer.from(focusScreenshot.data, 'base64'));
  console.log('Saved keyboard-focus-state.png');

  ws.close();
  await closeTab(tab.id);
  console.log('Test completed successfully.');
}

run().catch(err => {
  console.error('Test script failed:', err);
  process.exit(1);
});
