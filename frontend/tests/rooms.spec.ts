import { test, expect } from '@playwright/test';
const session = { id:'11111111-1111-4111-8111-111111111111',userName:'Мастер',token:'access',refreshToken:'refresh' };
const room = { roomId:'22222222-2222-4222-8222-222222222222',roomName:'Настоящая кампания',inviteCode:'invite-code',ownerId:session.id,players:{[session.id]:'GM'} };

test('demo filters, search and layout work without backend', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Ваши приключения.'})).toBeVisible();
  await expect(page.locator('.game-card')).toHaveCount(3);
  await page.getByRole('tab',{name:'Я игрок'}).click();
  await expect(page.locator('.game-card')).toHaveCount(1);
  await page.getByRole('tab',{name:'Все игры'}).click();
  await page.getByRole('textbox',{name:'Найти игру'}).fill('лес');
  await expect(page.locator('.game-card')).toHaveCount(1);
  await page.getByRole('button',{name:'Очистить поиск'}).click();
  await page.getByRole('button',{name:'Список',exact:true}).click();
  await expect(page.locator('.games-grid')).toHaveClass(/list-view/);
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth',await page.evaluate(()=>window.innerWidth));
});
test('demo creation, details, private note and deletion persist', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button',{name:'Создать игру',exact:true}).first().click();
  await page.getByLabel('Название приключения').fill('Тестовая история');
  await page.getByRole('dialog').getByRole('button',{name:'Создать игру',exact:true}).click();
  await expect(page.locator('.game-card')).toHaveCount(4);
  await page.reload();
  await page.getByRole('button',{name:'Открыть игру Тестовая история'}).click();
  await expect(page.getByRole('heading',{name:'Тестовая история'})).toBeVisible();
  await page.locator('#journal').fill('Тайна таверны');
  await page.reload();
  await page.getByRole('button',{name:'Открыть игру Тестовая история'}).click();
  await expect(page.locator('#journal')).toHaveValue('Тайна таверны');
  await page.getByRole('button',{name:'Удалить комнату',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Удалить комнату',exact:true}).click();
  await expect(page.locator('.game-card')).toHaveCount(3);
});
test('favorites, dice and accessible modal dismissal', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button',{name:'В избранное: Шёпот Древнего леса',exact:true}).click();
  await page.getByRole('tab',{name:'Избранное'}).click();
  await expect(page.locator('.game-card')).toHaveCount(2);
  await page.getByRole('button',{name:'Проверим удачу?'}).click();
  await page.getByRole('button',{name:'d20',exact:true}).click();
  const result = Number(await page.locator('.dice-result strong').textContent());
  expect(result).toBeGreaterThanOrEqual(1); expect(result).toBeLessThanOrEqual(20);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
test('login uses real API, creates room and never mixes demo rooms', async ({page}) => {
  let created=false;
  await page.route('**/api/auth/login', route=>route.fulfill({json:session}));
  await page.route('**/api/rooms', async route=> {
    if(route.request().method()==='POST') { expect(route.request().postDataJSON()).toEqual({roomName:'Настоящая кампания'}); created=true; await route.fulfill({json:room}); }
    else await route.fulfill({json:created?[room]:[]});
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Войти в аккаунт',exact:true}).click();
  await page.getByLabel('Имя пользователя').fill('Мастер');
  await page.getByLabel('Пароль',{exact:true}).fill('password');
  await page.getByRole('dialog').getByRole('button',{name:'Войти в аккаунт',exact:true}).click();
  await expect(page.locator('.demo-banner')).toHaveCount(0);
  await expect(page.locator('.game-card')).toHaveCount(0);
  await page.getByRole('button',{name:'Создать игру',exact:true}).first().click();
  await page.getByLabel('Название приключения').fill(room.roomName);
  await page.getByRole('dialog').getByRole('button',{name:'Создать игру',exact:true}).click();
  await expect(page.locator('.game-card')).toHaveCount(1);
  await expect(page.getByRole('button',{name:'Открыть игру Настоящая кампания'})).toBeVisible();
});
test('API errors are visible and form remains editable', async ({page}) => {
  await page.route('**/api/auth/login', route=>route.fulfill({status:401,json:{detail:'Неверный логин или пароль'}}));
  await page.goto('/');
  await page.getByRole('button',{name:'Войти в аккаунт',exact:true}).click();
  await page.getByLabel('Имя пользователя').fill('user');
  await page.getByLabel('Пароль',{exact:true}).fill('bad');
  await page.getByRole('dialog').getByRole('button',{name:'Войти в аккаунт',exact:true}).click();
  await expect(page.getByRole('alert')).toHaveText('Неверный логин или пароль');
  await expect(page.getByRole('dialog')).toBeVisible();
});
test('invite survives login and joins a room as a player', async ({page}) => {
  const joined={...room,ownerId:'another-gm',players:{'another-gm':'GM',[session.id]:'PLAYER'}};
  await page.route('**/api/auth/login', route=>route.fulfill({json:session}));
  await page.route('**/api/rooms', route=>route.fulfill({json:[]}));
  await page.route(`**/api/rooms/${room.roomId}/join?inviteCode=invite-code`,route=>route.fulfill({json:joined}));
  await page.goto(`/#room=${room.roomId}&invite=invite-code`);
  await page.getByLabel('Имя пользователя').fill('Мастер');
  await page.getByLabel('Пароль',{exact:true}).fill('password');
  await page.getByRole('dialog').getByRole('button',{name:'Войти в аккаунт',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Вас ждут за столом'})).toBeVisible();
  await page.getByRole('button',{name:'Присоединиться к игре',exact:true}).click();
  await expect(page.getByRole('heading',{name:room.roomName})).toBeVisible();
  await expect(page.getByRole('button',{name:'Покинуть комнату',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Удалить комнату',exact:true})).toHaveCount(0);
});
test('expired access token refreshes once then retries request',async({page})=>{
  let attempts=0,refreshes=0;
  await page.addInitScript(value=>sessionStorage.setItem('hnr-session',JSON.stringify(value)),session);
  await page.route('**/api/auth/refresh',route=>{ refreshes++; return route.fulfill({json:{...session,token:'new-access',refreshToken:'new-refresh'}}); });
  await page.route('**/api/rooms',route=>{ attempts++; return attempts===1?route.fulfill({status:401,json:{detail:'expired'}}):route.fulfill({json:[room]}); });
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Открыть игру Настоящая кампания'})).toBeVisible();
  expect(refreshes).toBe(1);
});
test('dashboard screenshot and mobile width',async({page},testInfo)=>{
  await page.goto('/'); await page.locator('.game-card').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth',await page.evaluate(()=>window.innerWidth));
  await page.screenshot({path:`test-results/dashboard-${testInfo.project.name}.png`,fullPage:true});
});
