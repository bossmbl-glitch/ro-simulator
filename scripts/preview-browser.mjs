import {chromium,webkit} from 'playwright-core';
import {preview} from 'vite';

export async function withPreview({live,webKit=false,args},run){
  // 直接提供 dist，不載入建置階段的外掛。
  const server=live?null:await preview({
    configFile:false,
    build:{outDir:process.env.SMOKE_DIST_DIR||'dist'},
    preview:{host:'127.0.0.1',port:0,strictPort:false},
  });
  try{
    const base=live||server.resolvedUrls.local[0];
    const browser=webKit?await webkit.launch():await chromium.launch({
      headless:true,args,
      executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    });
    try{
      await run(browser,base);
    }finally{
      await browser.close();
    }
  }finally{
    await server?.close();
  }
}
