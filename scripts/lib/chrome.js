export const CHROME =
  process.env.CHROME_PATH ??
  'C:/Program Files/Google/Chrome/Application/chrome.exe';

export const CHROME_ARGS = [
  '--headless=new',
  // RPG Maker needs WebGL, which headless Chrome has only in software
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--allow-file-access-from-files',
  '--autoplay-policy=no-user-gesture-required',
  '--hide-scrollbars',
  'about:blank',
];
