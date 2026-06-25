import { app, BrowserWindow, ipcMain } from 'electron';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDesktopServices, getDefaultLearnerId } from '../src/desktop-services.js';
const __dirname = dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;
async function createWindow() {
    const win = new BrowserWindow({
        width: 960,
        height: 720,
        webPreferences: {
            preload: join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
        },
        title: 'CogniLearn OS',
    });
    const htmlPath = join(__dirname, '..', 'renderer', 'index.html');
    await win.loadFile(htmlPath);
    if (isDev) {
        win.webContents.openDevTools({ mode: 'detach' });
    }
}
function registerIpc() {
    ipcMain.handle('desktop:init', async () => {
        const services = await createDesktopServices();
        return {
            packTitle: services.packTitle,
            llmModelId: services.llmModelId,
        };
    });
    ipcMain.handle('lesson:start', async () => {
        const services = await createDesktopServices();
        const state = await services.lessonFacade.startLesson(getDefaultLearnerId());
        return {
            lessonTitle: state.session.lessonTitle,
            phase: state.phase,
            motivationMessage: state.motivationMessage,
            teacherMessage: state.teacherMessage,
            step: state.session.step,
            totalSteps: state.session.totalSteps,
        };
    });
    ipcMain.handle('lesson:advance', async () => {
        const services = await createDesktopServices();
        const state = await services.lessonFacade.advancePhase();
        if (!state) {
            return null;
        }
        return {
            lessonTitle: state.session.lessonTitle,
            phase: state.phase,
            teacherMessage: state.teacherMessage,
            reflectionMessage: state.reflectionMessage,
            step: state.session.step,
            totalSteps: state.session.totalSteps,
        };
    });
}
app.whenReady().then(async () => {
    registerIpc();
    await createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            void createWindow();
        }
    });
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
//# sourceMappingURL=main.js.map