import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
export const openBrowser=()=>chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)});
