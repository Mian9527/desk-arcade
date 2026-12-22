// Use an isolated development origin and a page from a background ego-browser task.
// Pass paths from the hall, including the ?solo=1 variants. No game is started.
export async function checkGuides(page, origin, paths) {
  const failures = [];
  for (const path of paths) {
    await page.goto(new URL(path, origin).href);
    await page.snapshot();
    const island = new URL(path, origin).pathname === '/island/';
    if (island) {
      await page.waitForFunction(() => document.querySelector('#loading').hidden);
      await page.keyboard.press('F1');
    } else {
      if (await page.evaluate(() => !!document.querySelector('#onlineRules'))) {
        await page.waitForFunction(() => !document.querySelector('#create').disabled);
      }
      const opened = await page.evaluate(() => {
        const trigger = [...document.querySelectorAll('button,a,summary')].find(b =>
          b.offsetWidth && [b.getAttribute('aria-label'), b.innerText.trim()].some(name =>
            name && name.length < 14 && /玩法|规则|手册|帮助|说明|教学|棋规|钓法|军书|指南|怎么玩/.test(name)));
        if (!trigger) return false;
        trigger.focus();
        trigger.click();
        return true;
      });
      if (!opened) { failures.push({path, problems:['缺少玩法入口']}); continue; }
    }
    await page.waitForSelector('dialog:modal');
    const problems = await page.evaluate(() => {
      const dialog = document.querySelector('dialog:modal');
      const issues = [];
      const heading = dialog.querySelector('h2,.modalTitle h3');
      const close = [...dialog.querySelectorAll('button[aria-label="关闭"]')].filter(b => b.offsetWidth);
      const done = [...dialog.querySelectorAll('button')].filter(b => b.offsetWidth && b.innerText.trim() === '知道了');
      if (!heading?.innerText.trim().endsWith(' · 玩法')) issues.push('标题');
      if (!heading || ![heading,heading.parentElement].some(el => getComputedStyle(el).position === 'sticky')) issues.push('吸顶');
      if (close.length !== 1 || close[0].offsetWidth < 44 || close[0].offsetHeight < 44) issues.push('关闭热区');
      if (done.length !== 1) issues.push('底部按钮');
      else {
        const style = getComputedStyle(done[0]);
        if (style.backgroundImage !== 'linear-gradient(rgb(255, 218, 135), rgb(224, 155, 61))' ||
            style.color !== 'rgb(43, 28, 5)' || style.borderRadius !== '14px' || done[0].offsetHeight !== 52) issues.push('按钮样式');
        if (dialog.getBoundingClientRect().bottom - done[0].getBoundingClientRect().bottom > 48) issues.push('底部留白');
      }
      if (dialog.scrollWidth > dialog.clientWidth || document.documentElement.scrollWidth > innerWidth) issues.push('横向溢出');
      if (dialog.querySelector('#onlineRules')?.children.length < 2) issues.push('联机规则缺失');
      return issues;
    });
    await page.keyboard.press('Escape');
    if (await page.evaluate(island => !!document.querySelector('dialog:modal') ||
        (!island && document.activeElement === document.body), island)) problems.push('Esc 或焦点返回');
    if (problems.length) failures.push({path, problems});
  }
  if (failures.length) throw new Error(JSON.stringify(failures));
}

// Call once per viewport. A launch card must leave all original controls
// reachable without a horizontal scroll. Island starts directly in the scene.
export async function checkCabinets(page, origin, paths) {
  const failures = [];
  for (const path of paths) {
    const url = new URL(path, origin);
    if (url.pathname === '/island/') continue;
    await page.goto(url.href);
    const issues = await page.evaluate(() => {
      const card = document.querySelector('[data-launch-title], #entry.roomPanel');
      if (!card?.offsetWidth) return ['未显示启动菜单'];
      const problems = [];
      const box = card.getBoundingClientRect();
      if (box.left < 0 || box.top < 0 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) problems.push('菜单超出视口');
      if (innerWidth >= 1000 && box.left >= innerWidth * 0.25) problems.push('菜单未靠左');
      if (card.scrollWidth > card.clientWidth || document.documentElement.scrollWidth > innerWidth) problems.push('横向溢出');
      const controls = [...card.querySelectorAll('button, a, select, input')].filter(b => b.offsetWidth);
      if (!controls.length) problems.push('没有可用的菜单控件');
      if (controls.some(b => {
        const rect = b.getBoundingClientRect();
        return rect.left < box.left - 2 || rect.right > box.right + 2;
      })) problems.push('控件超出面板');
      return problems;
    });
    if (issues.length) failures.push({path, issues});
  }
  if (failures.length) throw new Error(JSON.stringify(failures));
}
