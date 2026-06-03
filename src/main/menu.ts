import { BrowserWindow, Menu, MenuItemConstructorOptions } from 'electron'

export function buildMenu(win: BrowserWindow): void {
  const template: MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Open File…',
          accelerator: 'CmdOrCtrl+O',
          click: () => win.webContents.send('menu:open-file')
        },
        {
          label: 'Open Folder…',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => win.webContents.send('menu:open-folder')
        },
        { type: 'separator' },
        {
          label: 'New Session',
          accelerator: 'CmdOrCtrl+W',
          click: () => win.webContents.send('menu:new-session')
        },
        { type: 'separator' },
        {
          label: 'Export as QuickTime Movie…',
          accelerator: 'CmdOrCtrl+E',
          click: () => win.webContents.send('menu:export-video')
        },
        { type: 'separator' },
        {
          label: 'Recent Files',
          submenu: [{ label: 'No recent files', enabled: false }]
        },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Fit to Window',
          accelerator: 'CmdOrCtrl+0',
          click: () => win.webContents.send('menu:zoom-fit')
        },
        {
          label: 'Actual Size (1:1)',
          accelerator: 'CmdOrCtrl+1',
          click: () => win.webContents.send('menu:zoom-actual')
        },
        { type: 'separator' },
        {
          label: 'Fullscreen',
          accelerator: 'F11',
          click: () => {
            win.setFullScreen(!win.isFullScreen())
            win.webContents.send('menu:fullscreen', win.isFullScreen())
          }
        },
        {
          label: 'Toggle Dark/Light Theme',
          click: () => win.webContents.send('menu:toggle-theme')
        },
        {
          label: 'Frame Counter',
          accelerator: 'F',
          click: () => win.webContents.send('menu:toggle-frame-counter')
        },
        {
          label: 'Thumbnail Strip',
          accelerator: 'T',
          click: () => win.webContents.send('menu:toggle-thumbnails')
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' }
      ]
    },
    {
      label: 'Playback',
      submenu: [
        {
          label: 'Play / Pause',
          accelerator: 'Space',
          click: () => win.webContents.send('menu:play-pause')
        },
        {
          label: 'Previous Frame',
          accelerator: 'Left',
          click: () => win.webContents.send('menu:prev-frame')
        },
        {
          label: 'Next Frame',
          accelerator: 'Right',
          click: () => win.webContents.send('menu:next-frame')
        },
        { type: 'separator' },
        {
          label: 'First Frame',
          accelerator: 'Home',
          click: () => win.webContents.send('menu:first-frame')
        },
        {
          label: 'Last Frame',
          accelerator: 'End',
          click: () => win.webContents.send('menu:last-frame')
        }
      ]
    },
    {
      label: 'Image',
      submenu: [
        {
          label: 'Rotate 90° CW',
          accelerator: 'CmdOrCtrl+]',
          click: () => win.webContents.send('menu:rotate-cw')
        },
        {
          label: 'Rotate 90° CCW',
          accelerator: 'CmdOrCtrl+[',
          click: () => win.webContents.send('menu:rotate-ccw')
        },
        {
          label: 'Mirror Horizontal',
          accelerator: 'CmdOrCtrl+Shift+H',
          click: () => win.webContents.send('menu:mirror-h')
        },
        {
          label: 'Mirror Vertical',
          accelerator: 'CmdOrCtrl+Shift+V',
          click: () => win.webContents.send('menu:mirror-v')
        }
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
