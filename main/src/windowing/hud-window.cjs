'use strict';
const { BrowserWindow, ipcMain } = require('electron');
const shared = require('../app/shared.cjs');
const { PRELOAD } = require('../app/constants.cjs');
const { hudSize, applyZoom } = require('./zoom.cjs');
const { placeOnGame } = require('./game-place.cjs');
const overlays = require('./overlays.cjs');

const DEFAULT_X = 50;
// Just above the XP bar.
const DEFAULT_Y = 97;

const percent = (v, def) => (Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : def);

// Same place on the game window at any resolution; the player sets it in Settings, never with the mouse over the game.
function placeHud() {
  const x = percent(shared.config?.hud?.x, DEFAULT_X);
  const y = percent(shared.config?.hud?.y, DEFAULT_Y);
  placeOnGame(shared.hudWin, { fx: x / 100, fy: y / 100, anchor: y < 50 ? 'top' : 'bottom', ...hudSize() });
}

function createHudWindow() {
  shared.hudWin = new BrowserWindow({
    ...hudSize(),
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Not throttled: OBS shows the HUD even while hidden. Turned on again right before each show (overlay-show.cjs).
      backgroundThrottling: false,
    },
  });
  shared.hudWin.setAlwaysOnTop(true, 'screen-saver');
  shared.hudWin.setVisibleOnAllWorkspaces(true);
  // Every click goes to the game, always. No "forward": forwarding mouse movement made the game stutter.
  shared.hudWin.setIgnoreMouseEvents(true);
  shared.hudWin.loadURL(overlays.overlayUrl('hud'));
  shared.hudWin.webContents.on('did-finish-load', () => applyZoom(shared.hudWin));
  shared.hudWin.on('closed', () => (shared.hudWin = null));
  placeHud();
  shared.lastEnvKey = '';
}

function registerHudIpc() {
  ipcMain.on('hud:state', (_e, snapshot) => {
    overlays.send(shared.hudWin, 'hud:state', snapshot);
  });
  ipcMain.on('hud:ready', () => {
    overlays.send(shared.mainWin, 'hud:request-state', null);
  });
}

Object.assign(exports, { createHudWindow, placeHud, registerHudIpc });
